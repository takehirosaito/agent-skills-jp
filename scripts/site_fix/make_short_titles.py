"""スキルページの題に足す「一言説明」（title_ja）を、Claude Haiku 5.5 で作って本番に入れる。

- 対象: サイトに出ているスキルのうち、機械的に作る題が途中で切れる（「…」が付く）もの。
  すでに title_ja があるものは作り直さない（--redo で作り直す）。
- 20 件ずつまとめて頼み、全角換算で 30 字以内・かな入り・「…」なし、の条件に合うものだけ採る。
  合わなかったものは 1 回だけ頼み直し、それでも合わなければ入れない（機械的な題のまま）。
- 結果は data/short_titles.jsonl にためる（07_index.py が索引を作り直すときにも読む）。

使い方:
  python scripts/site_fix/make_short_titles.py --plan                 # 件数だけ（API を呼ばない）
  python scripts/site_fix/make_short_titles.py --run [--limit N]      # 作る（費用がかかる）
  python scripts/site_fix/make_short_titles.py --apply                # バックアップ → 本番に書き込む
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import short_title as st  # noqa: E402
import translation_check as tc  # noqa: E402

OUT = pm.ROOT / "data" / "short_titles.jsonl"
FIELDS = ["id", "slug", "name", "description_ja", "title_ja", *tc.HIDDEN]
BATCH = 20
PRICE_IN, PRICE_OUT = 0.10, 0.50  # Claude Haiku 5.5。100 万トークンあたりドル（2026-11 時点）


def load_done() -> dict[str, dict]:
    done: dict[str, dict] = {}
    if OUT.exists():
        for line in OUT.read_text(encoding="utf-8").splitlines():
            if line.strip():
                r = json.loads(line)
                done[r["id"]] = r
    return done


def targets(redo: bool) -> tuple[list[dict], int]:
    docs, visible = [], 0
    for d in pm.iter_documents(fields=FIELDS, page=1000):
        if any(d.get(k) for k in tc.HIDDEN):
            continue
        visible += 1
        if st.needs_short_title(d.get("name") or "", d.get("description_ja")) and (redo or not d.get("title_ja")):
            docs.append(d)
    return docs, visible


def ask(client, items: list[dict], usage: dict, lock: threading.Lock) -> dict[str, str]:
    msg = client.messages.create(
        model=st.MODEL, max_tokens=4000, thinking={"type": "disabled"},
        messages=[{"role": "user", "content": st.build_prompt(items)}],
    )
    with lock:
        usage["input_tokens"] = usage.get("input_tokens", 0) + msg.usage.input_tokens
        usage["output_tokens"] = usage.get("output_tokens", 0) + msg.usage.output_tokens
    if msg.stop_reason != "end_turn":
        return {}
    return st.parse_reply("".join(b.text for b in msg.content if b.type == "text"), items)


def run(docs: list[dict], limit: int | None, workers: int) -> None:
    import anthropic

    pm._load_env()
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], max_retries=6, timeout=300)
    done = load_done()
    todo = [d for d in docs if d["id"] not in done]
    if limit:
        todo = todo[:limit]
    print(f"作る: {len(todo)} 件（作り終えたもの {len(docs) - len([d for d in docs if d['id'] not in done])} 件は飛ばす）", flush=True)
    usage: dict = {}
    lock = threading.Lock()
    by_id = {d["id"]: d for d in todo}
    got: dict[str, str] = {}

    def round_(items: list[dict]) -> None:
        batches = [items[i:i + BATCH] for i in range(0, len(items), BATCH)]
        with ThreadPoolExecutor(max_workers=workers) as ex:
            for f in as_completed([ex.submit(ask, client, b, usage, lock) for b in batches]):
                try:
                    got.update(f.result())
                except Exception as e:  # 一時的な失敗。頼み直しの回か、次の実行でやり直す
                    print("  失敗:", type(e).__name__, str(e)[:120], flush=True)

    round_(todo)
    missing = [d for d in todo if d["id"] not in got]
    print(f"  1 回目: {len(got)} 件。条件に合わなかった {len(missing)} 件を頼み直す", flush=True)
    if missing:
        round_(missing)
    with OUT.open("a", encoding="utf-8") as fh:
        for doc_id, title in got.items():
            fh.write(json.dumps({"id": doc_id, "slug": by_id[doc_id]["slug"], "title_ja": title}, ensure_ascii=False) + "\n")
    cost = usage.get("input_tokens", 0) / 1e6 * PRICE_IN + usage.get("output_tokens", 0) / 1e6 * PRICE_OUT
    print(f"できた {len(got)} / {len(todo)} 件 | 入力 {usage.get('input_tokens', 0):,} 出力 {usage.get('output_tokens', 0):,} トークン | 約 ${cost:.2f}")


def apply(docs: list[dict]) -> None:
    done = load_done()
    changes = [{"id": d["id"], "title_ja": done[d["id"]]["title_ja"]} for d in docs if d["id"] in done]
    print(f"書き込む: {len(changes)} 件（対象 {len(docs)} 件のうち、作れなかった {len(docs) - len(changes)} 件は機械的な題のまま）")
    if not changes:
        return
    ts = time.strftime("%Y%m%d-%H%M%S")
    bdir = pm.ROOT / "data" / "backups" / f"{ts}-short-titles"
    bdir.mkdir(parents=True)
    settings = pm.req("GET", f"/indexes/{pm.INDEX}/settings")
    (bdir / "settings_before.json").write_text(json.dumps(settings, ensure_ascii=False, indent=1), encoding="utf-8")
    (bdir / "before.json").write_text(json.dumps(
        [{"id": d["id"], "slug": d["slug"], "title_ja": d.get("title_ja")} for d in docs if d["id"] in done],
        ensure_ascii=False), encoding="utf-8")
    print(f"バックアップ: {bdir.relative_to(pm.ROOT)}")
    displayed = settings.get("displayedAttributes") or ["*"]
    if displayed != ["*"] and "title_ja" not in displayed:
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/settings/displayed-attributes", displayed + ["title_ja"])
        print("displayed に title_ja を追加:", pm.wait_task(t["taskUid"]).get("status"))
    for i in range(0, len(changes), 1000):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", changes[i:i + 1000])
        print(f"  書き込み {min(i + 1000, len(changes))}/{len(changes)}:", pm.wait_task(t["taskUid"]).get("status"))


def main() -> int:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--plan", action="store_true")
    g.add_argument("--run", action="store_true")
    g.add_argument("--apply", action="store_true")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--redo", action="store_true")
    a = ap.parse_args()
    docs, visible = targets(a.redo or a.apply)
    if a.plan:
        chars = sum(len(st.one_line(st.strip_credit(d.get("description_ja") or ""))[:400]) for d in docs)
        print(f"サイトに出ているスキル {visible} 件 / 題が途中で切れるもの {len(docs)} 件 / 説明文 合計 {chars:,} 字 / 作り終えたもの {len([d for d in docs if d['id'] in load_done()])} 件")
    elif a.run:
        run(docs, a.limit, a.workers)
    else:
        apply(docs)
    return 0


if __name__ == "__main__":
    sys.exit(main())
