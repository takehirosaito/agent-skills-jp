"""日本語訳の中に少しだけ残っている中国語・韓国語の行を、日本語に訳す。

- 対象: サイトに出ていて、日本語訳を表示しているスキルのうち、コードの外に
  中国語のままの行が 20 字以上、または韓国語のままの行が 40 字以上あるもの。
  （200 字以上残るものは translation_check が印を付け、retranslate_flagged.py が全文を訳し直す。
    ここは、その基準より少ない残りを片付ける。）
- いまの日本語訳をかたまりに分け、中国語・韓国語の行があるかたまりだけを訳し直す。
  日本語の部分は変えないよう指示する。構造（見出し・コードの数）が変わったもの、
  中国語が減らなかったものは使わず、もとのかたまりのままにする。
- 全体が translation_check に通り、残りが減ったものだけを書き込む。
- 途中経過は data/retranslate/foreign_lines/ に保存する。

使い方:
  python scripts/site_fix/fix_foreign_lines.py --plan     # 件数と字数だけ（API を呼ばない）
  python scripts/site_fix/fix_foreign_lines.py --run      # 訳す（費用がかかる）
  python scripts/site_fix/fix_foreign_lines.py --apply    # バックアップ → 本番に書き込む
"""
from __future__ import annotations

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import translate_chunks as tr  # noqa: E402
import translation_check as tc  # noqa: E402

WORK = pm.ROOT / "data" / "retranslate" / "foreign_lines"
FIELDS = ["id", "slug", "license", "language_original", "is_original",
          "content_full", "content_full_ja", "noindex", "translation_issue", *tc.HIDDEN]
MIN_ZH, MIN_KO = 20, 40

NOTE = (
    "\n注意: この文章は、すでに大部分が日本語に訳されています。日本語になっている部分は一字も変えないでください。"
    "中国語・韓国語のまま残っている行や語句（見出し、表の中、例文、キーワードの一覧を含む）だけを、日本語に訳してください。"
    "固有名詞（サービス名・製品名・人名）はそのままで構いません。\n"
)


def foreign(text: str) -> tuple[int, int]:
    """(中国語のままの行の漢字の数, 韓国語のままの行のハングルの数)。コードの外だけ。"""
    lines = tc.prose_lines(tc.strip_frontmatter(tc.strip_wrapper(text)))
    return sum(tc.chinese_chars(x) for x in lines), sum(tc.korean_chars(x) for x in lines)


def targets() -> list[dict]:
    docs = []
    for d in pm.iter_documents(fields=FIELDS, page=300):
        if not tc.is_target(d):
            continue
        if any(r in ("untranslated", "source_mismatch") for r in (d.get("translation_issue") or [])):
            continue  # 訳を表示していない
        zh, ko = foreign(d["content_full_ja"])
        if zh >= MIN_ZH or ko >= MIN_KO:
            docs.append(d)
    return docs


def result_path(doc_id: str) -> Path:
    return WORK / f"{doc_id}.json"


def fix_doc(client, d: dict) -> dict:
    ja = tc.strip_wrapper(d["content_full_ja"])
    chunks = tr.split_chunks(ja)
    out: list[str] = []
    usage = {"input_tokens": 0, "output_tokens": 0}
    total = sum(1 for c in chunks if c.translate)
    n = 0
    for c in chunks:
        if not c.translate:
            out.append(c.text)
            continue
        n += 1
        before = sum(foreign(c.text))
        prepared = tr.prepare_chunk(c.text) if before else None
        if prepared is None:
            out.append(c.text)
            continue
        best, best_left = c.text, before
        for _ in range(2):
            prompt = tr.PROMPT.format(total=total, index=n, content=prepared.masked, retry_note=NOTE + tr.ZH_NOTE)
            with client.messages.stream(
                model=tr.MODEL, max_tokens=tr.MAX_TOKENS, thinking={"type": "disabled"},
                messages=[{"role": "user", "content": prompt}],
            ) as stream:
                msg = stream.get_final_message()
            usage["input_tokens"] += msg.usage.input_tokens
            usage["output_tokens"] += msg.usage.output_tokens
            if msg.stop_reason != "end_turn":
                continue
            new, problem = tr.finish_chunk(prepared, "".join(b.text for b in msg.content if b.type == "text"))
            if new is None:
                continue
            left = sum(foreign(new))
            if left < best_left:
                best, best_left = new, left
            if left == 0:
                break
        out.append(best)
    new_ja = tr.restore_code(ja, "".join(out))
    res = {"id": d["id"], "slug": d["slug"], "before": list(foreign(ja)), "after": list(foreign(new_ja)),
           "reasons": tc.check({**d, "content_full_ja": new_ja}), "content_full_ja": new_ja, **usage}
    result_path(d["id"]).write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    return res


def run(docs: list[dict]) -> None:
    import os
    import anthropic

    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], max_retries=6, timeout=600)
    WORK.mkdir(parents=True, exist_ok=True)
    todo = [d for d in docs if not result_path(d["id"]).exists()]
    n_in = n_out = 0
    with ThreadPoolExecutor(max_workers=10) as ex:
        for i, r in enumerate(ex.map(lambda d: fix_doc(client, d), todo), 1):
            n_in += r["input_tokens"]
            n_out += r["output_tokens"]
            if i % 20 == 0 or i == len(todo):
                print(f"  {i}/{len(todo)} | 入力 {n_in:,} 出力 {n_out:,} トークン", flush=True)


def usable(d: dict) -> dict | None:
    p = result_path(d["id"])
    if not p.exists():
        return None
    r = json.loads(p.read_text(encoding="utf-8"))
    if r["reasons"] or sum(r["after"]) >= sum(r["before"]):
        return None
    return r


def apply(docs: list[dict]) -> None:
    rows = [(d, r) for d in docs if (r := usable(d))]
    if not rows:
        print("書き込むものがありません")
        return
    ts = time.strftime("%Y%m%d-%H%M%S")
    b = pm.ROOT / "data" / "backups" / f"{ts}-foreign-lines"
    b.mkdir(parents=True)
    (b / "before.json").write_text(json.dumps(
        [{"id": d["id"], "slug": d["slug"], "content_full_ja": d["content_full_ja"]} for d, _ in rows],
        ensure_ascii=False), encoding="utf-8")
    print(f"バックアップ: {b.relative_to(pm.ROOT)}（{len(rows)} 件の書き換え前）")
    changes = [{"id": d["id"], "content_full_ja": r["content_full_ja"]} for d, r in rows]
    for i in range(0, len(changes), 50):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", changes[i:i + 50])  # PUT = 部分更新
        print(f"  書き込み {i + len(changes[i:i + 50])}/{len(changes)}:", pm.wait_task(t["taskUid"]).get("status"))


def main(argv: list[str]) -> int:
    docs = targets()
    zh = sum(foreign(d["content_full_ja"])[0] for d in docs)
    ko = sum(foreign(d["content_full_ja"])[1] for d in docs)
    done = [r for d in docs if (r := usable(d))]
    print(f"対象 {len(docs)} 件 / 残っている中国語 {zh:,} 字・韓国語 {ko:,} 字 / 訳の全体 {sum(len(d['content_full_ja']) for d in docs):,} 字"
          f" / 直せたもの {len(done)} 件")
    if "--run" in argv:
        run(docs)
    elif "--apply" in argv:
        apply(docs)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
