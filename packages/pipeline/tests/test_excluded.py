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


class HeldKindTest(unittest.TestCase):
    """動画・音楽のダウンローダーは、定期更新で自動では取り込まない"""

    def test_media_downloaders_are_held(self):
        for name in ("video-downloader", "music-downloader", "video-transcript-downloader", "bilibili-downloader",
                     "youtube-downloader", "video-download", "yt-dlp-downloader", "yt-search-download"):
            self.assertTrue(config.is_held_kind(name), name)
        self.assertTrue(config.is_held_kind("downloader", "skills/media/video-downloader/SKILL.md"))
        self.assertTrue(config.is_held_kind("skill", "SKILL.md", "someone/yt-dlp-downloader-skill"))

    def test_other_kinds_are_not_held(self):
        for name in ("nature-downloader", "cnki-download", "dataset-download", "model-downloader", "youtube-transcript",
                     "video-editor", "pdf", "watch"):
            self.assertFalse(config.is_held_kind(name, f"skills/{name}/SKILL.md", "someone/skills"), name)
        self.assertFalse(config.is_held_kind(None, None, None))


if __name__ == "__main__":
    unittest.main()
