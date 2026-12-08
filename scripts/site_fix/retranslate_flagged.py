"""翻訳が壊れている印（translation_issue）の付いたスキルの本文を、分けて訳し直す。

- 対象: 本番で noindex = true かつ translation_issue があるもの。ただし「原文と対応しない」
  （source_mismatch）は訳し直しても直らないので除く。
- 訳は packages/pipeline/translate_chunks.py（Claude Haiku 5.5。見出しごとに分けて訳す）。
- 訳し直した結果を translation_check でもう一度点検し、問題が無くなったものだけ書き込む
  （content_full_ja を差し替え、noindex と translation_issue を外す）。
- 途中経過は data/retranslate/ に保存する。止めても、同じコマンドで続きから再開できる。

使い方:
  python scripts/site_fix/retranslate_flagged.py --plan          # 件数と字数だけ（API を呼ばない）
  python scripts/site_fix/retranslate_flagged.py --run [--limit N] [--workers 8]   # 訳す（費用がかかる）
  python scripts/site_fix/retranslate_flagged.py --apply         # バックアップ → 本番に書き込む
"""
from __future__ import annotations

import argparse
import collections
import json
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import translate_chunks as tr  # noqa: E402
import translation_check as tc  # noqa: E402

WORK = pm.ROOT / "data" / "retranslate"
FIELDS = ["id", "slug", "license", "language_original", "is_original",
          "content_full", "content_full_ja", "noindex", "translation_issue", *tc.HIDDEN]
# 2026-11 時点の Claude Haiku 5.5 の価格（100 万トークンあたりドル。入力 / 出力）
PRICE_IN, PRICE_OUT = 0.10, 0.50


def targets() -> list[dict]:
    docs = []
    for d in pm.iter_documents(fields=FIELDS, page=100, flt="noindex = true"):
        reasons = d.get("translation_issue") or []
        if reasons and "source_mismatch" not in reasons and (d.get("content_full") or "").strip():
            docs.append(d)
    return sorted(docs, key=lambda d: len(d["content_full"]))


def result_path(doc_id: str) -> Path:
    return WORK / "results" / f"{doc_id}.json"


def plan(docs: list[dict]) -> None:
    n_chunks = n_chars = n_pass = 0
    for d in docs:
        chunks = tr.split_chunks(d["content_full"])
        n_chunks += sum(1 for c in chunks if c.translate)
        n_chars += sum(len(c.text) for c in chunks if c.translate)
        n_pass += sum(len(c.text) for c in chunks if not c.translate)
    done = sum(1 for d in docs if result_path(d["id"]).exists())
    print(f"対象 {len(docs)} 件 / 訳すかたまり {n_chunks} 個・{n_chars:,} 字 / そのまま通す {n_pass:,} 字 / 訳し終えたもの {done} 件")


def run_one(client, doc: dict, usage: dict, lock: threading.Lock) -> dict:
    cache_file = WORK / "chunks" / f"{doc['id']}.json"
    cache = json.loads(cache_file.read_text(encoding="utf-8")) if cache_file.exists() else {}
    local: dict = {}
    res = {"id": doc["id"], "slug": doc["slug"], "old_reasons": doc.get("translation_issue") or []}
    try:
        ja = tr.translate_document(client, doc["content_full"], usage=local, cache=cache)
        res["content_full_ja"] = ja
        res["reasons"] = tc.check({**doc, "content_full_ja": ja})
    except tr.TranslationFailed as e:
        res["error"] = str(e)
    except Exception as e:  # API の一時的な失敗など。次の実行でやり直す
        res["error"] = f"{type(e).__name__}: {str(e)[:200]}"
        res["retry"] = True
    finally:
        cache_file.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
        with lock:
            for k, v in local.items():
                usage[k] = usage.get(k, 0) + v
    if not res.get("retry"):
        result_path(doc["id"]).write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    return res


def run(docs: list[dict], workers: int, limit: int | None) -> None:
    import os
    import anthropic

    pm._load_env()
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], max_retries=6, timeout=600)
    (WORK / "chunks").mkdir(parents=True, exist_ok=True)
    (WORK / "results").mkdir(parents=True, exist_ok=True)
    todo = [d for d in docs if not result_path(d["id"]).exists()]
    if limit:
        todo = todo[:limit]
    print(f"訳す: {len(todo)} 件（訳し終えたもの {len(docs) - len([d for d in docs if not result_path(d['id']).exists()])} 件は飛ばす）", flush=True)
    usage: dict = {}
    lock = threading.Lock()
    t0 = time.time()
    stat: collections.Counter[str] = collections.Counter()
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(run_one, client, d, usage, lock) for d in todo]
        for i, f in enumerate(as_completed(futs), 1):
            r = f.result()
            stat["error" if "error" in r else ("ok" if not r["reasons"] else "still_flagged")] += 1
            if i % 10 == 0 or i == len(futs):
                cost = usage.get("input_tokens", 0) / 1e6 * PRICE_IN + usage.get("output_tokens", 0) / 1e6 * PRICE_OUT
                print(f"  {i}/{len(futs)} {dict(stat)} | 入力 {usage.get('input_tokens', 0):,} 出力 {usage.get('output_tokens', 0):,} トークン"
                      f" | 約 ${cost:.2f} | {time.time() - t0:.0f} 秒", flush=True)
    log = WORK / "usage.jsonl"
    with log.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"at": time.strftime("%Y-%m-%d %H:%M:%S"), "docs": len(todo), **usage, **stat}, ensure_ascii=False) + "\n")


def summarize(docs: list[dict]) -> tuple[list[dict], collections.Counter]:
    ok: list[dict] = []
    stat: collections.Counter[str] = collections.Counter()
    for d in docs:
        p = result_path(d["id"])
        if not p.exists():
            stat["未実行"] += 1
            continue
        r = json.loads(p.read_text(encoding="utf-8"))
        if "error" in r:
            stat["訳せなかった"] += 1
            continue
        # コードの囲みは原文のものに戻してから、もう一度点検する
        ja = tr.restore_code(d["content_full"], r["content_full_ja"])
        if tc.check({**d, "content_full_ja": ja}):
            stat["訳したが点検に通らない"] += 1
        else:
            stat["直った"] += 1
            ok.append({"id": d["id"], "slug": d["slug"], "content_full_ja": ja})
    return ok, stat


def apply(docs: list[dict]) -> None:
    ok, stat = summarize(docs)
    print(dict(stat))
    if not ok:
        return
    ts = time.strftime("%Y%m%d-%H%M%S")
    bdir = pm.ROOT / "data" / "backups" / f"{ts}-retranslate"
    bdir.mkdir(parents=True)
    by_id = {d["id"]: d for d in docs}
    with (bdir / "before.jsonl").open("w", encoding="utf-8") as fh:
        for o in ok:
            d = by_id[o["id"]]
            fh.write(json.dumps({k: d.get(k) for k in ("id", "slug", "content_full_ja", "noindex", "translation_issue")}, ensure_ascii=False) + "\n")
    print(f"バックアップ: {bdir.relative_to(pm.ROOT)}（{len(ok)} 件の書き換え前）")
    changes = [{"id": o["id"], "content_full_ja": o["content_full_ja"], "noindex": False, "translation_issue": []} for o in ok]
    for i in range(0, len(changes), 20):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", changes[i:i + 20])
        st = pm.wait_task(t["taskUid"]).get("status")
        if st != "succeeded":
            raise SystemExit(f"書き込み失敗: {st}")
    n = sum(1 for _ in pm.iter_documents(fields=["id"], flt="noindex = true"))
    print(f"書き込み {len(changes)} 件。本番で noindex = true のスキル: {n}")


def main() -> int:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--plan", action="store_true")
    g.add_argument("--run", action="store_true")
    g.add_argument("--apply", action="store_true")
    ap.add_argument("--limit", type=int)
    ap.add_argument("--workers", type=int, default=8)
    a = ap.parse_args()
    docs = targets()
    if a.plan:
        plan(docs)
        print(dict(summarize(docs)[1]))
    elif a.run:
        run(docs, a.workers, a.limit)
        print(dict(summarize(docs)[1]))
    else:
        apply(docs)
    return 0


if __name__ == "__main__":
    sys.exit(main())
