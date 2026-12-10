"""本番にあるスキルの、スター数・最終更新日・品質スコアを GitHub から取り直す。費用のかかる API は使わない。

品質スコアの式は packages/pipeline/04_score.py の compute_score と同じ。
スター数と最終更新日（リポジトリへの最後の push）が変わると、スコアも変わる。

  plan      本番と GitHub を読み、変わるものを data/refresh/<日付>/ に書き出す。本番は書き換えない
  apply     plan の結果を本番に入れる。書き換える前の値は before.jsonl に残してある
  rollback  before.jsonl の値に戻す

使い方（リポジトリのルートで）:
  .venv/bin/python scripts/refresh/refresh_stats.py plan
  .venv/bin/python scripts/refresh/refresh_stats.py apply --dir data/refresh/20261210

書き換えるのは github_stars / last_updated / quality_score と、入っていないときの content_length だけ。
ライセンス、説明文、本文、表示・非表示は触らない。ALSEL のオリジナルは対象外。
GitHub から引けなかったリポジトリ（消えた・非公開になった・通信の失敗）のスキルは、何も変えずに一覧に出す。
"""
import argparse
import importlib
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "site_fix"))
sys.path.insert(0, str(ROOT / "scripts" / "recollect"))
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))

import collect_skills_sh as cs  # noqa: E402
import prod_meili as pm  # noqa: E402

m4 = importlib.import_module("04_score")

HIDDEN_FLAGS = cs.HIDDEN_FLAGS
FIELDS = ["id", "slug", "name", "repo_name", "description_original", "content_length", "license",
          "github_stars", "last_updated", "quality_score", "is_original", "noindex", *HIDDEN_FLAGS]
# 取得に失敗した（通信・回数上限）リポジトリがこれより多いときは、GitHub 側の不調とみなして本番に入れない
MAX_FAILED_RATIO = 0.05
# 「無い・非公開」がこれより多いときも、いつもと違うので入れない（2026-12-10 の実測は 8%）
MAX_GONE_RATIO = 0.20
# plan から apply までに空けてよい時間
MAX_PLAN_AGE_HOURS = 24


def log(*a):
    print(*a, flush=True)


def write_jsonl(p: Path, rows) -> None:
    with p.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def load_jsonl(p: Path) -> list[dict]:
    return [json.loads(l) for l in p.open(encoding="utf-8") if l.strip()]


def read_prod() -> list[dict]:
    docs = [d for d in pm.iter_documents(FIELDS, page=1000) if not d.get("is_original")]
    # 古いデータには content_length が無い。本文を取って数える（スコアの式が本文の長さを使う）
    need = [d["id"] for d in docs if d.get("content_length") is None]
    log(f"本番: {len(docs)} 件（オリジナルを除く）。本文の長さが入っていない: {len(need)} 件")
    lengths = {}
    for i in range(0, len(need), 100):
        part = need[i:i + 100]
        flt = "id IN [" + ", ".join(json.dumps(x) for x in part) + "]"
        for d in pm.iter_documents(["id", "content_full"], page=100, flt=flt):
            lengths[d["id"]] = len(d.get("content_full") or "")
        if (i // 100) % 20 == 0:
            log(f"  本文の長さ {min(i + 100, len(need))}/{len(need)}")
    for d in docs:
        if d.get("content_length") is None:
            d["content_length"] = lengths.get(d["id"], 0)
            d["_add_length"] = True
    return docs


def cmd_plan(args, work: Path) -> None:
    work.mkdir(parents=True, exist_ok=True)
    docs = read_prod()
    names = {d["repo_name"].lower() for d in docs if d.get("repo_name") and "/" in d["repo_name"]}
    repos = cs.resolve_repos(work, names)

    found = {k for k in names if k in repos and not repos[k].get("missing")}
    gone = {k for k in names if k in repos and repos[k].get("missing")}
    failed = names - found - gone
    log(f"リポジトリ: {len(names)} / 引けた {len(found)} / 無い・非公開 {len(gone)} / 取得に失敗 {len(failed)}")

    changes, before, unresolved = [], [], []
    stat = Counter()
    for d in docs:
        key = (d.get("repo_name") or "").lower()
        r = repos.get(key)
        if not r or r.get("missing"):
            unresolved.append({"id": d["id"], "slug": d.get("slug"), "repo_name": d.get("repo_name"),
                               "reason": "無い・非公開" if r else "取得に失敗",
                               "hidden": any(d.get(k) for k in HIDDEN_FLAGS)})
            continue
        stars, pushed = r.get("stars") or 0, r.get("pushed_at")
        score = m4.compute_score(
            {"description_original": d.get("description_original") or "", "name": d.get("name") or "",
             "content_length": d.get("content_length") or 0},
            {"stars": stars, "last_updated": pushed, "license": d.get("license")})
        new = {"github_stars": stars, "last_updated": pushed, "quality_score": score}
        old = {k: d.get(k) for k in new}
        diff = {k: v for k, v in new.items() if old[k] != v}
        if d.get("_add_length"):
            diff["content_length"] = d["content_length"]
        if not diff:
            stat["変わらない"] += 1
            continue
        stat["変わる"] += 1
        for k in ("github_stars", "last_updated", "quality_score"):
            if k in diff:
                stat[f"  {k}"] += 1
        if "quality_score" in diff:
            stat["  スコアが上がる" if score > (old["quality_score"] or 0) else "  スコアが下がる"] += 1
        changes.append({"id": d["id"], **diff})
        before.append({"id": d["id"], **{k: d.get(k) for k in diff if k != "content_length"}})
        if (old["github_stars"] or 0) == 0 and stars > 0:
            stat["  スター数が 0 → 入る"] += 1
        if not old["last_updated"] and pushed:
            stat["  更新日が空 → 入る"] += 1

    write_jsonl(work / "changes.jsonl", changes)
    write_jsonl(work / "before.jsonl", before)
    write_jsonl(work / "unresolved.jsonl", unresolved)
    report = {
        "作った時刻": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "epoch": int(time.time()),
        "本番の件数（オリジナルを除く）": len(docs), "リポジトリ": len(names),
        "引けたリポジトリ": len(found), "無い・非公開のリポジトリ": len(gone), "取得に失敗したリポジトリ": len(failed),
        "引けなかったリポジトリのスキル": len(unresolved),
        "うち表示中": sum(not u["hidden"] for u in unresolved),
        **{k.strip(): v for k, v in stat.items()},
    }
    (work / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    log(json.dumps(report, ensure_ascii=False, indent=2))
    summary(work, ["## スター数・更新日・品質スコアの取り直し", "",
                   f"- 対象: {len(docs)} 件（{len(names)} リポジトリ）",
                   f"- 変わる: {stat['変わる']} 件（スコアが上がる {stat['  スコアが上がる']}・下がる {stat['  スコアが下がる']}）",
                   f"- リポジトリが無い・非公開になっていた: {len(gone)} リポジトリ（スキル {len(unresolved)} 件、うち表示中 {report['うち表示中']} 件）。値は変えていない",
                   f"- 取得に失敗: {len(failed)} リポジトリ"])


def summary(work: Path, lines: list[str]) -> None:
    text = "\n".join(lines) + "\n"
    with (work / "summary.md").open("a", encoding="utf-8") as f:
        f.write(text)
    out = os.environ.get("GITHUB_STEP_SUMMARY")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(text)


def put_all(rows: list[dict]) -> None:
    for i in range(0, len(rows), 2000):
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", rows[i:i + 2000])  # PUT = 部分更新
        res = pm.wait_task(t["taskUid"])
        if res.get("status") != "succeeded":
            raise SystemExit(f"本番への書き込みに失敗: {res.get('status')} {res.get('error')}")
        log(f"  {min(i + 2000, len(rows))}/{len(rows)}")


def cmd_apply(args, work: Path) -> None:
    report = json.loads((work / "report.json").read_text(encoding="utf-8"))
    age = (time.time() - report["epoch"]) / 3600
    if age > MAX_PLAN_AGE_HOURS:
        raise SystemExit(f"plan が古い（{age:.0f} 時間前）。plan をやり直す")
    n = max(report["リポジトリ"], 1)
    failed, gone = report["取得に失敗したリポジトリ"] / n, report["無い・非公開のリポジトリ"] / n
    if failed > MAX_FAILED_RATIO or gone > MAX_GONE_RATIO:
        raise SystemExit(f"引けなかったリポジトリが多すぎる（失敗 {failed:.0%}・無い {gone:.0%}）。GitHub 側の不調かもしれないので入れない")
    changes = load_jsonl(work / "changes.jsonl")
    if not (work / "before.jsonl").exists():
        raise SystemExit("before.jsonl（書き換える前の値）が無い")
    total = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    log(f"本番に入れる: {len(changes)} 件（本番は {total} 件）")
    put_all(changes)
    after = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    if after != total:
        raise SystemExit(f"件数が変わった（{total} → {after}）。部分更新のはずなので確かめる")
    (work / "applied.json").write_text(json.dumps({"at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "count": len(changes)}), encoding="utf-8")
    summary(work, [f"- 本番に入れた: {len(changes)} 件", ""])
    log("完了")


def cmd_rollback(args, work: Path) -> None:
    before = load_jsonl(work / "before.jsonl")
    log(f"元に戻す: {len(before)} 件")
    put_all(before)
    log("完了")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "apply", "rollback"])
    ap.add_argument("--dir", default=str(ROOT / "data" / "refresh" / time.strftime("%Y%m%d")))
    args = ap.parse_args()
    work = Path(args.dir).resolve()
    {"plan": cmd_plan, "apply": cmd_apply, "rollback": cmd_rollback}[args.cmd](args, work)


if __name__ == "__main__":
    main()
