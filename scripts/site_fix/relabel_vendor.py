"""「想定ツール」（vendor）を、いまの判定規則で付け直す。

本番の索引には、判定の根拠が記録に残っていない「claude」が多く入っている
（規則に当てはめると何のツール向けとも言えないもの）。
packages/pipeline/02_parse.py の detect_vendor を全件に当て直し、食い違うものだけを書き換える。
ALSEL オリジナルは触らない。

    python scripts/site_fix/relabel_vendor.py plan  --dir data/site_fix/vendor-YYYYMMDD   # 読むだけ
    python scripts/site_fix/relabel_vendor.py apply --dir data/site_fix/vendor-YYYYMMDD   # 本番を書き換える
    python scripts/site_fix/relabel_vendor.py rollback --dir data/site_fix/vendor-YYYYMMDD

apply は vendor の 1 項目だけを部分更新する（件数は変わらない）。書き換える前の値は before.jsonl に残す。
"""
from __future__ import annotations

import argparse
import importlib
import json
import sys
import time
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402

parse = importlib.import_module("02_parse")

HIDDEN = ("is_template", "is_internal", "is_off_topic", "is_duplicate", "is_chinese_leak")
MAX_PLAN_AGE_SEC = 24 * 3600


def write_jsonl(p: Path, rows) -> None:
    with p.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def load_jsonl(p: Path) -> list[dict]:
    return [json.loads(line) for line in p.open(encoding="utf-8") if line.strip()]


def read_prod() -> list[dict]:
    return list(pm.iter_documents(["id", "slug", "vendor", "repo_path", "repo_name", "is_original", *HIDDEN], page=1000))


def visible(d: dict) -> bool:
    return not any(d.get(h) for h in HIDDEN)


def cmd_plan(work: Path) -> None:
    docs = read_prod()
    changes, before = [], []
    now_vis, new_vis, moves = Counter(), Counter(), Counter()
    for d in docs:
        old = d.get("vendor")
        new = old if d.get("is_original") else parse.detect_vendor(d.get("repo_path") or "", d.get("repo_name") or "")
        if visible(d):
            now_vis[old] += 1
            new_vis[new] += 1
        if new != old:
            changes.append({"id": d["id"], "vendor": new})
            before.append({"id": d["id"], "vendor": old})
            moves[f"{old} -> {new}"] += 1
    write_jsonl(work / "changes.jsonl", changes)
    write_jsonl(work / "before.jsonl", before)
    report = {
        "planned_at": int(time.time()),
        "total": len(docs),
        "changes": len(changes),
        "moves": dict(moves.most_common()),
        "visible_now": dict(now_vis),
        "visible_after": dict(new_vis),
    }
    (work / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


def put_all(rows: list[dict]) -> None:
    for i in range(0, len(rows), 2000):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", rows[i:i + 2000])  # PUT = 部分更新
        res = pm.wait_task(t["taskUid"])
        if res.get("status") != "succeeded":
            raise SystemExit(f"更新に失敗: {res.get('error')}")


def count() -> int:
    return pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]


def cmd_apply(work: Path) -> None:
    report = json.loads((work / "report.json").read_text(encoding="utf-8"))
    if time.time() - report["planned_at"] > MAX_PLAN_AGE_SEC:
        raise SystemExit("plan が 24 時間より古い。plan をやり直す")
    changes = load_jsonl(work / "changes.jsonl")
    before = load_jsonl(work / "before.jsonl")
    if len(changes) != len(before):
        raise SystemExit("changes と before の件数が合わない")
    n0 = count()
    put_all(changes)
    n1 = count()
    if n0 != n1:
        raise SystemExit(f"件数が変わった: {n0} -> {n1}")
    want = {c["id"]: c["vendor"] for c in changes}
    bad = sum(1 for d in read_prod() if d["id"] in want and d.get("vendor") != want[d["id"]])
    (work / "applied.json").write_text(
        json.dumps({"applied_at": int(time.time()), "changed": len(changes), "mismatch": bad, "total": n1}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"書き換え {len(changes)} 件 / 全体 {n1} 件（変わらず）/ 食い違い {bad} 件")


def cmd_rollback(work: Path) -> None:
    before = load_jsonl(work / "before.jsonl")
    put_all(before)
    print(f"元に戻した: {len(before)} 件")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "apply", "rollback"])
    ap.add_argument("--dir", required=True)
    args = ap.parse_args()
    work = Path(args.dir).resolve()
    work.mkdir(parents=True, exist_ok=True)
    {"plan": cmd_plan, "apply": cmd_apply, "rollback": cmd_rollback}[args.cmd](work)


if __name__ == "__main__":
    main()
