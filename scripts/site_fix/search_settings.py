"""検索の設定（日本語の扱い）を本番の Meilisearch に入れる・戻す。

    python scripts/site_fix/search_settings.py show             # いまの設定との差を見るだけ
    python scripts/site_fix/search_settings.py apply            # いまの設定を保存してから入れる
    python scripts/site_fix/search_settings.py rollback <保存したファイル>

入れる内容（SEARCH_SETTINGS）:
- title_ja・description_ja を日本語として区切る（localizedAttributes）。
  指定がないと、漢字だけの短い説明文が中国語として区切られ、日本語の語で当たらなくなる。
- 日本語の入る欄では「1 文字違いも当てる」をやめる（typoTolerance.disableOnAttributes）。
  語の長さがバイト数で数えられるため、漢字 2 文字の語でも 1 文字違いが許され、
  「経理」で「経済」、「日報」で「日本」、「集客」で「集約」に当たっていた。
  英語のスキル名（name）では、打ち間違いを今までどおり拾う。
- 検索の対象に title_ja（題の一言説明）を足し、vendor を外す
  （vendor は画面に出すのをやめた区分で、「claude」と打つと区分だけで数千件に当たる）。

apply は設定だけを変える（文書は消さない・書き換えない）。Meilisearch は裏で索引を作り直し、
終わるまでは今の索引で答える。保存先は data/backups/（gitignore 済み）。
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import prod_meili as pm  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]

JAPANESE_ATTRIBUTES = ["title_ja", "description_ja"]

SEARCH_SETTINGS = {
    "searchableAttributes": [
        "name",
        "title_ja",
        "description_ja",
        "description_original",
        "category",
        "author",
    ],
    "localizedAttributes": [
        {"attributePatterns": JAPANESE_ATTRIBUTES, "locales": ["jpn"]},
    ],
    "typoTolerance": {
        "enabled": True,
        "minWordSizeForTypos": {"oneTypo": 4, "twoTypos": 8},
        "disableOnAttributes": [*JAPANESE_ATTRIBUTES, "description_original"],
    },
}


def current() -> dict:
    return pm.req("GET", f"/indexes/{pm.INDEX}/settings")


def diff(now: dict) -> list[str]:
    out = []
    for key, want in SEARCH_SETTINGS.items():
        have = now.get(key)
        if isinstance(want, dict) and isinstance(have, dict):
            have = {k: have.get(k) for k in want}
        if have != want:
            out.append(f"{key}:\n  いま: {json.dumps(have, ensure_ascii=False)}\n  変更: {json.dumps(want, ensure_ascii=False)}")
    return out


def patch(settings: dict) -> None:
    task = pm.req("PATCH", f"/indexes/{pm.INDEX}/settings", settings)
    done = pm.wait_task(task["taskUid"])
    status = done.get("status") if isinstance(done, dict) else done
    print("結果:", status)
    if status not in (None, "succeeded"):
        raise SystemExit(f"設定の反映に失敗: {done}")


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "show"
    if mode == "show":
        changes = diff(current())
        print("\n".join(changes) if changes else "差なし（すでに入っている）")
    elif mode == "apply":
        now = current()
        changes = diff(now)
        if not changes:
            print("差なし（すでに入っている）")
            return
        folder = ROOT / "data" / "backups" / f"{time.strftime('%Y%m%d-%H%M%S')}-search-settings"
        folder.mkdir(parents=True, exist_ok=True)
        saved = folder / "settings.json"
        saved.write_text(json.dumps(now, ensure_ascii=False, indent=1), encoding="utf-8")
        print("いまの設定を保存:", saved.relative_to(ROOT))
        print("\n".join(changes))
        patch(SEARCH_SETTINGS)
    elif mode == "rollback":
        before = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
        patch({key: before.get(key) for key in SEARCH_SETTINGS})
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
