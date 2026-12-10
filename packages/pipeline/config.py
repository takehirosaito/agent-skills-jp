"""
パイプライン共通設定
====================
データ保存先・クローン先を環境変数で切り替え可能にする。
デフォルトはリポジトリ直下の data/ , .clones/ 。
"""

import os
import re
from pathlib import Path

# リポジトリのルート (packages/pipeline/config.py の2つ上)
_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent

DATA_DIR = Path(os.environ.get("AGENT_SKILLS_DATA_DIR", _PROJECT_ROOT / "data"))
CLONE_DIR = Path(os.environ.get("AGENT_SKILLS_CLONE_DIR", _PROJECT_ROOT / ".clones"))

DATA_DIR.mkdir(parents=True, exist_ok=True)
CLONE_DIR.mkdir(parents=True, exist_ok=True)


# ============================================================
# 除外リポジトリ
# ============================================================
# packages/pipeline/excluded_repos.txt に書いたリポジトリは、
# 収集(01)・正規化(02)・投入(07)・索引公開(11) のどの段でも取り除く。
EXCLUDED_REPOS_FILE = Path(__file__).resolve().parent / "excluded_repos.txt"


def normalize_repo(value: str | None) -> str:
    """'https://github.com/Owner/Repo.git/' も 'Owner/Repo' も 'owner/repo' に揃える"""
    v = (value or "").strip().lower()
    for prefix in ("https://github.com/", "http://github.com/", "github.com/"):
        if v.startswith(prefix):
            v = v[len(prefix):]
            break
    v = v.strip("/")
    if v.endswith(".git"):
        v = v[:-4]
    return "/".join(v.split("/")[:2])


def load_excluded_repos() -> frozenset[str]:
    if not EXCLUDED_REPOS_FILE.exists():
        return frozenset()
    repos = set()
    for line in EXCLUDED_REPOS_FILE.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if line:
            repos.add(normalize_repo(line))
    return frozenset(repos)


EXCLUDED_REPOS = load_excluded_repos()


def is_excluded_repo(*values: str | None) -> bool:
    """repo_name / repo_url のどれかが除外リストに当たれば True"""
    return any(v and normalize_repo(v) in EXCLUDED_REPOS for v in values)


# ============================================================
# 除外スキル（個別）
# ============================================================
# packages/pipeline/excluded_skills.txt に書いた「リポジトリ＋パス」のスキルは、
# 正規化(02)・投入(07) で取り除く。
EXCLUDED_SKILLS_FILE = Path(__file__).resolve().parent / "excluded_skills.txt"


def load_excluded_skills() -> frozenset[tuple[str, str]]:
    if not EXCLUDED_SKILLS_FILE.exists():
        return frozenset()
    skills = set()
    for line in EXCLUDED_SKILLS_FILE.read_text(encoding="utf-8").splitlines():
        parts = line.split("#", 1)[0].split(None, 1)
        if len(parts) == 2:
            skills.add((normalize_repo(parts[0]), parts[1].strip().strip("/")))
    return frozenset(skills)


EXCLUDED_SKILLS = load_excluded_skills()


def is_excluded_skill(repo: str | None, path: str | None) -> bool:
    """repo（repo_name か repo_url）とリポジトリ内のパスの組が除外リストに当たれば True"""
    return bool(repo and path) and (normalize_repo(repo), path.strip().strip("/")) in EXCLUDED_SKILLS


# ============================================================
# 自動では載せない種類（人が見て決める）
# ============================================================
# 動画・音楽などのダウンローダー系は、サイトの掲載方針に合わないので載せない（2026-12 の決定）。
# 定期更新では、名前かパスがこの形に当たるものを取り込まず、一覧にして報告する。
# 論文のダウンロードなど、種類の違うものは当たらないようにしてある。
_MEDIA = r"(?:video|music|audio|movie|media|youtube|yt|bilibili|tiktok|douyin|instagram|twitter|spotify|soundcloud|m3u8)"
_HELD_KIND = re.compile(rf"{_MEDIA}[\w-]*download|download[\w-]*{_MEDIA}|yt-?dlp|youtube-dl", re.IGNORECASE)


def is_held_kind(name: str | None, repo_path: str | None = None, repo: str | None = None) -> bool:
    """名前・パス・リポジトリ名のどれかが「自動では載せない種類」に当たれば True"""
    return any(v and _HELD_KIND.search(v) for v in (name, repo_path, repo))
