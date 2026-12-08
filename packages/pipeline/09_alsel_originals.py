"""
パイプライン step 09: ALSEL 独自スキルを登録
============================================
skills/ 配下の SKILL.md を自動で走査し、ALSEL 独自スキル（is_original=true / is_featured=true）
として Meilisearch に投入する。あわせて data/alsel_originals.jsonl を書き出す（07_index.py が読む）。

組み立て・投入・差分確認の中身は originals.py にある（scripts/ingest_originals.py と共通）。
frontmatter で指定できる項目（category / updated_at / published_at / source_type / source_url）も
originals.py の冒頭を参照。

使い方:
  python packages/pipeline/09_alsel_originals.py                 # ローカルの Meilisearch に全件
  python packages/pipeline/09_alsel_originals.py --dry-run       # 変わる点だけ表示
  python packages/pipeline/09_alsel_originals.py --target prod   # 本番に全件
  python packages/pipeline/09_alsel_originals.py --list          # 走査で見つかった slug
"""
import sys

from originals import main

if __name__ == "__main__":
    sys.exit(main(default_target="local"))
