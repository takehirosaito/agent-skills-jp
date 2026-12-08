"""本番 Meilisearch の全ドキュメント + 設定を data/backups/<timestamp>/ に書き出す。

data/ は gitignore 済み。復元は JSONL を documents API に POST し直せばよい（id が主キー）。
使い方: python scripts/site_fix/backup_index.py [ラベル]
"""
import hashlib
import json
import sys
import time

from prod_meili import INDEX, ROOT, iter_documents, req


def main():
    label = sys.argv[1] if len(sys.argv) > 1 else "full"
    out_dir = ROOT / "data" / "backups" / f"{time.strftime('%Y%m%d-%H%M%S')}-{label}"
    out_dir.mkdir(parents=True, exist_ok=True)
    settings = req("GET", f"/indexes/{INDEX}/settings")
    (out_dir / "settings.json").write_text(json.dumps(settings, ensure_ascii=False, indent=2), encoding="utf-8")
    stats = req("GET", f"/indexes/{INDEX}/stats")
    (out_dir / "stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")
    n = 0
    h = hashlib.sha256()
    with (out_dir / "skills.jsonl").open("w", encoding="utf-8") as f:
        for d in iter_documents(page=500):
            line = json.dumps(d, ensure_ascii=False, sort_keys=True) + "\n"
            f.write(line)
            h.update(line.encode())
            n += 1
    expected = stats.get("numberOfDocuments")
    (out_dir / "MANIFEST.json").write_text(json.dumps({
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "label": label, "documents": n, "expected": expected, "sha256": h.hexdigest(),
    }, indent=2), encoding="utf-8")
    print(f"backup: {n} docs (index reports {expected}) -> {out_dir.relative_to(ROOT)}")
    if n != expected:
        sys.exit(2)


if __name__ == "__main__":
    main()
