"""originals.py のテスト。実行: python -m unittest discover -s packages/pipeline/tests"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import originals as o  # noqa: E402


def write_skill(tmp: Path, slug: str, extra: str = "", desc: str = "テスト用のスキルです。使いどころを説明します。") -> Path:
    d = tmp / slug
    d.mkdir(parents=True)
    p = d / "SKILL.md"
    p.write_text(f"---\nname: {slug}\ndescription: {desc}\n{extra}---\n\n# 見出し\n\n本文\n", encoding="utf-8")
    return p


class BuildDocTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def build(self, slug="demo", extra="", **kw):
        kw.setdefault("today", "2026-12-08")
        return o.build_doc(slug, write_skill(self.tmp, slug, extra), **kw)

    def test_defaults_match_legacy_schema(self):
        d = self.build()
        self.assertEqual(d["category"], "ecommerce-marketing")
        self.assertTrue(d["description_ja"].endswith("\n\n" + o.CREDIT_LINES["field"]))
        self.assertEqual(d["last_updated"], "2026-12-08T00:00:00Z")
        self.assertNotIn("source_type", d)
        self.assertNotIn("source_url", d)
        self.assertEqual(d["content_full"], d["content_full_ja"])
        self.assertEqual(d["id"], o.doc_id("demo"))

    def test_date_priority(self):
        both = "updated_at: 2026-11-20\npublished_at: 2026-10-01\n"
        self.assertEqual(self.build("a", both)["last_updated"], "2026-11-20T00:00:00Z")
        self.assertEqual(self.build("b", "published_at: 2026-10-01\n")["last_updated"], "2026-10-01T00:00:00Z")
        # frontmatter に無ければ 固定日付 → 索引の今の値 → 実行日
        self.assertEqual(
            self.build("c", pinned={"c": "2026-05-13T00:00:00Z"}, existing={"c": "2026-06-05T00:00:00Z"})["last_updated"],
            "2026-05-13T00:00:00Z")
        self.assertEqual(self.build("d", existing={"d": "2026-06-05T00:00:00Z"})["last_updated"], "2026-06-05T00:00:00Z")
        # frontmatter の日付は固定日付より優先
        self.assertEqual(
            self.build("e", "updated_at: 2026-12-01\n", pinned={"e": "2026-05-13T00:00:00Z"})["last_updated"],
            "2026-12-01T00:00:00Z")

    def test_bad_date(self):
        for bad in ("2026/12/08", "2026-13-01", "2026-02-30", "先週"):
            with self.assertRaises(o.SkillError):
                self.build("x" + str(abs(hash(bad))), f"updated_at: {bad}\n")

    def test_category(self):
        self.assertEqual(self.build("a", "category: business\n")["category"], "business")
        self.assertEqual(self.build("b", 'category: "productivity"\n')["category"], "productivity")
        with self.assertRaises(o.SkillError):
            self.build("c", "category: ec\n")

    def test_source_type_credit(self):
        v = self.build("v", "source_type: video\nsource_url: https://example.com/watch?v=abc\n")
        self.assertTrue(v["description_ja"].endswith(o.CREDIT_LINES["video"]))
        self.assertEqual(v["source_type"], "video")
        self.assertEqual(v["source_url"], "https://example.com/watch?v=abc")
        e = self.build("e", "source_type: editorial\n")
        self.assertTrue(e["description_ja"].endswith(o.CREDIT_LINES["editorial"]))
        for kind in ("video", "editorial"):
            self.assertNotIn("19年", o.CREDIT_LINES[kind])
            self.assertNotIn("5,000社", o.CREDIT_LINES[kind])
        with self.assertRaises(o.SkillError):
            self.build("z", "source_type: blog\n")
        with self.assertRaises(o.SkillError):
            self.build("u", "source_url: example.com/page\n")

    def test_diff_reports_changes_only(self):
        d = self.build("same")
        self.assertEqual(o.diff_docs([d], {d["id"]: dict(d)}), [])
        changed = dict(d, category="business")
        self.assertEqual(len(o.diff_docs([d], {d["id"]: changed})), 1)
        self.assertTrue(o.diff_docs([d], {})[0].startswith("+ same"))


class RepoSkillsTest(unittest.TestCase):
    """リポジトリの skills/ 配下が全部取り込める形になっているか"""

    def test_all_skills_build(self):
        found = o.discover()
        self.assertNotIn("find-skills", found)
        pinned = o.load_pinned_dates()
        for slug, path in found.items():
            if path.is_relative_to(o.SKILLS_DIR):
                o.build_doc(slug, path, pinned=pinned, today="2026-12-08")

    def test_categories_match_site(self):
        ts = (o.REPO_ROOT / "apps/web/src/lib/meilisearch.ts").read_text(encoding="utf-8")
        block = ts.split("export const CATEGORY_LABELS", 1)[1].split("};", 1)[0]
        import re
        keys = re.findall(r'^\s+"?([a-z-]+)"?\s*:', block, re.M)
        self.assertEqual(sorted(keys), sorted(o.SITE_CATEGORIES))


if __name__ == "__main__":
    unittest.main()
