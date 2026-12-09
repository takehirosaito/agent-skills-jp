"""日本語訳が壊れているスキルに、本番 Meilisearch で印を付ける。

- 判定は packages/pipeline/translation_check.py（機械的。AI なし）。
- 壊れているものに noindex: true と translation_issue: [理由...] を足す。ページは消さない。
- 前回は壊れていたが今回は問題ないものは、印を外す（何度実行してもよい）。
- 既定は dry-run（件数を出すだけ）。--apply で、バックアップを取ってから書き込む。

使い方:
  python scripts/site_fix/mark_broken_translations.py            # 件数と内訳だけ
  python scripts/site_fix/mark_broken_translations.py --apply    # バックアップ → 設定 → 書き込み
"""
from __future__ import annotations

import collections
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import translation_check as tc  # noqa: E402

FIELDS = [
    "id", "slug", "license", "language_original", "is_original",
    "content_full", "content_full_ja", "noindex", "translation_issue",
    *tc.HIDDEN,
]


def ensure_settings() -> None:
    s = pm.req("GET", f"/indexes/{pm.INDEX}/settings")
    filterable = s.get("filterableAttributes") or []
    if "noindex" not in filterable:
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/settings/filterable-attributes", sorted(set(filterable) | {"noindex"}))
        print("filterable に noindex を追加:", pm.wait_task(t["taskUid"]).get("status"))
    displayed = s.get("displayedAttributes") or ["*"]
    if displayed != ["*"]:
        add = [a for a in ("noindex", "translation_issue") if a not in displayed]
        if add:
            t = pm.req("PUT", f"/indexes/{pm.INDEX}/settings/displayed-attributes", displayed + add)
            print(f"displayed に {', '.join(add)} を追加:", pm.wait_task(t["taskUid"]).get("status"))


def main(argv: list[str]) -> int:
    apply = "--apply" in argv
    visible = targets = 0
    by_reason: collections.Counter[str] = collections.Counter()
    to_mark: list[dict] = []
    to_clear: list[dict] = []
    before: list[dict] = []
    for doc in pm.iter_documents(fields=FIELDS, page=200):
        hidden = any(doc.get(k) for k in tc.HIDDEN)
        if not hidden:
            visible += 1
        reasons = tc.check(doc) if tc.is_target(doc) else []
        if not reasons and tc.missing_translation(doc):
            reasons = ["untranslated"]  # 訳がまだ無い。訳し直しの対象にする
        if tc.is_target(doc):
            targets += 1
        had = bool(doc.get("noindex")) or bool(doc.get("translation_issue"))
        if reasons:
            for r in reasons:
                by_reason[r] += 1
            if doc.get("noindex") is not True or doc.get("translation_issue") != reasons:
                to_mark.append({"id": doc["id"], "noindex": True, "translation_issue": reasons})
            before.append({"id": doc["id"], "slug": doc["slug"], "license": doc.get("license"),
                           "noindex": doc.get("noindex"), "translation_issue": doc.get("translation_issue"),
                           "new_reasons": reasons})
        elif had and tc.is_target(doc):
            # 印を外すのは、訳があって点検に通ったものだけ。
            # 訳がまだ無いもの（取り込み時に「未翻訳」の印を付けたもの）や、非表示のものは触らない。
            to_clear.append({"id": doc["id"], "noindex": False, "translation_issue": []})
            before.append({"id": doc["id"], "slug": doc["slug"], "license": doc.get("license"),
                           "noindex": doc.get("noindex"), "translation_issue": doc.get("translation_issue"),
                           "new_reasons": []})

    flagged = sum(1 for b in before if b["new_reasons"])
    print(f"サイトに出ているスキル: {visible} / 点検の対象（原文が日本語でなく、訳があるもの）: {targets}")
    print(f"壊れている: {flagged}")
    for r, n in by_reason.most_common():
        print(f"  {r}: {n}")
    print(f"今回 印を付ける: {len(to_mark)} / 印を外す: {len(to_clear)}")
    if not apply:
        print("dry-run（書き込みなし）。書き込むには --apply")
        return 0

    ts = time.strftime("%Y%m%d-%H%M%S")
    d = pm.ROOT / "data" / "backups" / f"{ts}-translation-flags"
    d.mkdir(parents=True)
    (d / "settings_before.json").write_text(
        json.dumps(pm.req("GET", f"/indexes/{pm.INDEX}/settings"), ensure_ascii=False, indent=1), encoding="utf-8")
    (d / "flags_before.json").write_text(json.dumps(before, ensure_ascii=False, indent=1), encoding="utf-8")
    (d / "slugs.txt").write_text("\n".join(sorted(b["slug"] for b in before if b["new_reasons"])) + "\n", encoding="utf-8")
    print(f"バックアップ: {d.relative_to(pm.ROOT)}")

    ensure_settings()
    changes = to_mark + to_clear
    for i in range(0, len(changes), 500):
        # PUT = 部分更新（ほかの項目はそのまま）
        t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", changes[i:i + 500])
        print(f"  書き込み {i + len(changes[i:i + 500])}/{len(changes)}:", pm.wait_task(t["taskUid"]).get("status"))

    n = sum(1 for _ in pm.iter_documents(fields=["id"], flt="noindex = true"))
    print(f"本番で noindex = true のスキル: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
