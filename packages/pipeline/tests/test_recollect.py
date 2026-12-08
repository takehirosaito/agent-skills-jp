"""集め直し（scripts/recollect）の、費用のかからない部分の判定"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts" / "recollect"))

import ingest_candidates as ing  # noqa: E402


class LicenseTest(unittest.TestCase):
    def test_repo_license_wins(self):
        self.assertEqual(ing.decide_license({"repo_license": "GPL-3.0", "frontmatter_license": "MIT"}), "GPL-3.0")

    def test_frontmatter_only_when_clearly_a_known_license(self):
        self.assertEqual(ing.decide_license({"repo_license": None, "frontmatter_license": "Apache 2.0"}), "Apache-2.0")
        self.assertEqual(ing.decide_license({"repo_license": "NOASSERTION", "frontmatter_license": "mit"}), "MIT")
        # 「LICENSE.txt を見よ」のような文は、寛容ライセンスとして扱わない
        self.assertEqual(ing.decide_license({"repo_license": None, "frontmatter_license": "Complete terms in LICENSE.txt"}), "unknown")
        self.assertEqual(ing.decide_license({"repo_license": "NOASSERTION", "frontmatter_license": None}), "NOASSERTION")


class ReplyTest(unittest.TestCase):
    def test_classify_reply(self):
        r = ing.parse_classify('{"category": "devops", "confidence": 0.9, "internal": true, "off_topic": false}')
        self.assertEqual((r["category"], r["internal"], r["off_topic"]), ("devops", True, False))
        self.assertIsNone(ing.parse_classify('{"category": "no-such", "confidence": 1}'))
        self.assertIsNone(ing.parse_classify("わかりません"))
        # true 以外（文字列など）は false として扱う
        self.assertFalse(ing.parse_classify('{"category": "misc", "internal": "maybe"}')["internal"])

    def test_description_must_be_japanese(self):
        self.assertEqual(ing.good_description(" PDF を結合します。 "), "PDF を結合します。")
        self.assertIsNone(ing.good_description("Merges PDF files."))
        self.assertIsNone(ing.good_description("合并PDF文件"))
        self.assertIsNone(ing.good_description("申し訳ありませんが、翻訳できません。"))
        self.assertIsNone(ing.good_description(""))
        # 簡体字が残っている訳は使わない（「盘」は日本語の文字コードに無い）
        self.assertIsNone(ing.good_description("盘後の振り返りに焦点を当てたスキルです。"))
        self.assertEqual(ing.good_description("取引終了後の振り返りに使うスキルです。"), "取引終了後の振り返りに使うスキルです。")
        # 原文が挙げている呼び出し語を、引用のまま残しているものは通す
        self.assertIsNotNone(ing.good_description("論文の骨子を作ります。「写大纲」と頼まれたときに使います。"))


class BodyTargetTest(unittest.TestCase):
    def doc(self, **kw):
        d = {"license": "MIT", "language_original": "en", "content_full": "x" * 500}
        d.update(kw)
        return d

    def test_body_is_translated_only_when_it_can_be_shown(self):
        self.assertTrue(ing.wants_body(self.doc()))
        self.assertFalse(ing.wants_body(self.doc(license="GPL-3.0")))
        self.assertFalse(ing.wants_body(self.doc(license="unknown")))
        self.assertFalse(ing.wants_body(self.doc(language_original="ja")))
        self.assertFalse(ing.wants_body(self.doc(content_full="short")))
        self.assertFalse(ing.wants_body(self.doc(is_duplicate=True)))


if __name__ == "__main__":
    unittest.main()
