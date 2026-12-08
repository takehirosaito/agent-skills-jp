"""packages/pipeline/excluded_skills.txt に書いたスキルを本番 Meilisearch から削除する。

手順: 対象を全項目つきで data/backups/ に書き出し → delete-batch → 件数を再確認。
既定は dry-run。実際に消すときは --apply。
使い方: python scripts/site_fix/remove_skills.py [--apply]
"""
import json
import sys
import time

from prod_meili import INDEX, ROOT, iter_documents, req, wait_task

sys.path.insert(0, str(ROOT / "packages" / "pipeline"))
from config import EXCLUDED_SKILLS, is_excluded_skill  # noqa: E402

from remove_repo import visible_counts  # noqa: E402


def main():
    apply = "--apply" in sys.argv
    docs = [d for d in iter_documents(page=500) if is_excluded_skill(d.get("repo_url"), d.get("repo_path"))]
    total_before = req("GET", f"/indexes/{INDEX}/stats")["numberOfDocuments"]
    vis_before, cat_before = visible_counts()
    print(f"除外リスト {len(EXCLUDED_SKILLS)} 行 / 本番にある対象: {len(docs)} 件 / 索引全体 {total_before} 件 / サイト表示 {vis_before} 件")
    for d in docs:
        print(f"  {d['slug']}  {d.get('repo_url')}  {d.get('repo_path')}")
    if not docs:
        return
    out_dir = ROOT / "data" / "backups" / f"{time.strftime('%Y%m%d-%H%M%S')}-removed-skills"
    out_dir.mkdir(parents=True, exist_ok=True)
    with (out_dir / "removed.jsonl").open("w", encoding="utf-8") as f:
        for d in docs:
            f.write(json.dumps(d, ensure_ascii=False, sort_keys=True) + "\n")
    (out_dir / "slugs.txt").write_text("\n".join(sorted(d["slug"] for d in docs)) + "\n", encoding="utf-8")
    print(f"書き出し: {out_dir.relative_to(ROOT)}/removed.jsonl")
    if not apply:
        print("dry-run。削除するには --apply")
        return
    res = req("POST", f"/indexes/{INDEX}/documents/delete-batch", [d["id"] for d in docs])
    t = wait_task(res["taskUid"])
    print(f"delete task {res['taskUid']}: {t.get('status')} deleted={t.get('details', {}).get('deletedDocuments')}")
    total_after = req("GET", f"/indexes/{INDEX}/stats")["numberOfDocuments"]
    vis_after, cat_after = visible_counts()
    remain = sum(1 for d in iter_documents(fields=["repo_url", "repo_path"], page=1000)
                 if is_excluded_skill(d.get("repo_url"), d.get("repo_path")))
    summary = {
        "removed": len(docs), "remaining": remain,
        "index_total": [total_before, total_after], "visible_total": [vis_before, vis_after],
        "category_delta": {k: [cat_before.get(k, 0), cat_after.get(k, 0)]
                           for k in sorted(set(cat_before) | set(cat_after)) if cat_before.get(k, 0) != cat_after.get(k, 0)},
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
