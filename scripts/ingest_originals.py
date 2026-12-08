"""
ALSEL 独自スキルを本番 Meilisearch に取り込む。

中身は packages/pipeline/originals.py にある（09_alsel_originals.py と共通）。
このファイルは「投入先の既定が本番」というだけの入口。

使い方:
  python scripts/ingest_originals.py --dry-run          # 全件。変わる点だけ表示（投入しない）
  python scripts/ingest_originals.py                    # skills/ 配下の全件を本番に投入
  python scripts/ingest_originals.py <slug1> <slug2>    # 指定した slug だけ
  python scripts/ingest_originals.py --list             # 走査で見つかった slug

本番に入れる前に、必ず --dry-run で変わる点を確かめること。
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "packages" / "pipeline"))

from originals import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main(default_target="prod"))
