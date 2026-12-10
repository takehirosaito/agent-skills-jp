"""「想定ツール」（vendor）の判定"""
import importlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

parse = importlib.import_module("02_parse")
collect = importlib.import_module("01_collect_skills")

CASES = [
    # 置き場所で分かるもの
    (".claude/skills/pdf/SKILL.md", "someone/tools", "claude"),
    (".gemini/skills/review/SKILL.md", "someone/tools", "gemini"),
    (".config/opencode/skills/x/SKILL.md", "someone/tools", "opencode"),
    # 持ち主・リポジトリ名で分かるもの
    ("skills/pdf/SKILL.md", "anthropics/skills", "claude"),
    ("skills/x/SKILL.md", "someone/awesome-claude-skills", "claude"),
    ("skills/x/SKILL.md", "openai/skills", "openai"),
    ("skills/x/SKILL.md", "google/skills", "gemini"),
    # .agents/skills/ は複数のツールが共通で読む置き場所。1 つのツール向けとは決めない
    (".agents/skills/react/SKILL.md", "someone/app", "generic"),
    (".agents/skills/x/SKILL.md", "openai/codex", "openai"),
    # 手がかりが無いもの
    ("skills/core-web-vitals/SKILL.md", "someone/web-quality-skills", "generic"),
    ("plugins/a/skills/b/SKILL.md", "someone/agents", "generic"),
]


class DetectVendorTest(unittest.TestCase):
    def test_cases(self):
        for path, repo, want in CASES:
            self.assertEqual(parse.detect_vendor(path, repo), want, (path, repo))

    def test_collect_and_parse_agree(self):
        for path, repo, _ in CASES:
            self.assertEqual(collect.detect_vendor(path, repo), parse.detect_vendor(path, repo), (path, repo))


if __name__ == "__main__":
    unittest.main()
