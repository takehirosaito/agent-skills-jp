"""元の GitHub リポジトリが無くなった（消えた・非公開になった）スキルを、本番から外す。

refresh_stats.py plan が書き出す unresolved.jsonl を元にする。自動では動かさない（人が決めてから流す）。

  plan   リポジトリが本当に無いかを GitHub に聞き直し、対象を gone_targets.jsonl に書く。本番は読むだけ
  apply  対象を全項目つきで data/backups/ に書き出してから、本番から削除する

使い方（リポジトリのルートで）:
  .venv/bin/python scripts/refresh/remove_gone.py plan  --dir data/refresh/20261210
  .venv/bin/python scripts/refresh/remove_gone.py apply --dir data/refresh/20261210

既定では、サイトに表示されているものだけが対象（--include-hidden で非表示のものも含める）。
聞き直しは 2 通り（GraphQL と REST）で行い、両方が「無い」と答えたリポジトリだけを対象にする。
戻すときは、バックアップの removed.jsonl を documents API に POST し直す（id が主キー）。
"""
import argparse
import json
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "site_fix"))
sys.path.insert(0, str(ROOT / "scripts" / "recollect"))
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))

import collect_skills_sh as cs  # noqa: E402
import prod_meili as pm  # noqa: E402
from remove_repo import visible_counts  # noqa: E402


def load_jsonl(p: Path) -> list[dict]:
    return [json.loads(l) for l in p.open(encoding="utf-8") if l.strip()]


def cmd_plan(args, work: Path) -> None:
    rows = [u for u in load_jsonl(work / "unresolved.jsonl") if u["reason"] == "無い・非公開" and (args.include_hidden or not u["hidden"])]
    names = sorted({u["repo_name"].lower() for u in rows})
    print(f"候補: スキル {len(rows)} 件 / {len(names)} リポジトリ。GitHub に聞き直す")
    with tempfile.TemporaryDirectory() as tmp:  # 控えを使わず、いまの状態を聞く
        fresh = cs.resolve_repos(Path(tmp), set(names))

    def rest(n: str) -> int:
        st, _ = cs.gh(f"https://api.github.com/repos/{n}")
        return st

    with ThreadPoolExecutor(4) as ex:
        status = dict(zip(names, ex.map(rest, names)))
    gone = {n for n in names if fresh.get(n, {}).get("missing") and status[n] == 404}
    back = sorted(set(names) - gone)
    targets = [u for u in rows if u["repo_name"].lower() in gone]
    with (work / "gone_targets.jsonl").open("w", encoding="utf-8") as f:
        for u in targets:
            f.write(json.dumps(u, ensure_ascii=False) + "\n")
    (work / "gone_plan.json").write_text(json.dumps({"epoch": int(time.time()), "targets": len(targets), "repos": len(gone)}), encoding="utf-8")
    print(f"両方が「無い」と答えた: {len(gone)} リポジトリ / スキル {len(targets)} 件 → gone_targets.jsonl")
    if back:
        print(f"対象から外した（どちらかが「ある」・または聞けなかった）: {len(back)} リポジトリ。例: {back[:5]}")


def cmd_apply(args, work: Path) -> None:
    plan = json.loads((work / "gone_plan.json").read_text(encoding="utf-8"))
    if time.time() - plan["epoch"] > 6 * 3600:
        raise SystemExit("plan が古い（6 時間以上前）。plan をやり直す")
    targets = load_jsonl(work / "gone_targets.jsonl")
    ids = [t["id"] for t in targets]
    docs = []
    for i in range(0, len(ids), 100):
        flt = "id IN [" + ", ".join(json.dumps(x) for x in ids[i:i + 100]) + "]"
        docs += list(pm.iter_documents(page=100, flt=flt))
    total_before = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    vis_before, _ = visible_counts()
    print(f"対象 {len(ids)} 件のうち本番にある: {len(docs)} 件 / 索引全体 {total_before} 件 / サイト表示 {vis_before} 件")
    if not docs:
        return
    out_dir = ROOT / "data" / "backups" / f"{time.strftime('%Y%m%d-%H%M%S')}-removed-gone-repos"
    out_dir.mkdir(parents=True, exist_ok=True)
    with (out_dir / "removed.jsonl").open("w", encoding="utf-8") as f:
        for d in docs:
            f.write(json.dumps(d, ensure_ascii=False, sort_keys=True) + "\n")
    (out_dir / "slugs.txt").write_text("\n".join(sorted(d["slug"] for d in docs)) + "\n", encoding="utf-8")
    if sum(1 for _ in (out_dir / "removed.jsonl").open(encoding="utf-8")) != len(docs):
        raise SystemExit("バックアップの件数が合わない。削除しない")
    print(f"バックアップ: {out_dir.relative_to(ROOT)}/removed.jsonl（{len(docs)} 件・全項目）")
    res = pm.req("POST", f"/indexes/{pm.INDEX}/documents/delete-batch", [d["id"] for d in docs])
    t = pm.wait_task(res["taskUid"])
    if t.get("status") != "succeeded":
        raise SystemExit(f"削除に失敗: {t.get('status')} {t.get('error')}")
    total_after = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    vis_after, _ = visible_counts()
    print(f"索引全体: {total_before} → {total_after}（{total_after - total_before}）/ サイト表示: {vis_before} → {vis_after}（{vis_after - vis_before}）")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plan", "apply"])
    ap.add_argument("--dir", required=True)
    ap.add_argument("--include-hidden", action="store_true")
    args = ap.parse_args()
    {"plan": cmd_plan, "apply": cmd_apply}[args.cmd](args, Path(args.dir).resolve())


if __name__ == "__main__":
    main()
