"""translation_check.py のテスト。実行: python -m unittest discover -s packages/pipeline/tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import translation_check as tc  # noqa: E402

EN = "---\nname: x\ndescription: d\n---\n\n" + "\n\n".join(
    f"## Section {i}\n\nThis section explains step {i} of the workflow in enough detail to be useful. " * 3
    for i in range(1, 11)
)


def ja_full() -> str:
    return "\n\n".join(
        f"## セクション {i}\n\nこのセクションでは、ワークフローの手順 {i} を、使える程度にくわしく説明します。" * 3
        for i in range(1, 11)
    )


def doc(ja: str, en: str = EN, **extra) -> dict:
    return {"content_full": en, "content_full_ja": ja, "language_original": "en", **extra}


class CheckTest(unittest.TestCase):
    def test_good_translation_has_no_issue(self):
        self.assertEqual(tc.check(doc(ja_full())), [])

    def test_wrapper_fence_is_ignored(self):
        self.assertEqual(tc.check(doc("```markdown\n" + ja_full() + "\n```")), [])

    def test_short(self):
        self.assertIn("short", tc.check(doc(ja_full()[:300])))

    def test_truncated_headings(self):
        half = "\n\n".join(ja_full().split("\n\n")[:8])
        self.assertIn("truncated_headings", tc.check(doc(half)))

    def test_unclosed_code(self):
        en = EN + "\n\n```bash\nls\n```\n"
        ja = ja_full() + "\n\n```bash\nls"
        self.assertIn("unclosed_code", tc.check(doc(ja, en)))

    def test_untranslated(self):
        self.assertEqual(tc.check(doc(tc.strip_frontmatter(EN))), ["untranslated"])

    def test_source_mismatch(self):
        self.assertEqual(tc.check(doc(ja_full(), "../../other/SKILL.md")), ["source_mismatch"])

    def test_repeated(self):
        ja = ja_full() + "\n\n" + "\n\n".join(["同じ文が何度も何度も繰り返されている行です、これは壊れた訳です。"] * 8)
        self.assertIn("repeated", tc.check(doc(ja)))

    def test_japanese_originals_are_not_targets(self):
        self.assertFalse(tc.is_target({"content_full_ja": "あ", "language_original": "ja"}))
        self.assertFalse(tc.is_target({"content_full_ja": "あ", "language_original": "en", "is_original": True}))
        self.assertFalse(tc.is_target({"content_full_ja": "", "language_original": "en"}))


if __name__ == "__main__":
    unittest.main()
