"""原本の SKILL.md が「別ファイルへの参照 1 行」だけになっているスキルを、参照先の本物で入れ直す。

収集時に、リポジトリ内のシンボリックリンク（例 .gemini/skills/x/SKILL.md → ../../../team/skills/x/SKILL.md）を
本文として取り込んでしまい、日本語の説明文と本文が中身の無いまま作られていた（translation_issue: source_mismatch）。

- 参照先（無ければ、同じリポジトリで <スキル名>/SKILL.md に当たるもの）を GitHub から取る。
- 原文の説明文・本文を差し替え、Claude Haiku 5.5 で訳し直す（本文は translate_chunks）。
- 点検（translation_check）に通ったものだけ書き込み、noindex と translation_issue を外す。
- 参照先が見つからないものは書き換えず、一覧に出すだけ（--hide-missing で非表示にする）。
- スター数・更新日・品質スコア・カテゴリは触らない。

使い方:
  python scripts/site_fix/reingest_pointer_skills.py --run     # 取得して訳す（費用がかかる）。data/reingest_pointers/ に保存
  python scripts/site_fix/reingest_pointer_skills.py --apply [--hide-missing]   # バックアップ → 本番に書き込む
"""
from __future__ import annotations

import argparse
import importlib
import json
import os
import posixpath
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import translate_chunks as tr  # noqa: E402
import translation_check as tc  # noqa: E402

WORK = pm.ROOT / "data" / "reingest_pointers"
_FM = re.compile(r"\A---[ \t]*\n(.*?)\n---[ \t]*\n", re.S)
_KANA = re.compile(r"[぀-ヿ]")


def _get(url: str, token: str | None = None) -> bytes:
    headers = {"User-Agent": "skills-catalog-maintenance"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
        headers["Accept"] = "application/vnd.github+json"
    return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60).read()


def frontmatter(text: str) -> dict:
    """name と description だけ読めればよいので、YAML の一部（1 行の値と、折り返し・ブロックの値）だけ扱う。"""
    m = _FM.match(text.lstrip("﻿"))
    out: dict[str, str] = {}
    if not m:
        return out
    key = None
    for line in m.group(1).split("\n"):
        km = re.match(r"^([A-Za-z_][\w-]*)\s*:\s*(.*)$", line)
        if km:
            key, val = km.group(1), km.group(2).strip()
            out[key] = "" if val in (">", "|", ">-", "|-", ">+", "|+") else val
        elif key and line.startswith((" ", "\t")) and line.strip():
            out[key] = (out[key] + " " + line.strip()).strip()
        elif line.strip():
            key = None
    for k, v in out.items():
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            out[k] = v[1:-1].replace('\\"', '"')
    return out


def targets() -> list[dict]:
    return [d for d in pm.iter_documents(page=100, flt="noindex = true")
            if "source_mismatch" in (d.get("translation_issue") or [])]


def resolve(doc: dict, trees: dict, token: str | None) -> tuple[str | None, str | None]:
    """(本物の SKILL.md のパス, 中身)。見つからなければ (None, None)。"""
    base = doc["raw_url"].split(doc["repo_path"])[0]
    ref = doc["content_full"].strip().splitlines()[-1].strip()
    cands = []
    if ref.endswith(".md"):
        cands.append(posixpath.normpath(posixpath.join(posixpath.dirname(doc["repo_path"]), ref)))
    repo = doc["repo_name"]
    if repo not in trees:
        branch = base.rstrip("/").rsplit("/", 1)[1]
        try:
            tree = json.loads(_get(f"https://api.github.com/repos/{repo}/git/trees/{branch}?recursive=1", token))
            trees[repo] = [t["path"] for t in tree.get("tree", []) if t.get("type") == "blob" and t.get("mode") != "120000"]
        except urllib.error.HTTPError:
            trees[repo] = []
    folder = posixpath.basename(posixpath.dirname(doc["repo_path"]))
    same = [p for p in trees[repo] if p.endswith(f"/{folder}/SKILL.md") and not p.startswith(".")]
    cands += sorted(same, key=len)
    for path in dict.fromkeys(cands):
        if path.startswith(".."):
            continue
        try:
            body = _get(base + path).decode("utf-8")
        except (urllib.error.HTTPError, UnicodeDecodeError):
            continue
        fm = frontmatter(body)
        if len(body) > 300 and fm.get("description") and fm.get("name", folder).strip() in (doc["name"], folder):
            return path, body
    return None, None


def translate_description(client, mod06, desc: str, usage: dict) -> str | None:
    msg = client.messages.create(
        model=tr.MODEL, max_tokens=2000, thinking={"type": "disabled"},
        messages=[{"role": "user", "content": mod06.PROMPT_TEMPLATE.format(description=desc[:2000])}],
    )
    usage["input_tokens"] = usage.get("input_tokens", 0) + msg.usage.input_tokens
    usage["output_tokens"] = usage.get("output_tokens", 0) + msg.usage.output_tokens
    if msg.stop_reason != "end_turn":
        return None
    text = "".join(b.text for b in msg.content if b.type == "text").strip()
    if mod06.looks_like_leak(text) or not _KANA.search(text):
        return None
    return text


def run() -> None:
    import anthropic

    pm._load_env()
    token = os.environ.get("GITHUB_TOKEN")
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], max_retries=6, timeout=600)
    mod06 = importlib.import_module("06_translate")
    WORK.mkdir(parents=True, exist_ok=True)
    trees: dict = {}
    usage: dict = {}
    stat = {"入れ直せる": 0, "参照先なし": 0, "訳せない": 0, "済み": 0}
    for doc in targets():
        out = WORK / f"{doc['id']}.json"
        if out.exists():
            stat["済み"] += 1
            continue
        path, body = resolve(doc, trees, token)
        res = {"id": doc["id"], "slug": doc["slug"], "name": doc["name"], "old_path": doc["repo_path"]}
        if not path:
            res["missing"] = True
            stat["参照先なし"] += 1
        else:
            fm = frontmatter(body)
            try:
                desc_ja = translate_description(client, mod06, fm["description"], usage)
                body_ja = tr.translate_document(client, body, usage=usage)
            except tr.TranslationFailed as e:
                desc_ja, body_ja, res["error"] = None, None, str(e)
            new = {
                "id": doc["id"],
                "description_original": fm["description"],
                "description_ja": desc_ja,
                "content_full": body,
                "content_full_ja": body_ja,
                "content_length": len(body),
                "repo_path": path,
                "raw_url": doc["raw_url"].split(doc["repo_path"])[0] + path,
                "noindex": False,
                "translation_issue": [],
            }
            reasons = tc.check({**doc, **new}) if body_ja else ["untranslated"]
            if desc_ja and body_ja and not reasons:
                res["new"] = new
                stat["入れ直せる"] += 1
            else:
                res["error"] = res.get("error") or f"点検に通らない: {reasons} / 説明文: {'あり' if desc_ja else 'なし'}"
                stat["訳せない"] += 1
        out.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    cost = usage.get("input_tokens", 0) / 1e6 * 0.10 + usage.get("output_tokens", 0) / 1e6 * 0.50
    print(stat, f"| 入力 {usage.get('input_tokens', 0):,} 出力 {usage.get('output_tokens', 0):,} トークン | 約 ${cost:.2f}")


def apply(hide_missing: bool) -> None:
    docs = {d["id"]: d for d in targets()}
    changes, hides, left = [], [], []
    for doc_id, doc in docs.items():
        p = WORK / f"{doc_id}.json"
        res = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        if res.get("new"):
            changes.append(res["new"])
        elif res.get("missing") and hide_missing:
            hides.append({"id": doc_id, "is_off_topic": True})
        else:
            left.append(doc["slug"])
    print(f"入れ直す {len(changes)} 件 / 非表示にする {len(hides)} 件 / そのまま {len(left)} 件 {left}")
    if not changes and not hides:
        return
    ts = time.strftime("%Y%m%d-%H%M%S")
    bdir = pm.ROOT / "data" / "backups" / f"{ts}-reingest-pointers"
    bdir.mkdir(parents=True)
    with (bdir / "before.jsonl").open("w", encoding="utf-8") as fh:
        for c in changes + hides:
            fh.write(json.dumps(docs[c["id"]], ensure_ascii=False) + "\n")
    print(f"バックアップ: {bdir.relative_to(pm.ROOT)}（{len(changes) + len(hides)} 件の全項目）")
    allc = changes + hides
    for i in range(0, len(allc), 20):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", allc[i:i + 20])
        if pm.wait_task(t["taskUid"]).get("status") != "succeeded":
            raise SystemExit("書き込み失敗")
    print("書き込み完了")


def main() -> int:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--run", action="store_true")
    g.add_argument("--apply", action="store_true")
    ap.add_argument("--hide-missing", action="store_true")
    a = ap.parse_args()
    run() if a.run else apply(a.hide_missing)
    return 0


if __name__ == "__main__":
    sys.exit(main())
