"""除外リポジトリ・除外スキルの判定"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import config  # noqa: E402


class ExcludedSkillTest(unittest.TestCase):
    def test_listed_skill_is_excluded_by_name_or_url(self):
        repo, path = next(iter(config.EXCLUDED_SKILLS))
        self.assertTrue(config.is_excluded_skill(repo, path))
        self.assertTrue(config.is_excluded_skill(f"https://github.com/{repo.upper()}.git", f"/{path}"))

    def test_other_skill_in_same_repo_is_kept(self):
        repo, _ = next(iter(config.EXCLUDED_SKILLS))
        self.assertFalse(config.is_excluded_skill(repo, "some/other/SKILL.md"))
        self.assertFalse(config.is_excluded_skill(repo, None))
        self.assertFalse(config.is_excluded_repo(repo))


if __name__ == "__main__":
    unittest.main()
