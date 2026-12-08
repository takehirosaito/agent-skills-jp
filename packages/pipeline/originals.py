"""
ALSEL 独自スキルの取り込み（共通モジュール）
============================================
09_alsel_originals.py と scripts/ingest_originals.py の両方がこのモジュールを呼ぶ。
ドキュメントの組み立て・投入・差分確認はここにしか書かない。

入力（自動で走査する。slug を手で並べる必要はない）:
  1. skills/<slug>/SKILL.md                         … git 管理の正本
  2. data/alsel_originals/_<slug>/<slug>/SKILL.md   … 1 に無い slug だけ拾う（サイト限定で git に置いていない分）
  find-skills は 10_register_find_skills.py が登録するので、ここでは扱わない。

SKILL.md の frontmatter で指定できる項目（どれも省略可）:
  category     サイトの13カテゴリのどれか。既定は ecommerce-marketing。それ以外はエラー。
  updated_at   最終更新日（YYYY-MM-DD）。
  published_at 公開日（YYYY-MM-DD）。updated_at が無いときに使う。
  source_type  field（既定）/ video / editorial。description の末尾に付けるクレジット文が変わる。
  source_url   参考元の URL。スキルページに「参考元」として出る。

last_updated の決め方（上から順に、最初に見つかったもの）:
  frontmatter の updated_at → frontmatter の published_at
  → originals_dates.json に固定した日付（2026-06 までに投入済みのスキル）
  → 投入先の索引に既に入っている値（入れ直しても日付が動かない）
  → 実行日

id は uuid5(NAMESPACE_URL, "https://agent-skills.jp/alsel/<slug>")。同じ slug は何度入れても同じ id で上書きされる。
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = PIPELINE_DIR.parent.parent
SKILLS_DIR = REPO_ROOT / "skills"
DATA_DIR = Path(os.environ.get("AGENT_SKILLS_DATA_DIR", REPO_ROOT / "data"))
LOCAL_ONLY_DIR = DATA_DIR / "alsel_originals"
OUTPUT_FILE = DATA_DIR / "alsel_originals.jsonl"
PINNED_DATES_FILE = PIPELINE_DIR / "originals_dates.json"
INDEX_NAME = "skills"

# サイト側の制御用に索引へ直接足している項目。取り込みはドキュメントを丸ごと置き換えるので、
# 既に入っている値をここに挙げた項目だけ引き継ぐ（独自スキルを入れ直しても消えない）。
PRESERVE_FIELDS = ("noindex", "translation_issue")

# 別の手順で登録するので、ここの走査からは外す slug
SKIP_SLUGS = frozenset({"find-skills"})  # 10_register_find_skills.py が登録する

# サイトの13カテゴリ（apps/web/src/lib/meilisearch.ts の CATEGORY_LABELS と同じ）
SITE_CATEGORIES = (
    "ai-development",
    "development",
    "data-analysis",
    "devops",
    "security",
    "ecommerce-marketing",
    "design-creative",
    "media-audio",
    "business",
    "productivity",
    "documentation",
    "education",
    "misc",
)
DEFAULT_CATEGORY = "ecommerce-marketing"

# source_type ごとのクレジット文。description の末尾に空行を挟んで付ける。
# video と editorial には、EC支援の実績に触れる文を付けない（実績から作ったスキルではないため）。
DEFAULT_SOURCE_TYPE = "field"
CREDIT_LINES = {
    "field": (
        "【ALSEL独自スキル】株式会社ALSEL が、19年・5,000社超の EC 支援で得た"
        "ノウハウをもとに開発したオリジナルスキルです。"
    ),
    "video": (
        "【ALSEL独自スキル】公開されている動画で紹介された手法をもとに、"
        "株式会社ALSEL が Agent Skill として再構成したスキルです。"
    ),
    "editorial": (
        "【ALSEL独自スキル】株式会社ALSEL の Agent Skills 編集部が作成したスキルです。"
    ),
}
# 後方互換（旧スクリプトが CREDIT_LINE を参照していた）
CREDIT_LINE = CREDIT_LINES["field"]

_DATE_RX = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$")
_URL_RX = re.compile(r"^https?://[^\s<>\"']+$")


class SkillError(ValueError):
    """SKILL.md の内容が取り込みの条件を満たさない"""


# ------------------------------------------------------------
# frontmatter
# ------------------------------------------------------------

def parse_skill_md(path: Path) -> tuple[dict, str]:
    """SKILL.md を (frontmatter, 全文) に分ける。

    YAML パーサーは使わない簡易版。既存スキルの description を1文字も変えないため、
    2026-06 までの取り込みで使っていた読み方をそのまま保っている。
    全文（frontmatter を含む）を content_full として返す。
    """
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.DOTALL)
    if not m:
        return {}, text
    fm: dict[str, str] = {}
    current: str | None = None
    buf: list[str] = []
    for line in m.group(1).split("\n"):
        if line.startswith("  ") and current:
            buf.append(line.strip())
            continue
        if current and buf:
            fm[current] = (fm.get(current, "") + " " + " ".join(buf)).strip()
            buf = []
        km = re.match(r"^([A-Za-z_][\w-]*)\s*:\s*(.*)$", line)
        if km:
            current = km.group(1)
            value = km.group(2).strip()
            fm[current] = "" if value in (">", "|") else value
    if current and buf:
        fm[current] = (fm.get(current, "") + " " + " ".join(buf)).strip()
    return fm, text


def _scalar(fm: dict, key: str) -> str:
    """設定用の項目（category など）の値。前後の引用符と行末コメントを落とす。"""
    v = (fm.get(key) or "").strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        return v[1:-1].strip()
    return re.sub(r"\s+#.*$", "", v).strip()


def to_iso_date(value: str, *, slug: str, key: str) -> str:
    """'2026-12-08' などを Meilisearch に入れる形 '2026-12-08T00:00:00Z' にする"""
    m = _DATE_RX.match(value.strip())
    if not m:
        raise SkillError(f"{slug}: {key} は YYYY-MM-DD で書いてください（今の値: {value!r}）")
    y, mo, d, hh, mm, ss, tz = m.groups()
    try:
        _dt.date(int(y), int(mo), int(d))
    except ValueError:
        raise SkillError(f"{slug}: {key} が実在しない日付です（今の値: {value!r}）") from None
    if hh is None:
        return f"{y}-{mo}-{d}T00:00:00Z"
    stamp = _dt.datetime.fromisoformat(
        f"{y}-{mo}-{d}T{hh}:{mm}:{ss or '00'}" + ("+00:00" if tz in (None, "Z") else tz)
    )
    return stamp.astimezone(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ------------------------------------------------------------
# 走査
# ------------------------------------------------------------

def discover() -> dict[str, Path]:
    """取り込み対象の {slug: SKILL.md のパス} を返す（slug の昇順）"""
    found: dict[str, Path] = {}
    if SKILLS_DIR.is_dir():
        for d in sorted(SKILLS_DIR.iterdir()):
            if d.is_dir() and (d / "SKILL.md").is_file() and d.name not in SKIP_SLUGS:
                found[d.name] = d / "SKILL.md"
    if LOCAL_ONLY_DIR.is_dir():
        for d in sorted(LOCAL_ONLY_DIR.iterdir()):
            slug = d.name[1:] if d.name.startswith("_") else ""
            p = d / slug / "SKILL.md"
            if slug and slug not in found and slug not in SKIP_SLUGS and p.is_file():
                found[slug] = p
    return dict(sorted(found.items()))


def load_pinned_dates() -> dict[str, str]:
    if not PINNED_DATES_FILE.exists():
        return {}
    return json.loads(PINNED_DATES_FILE.read_text(encoding="utf-8"))


def doc_id(slug: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"https://agent-skills.jp/alsel/{slug}"))


# ------------------------------------------------------------
# ドキュメントの組み立て
# ------------------------------------------------------------

def resolve_last_updated(
    slug: str, fm: dict, *, pinned: dict[str, str], existing: dict[str, str], today: str
) -> str:
    for key in ("updated_at", "published_at"):
        v = _scalar(fm, key)
        if v:
            return to_iso_date(v, slug=slug, key=key)
    return pinned.get(slug) or existing.get(slug) or f"{today}T00:00:00Z"


def build_doc(
    slug: str,
    path: Path,
    *,
    pinned: dict[str, str] | None = None,
    existing: dict[str, str] | None = None,
    today: str | None = None,
) -> dict:
    fm, content_full = parse_skill_md(path)
    name = fm.get("name") or slug
    desc_raw = fm.get("description", "")
    if not desc_raw:
        raise SkillError(f"{slug}: frontmatter の description が空です")

    category = _scalar(fm, "category") or DEFAULT_CATEGORY
    if category not in SITE_CATEGORIES:
        raise SkillError(
            f"{slug}: category {category!r} はサイトの13カテゴリにありません。"
            f"使えるのは: {', '.join(SITE_CATEGORIES)}"
        )

    source_type_raw = _scalar(fm, "source_type")
    source_type = source_type_raw or DEFAULT_SOURCE_TYPE
    if source_type not in CREDIT_LINES:
        raise SkillError(
            f"{slug}: source_type {source_type!r} は使えません。使えるのは: {', '.join(CREDIT_LINES)}"
        )

    source_url = _scalar(fm, "source_url")
    if source_url and not _URL_RX.match(source_url):
        raise SkillError(f"{slug}: source_url は http(s) の URL で書いてください（今の値: {source_url!r}）")

    doc = {
        "id": doc_id(slug),
        "slug": slug,
        "name": name,
        "description_original": desc_raw,
        "description_ja": desc_raw.rstrip() + "\n\n" + CREDIT_LINES[source_type],
        "content_full": content_full,
        "content_full_ja": content_full,  # 元から日本語
        "language_original": "ja",
        "vendor": "claude",
        "category": category,
        "category_confidence": 1.0,
        "author": "株式会社ALSEL",
        "repo_name": "alsel-jp/agent-skills",
        "repo_url": "https://agent-skills.jp",
        "repo_path": f"{slug}/SKILL.md",
        "raw_url": f"https://agent-skills.jp/skill/{slug}",
        "github_stars": 0,
        "license": "MIT",
        "quality_score": 100,
        "content_length": len(content_full),
        "last_updated": resolve_last_updated(
            slug, fm,
            pinned=pinned or {}, existing=existing or {},
            today=today or _dt.date.today().isoformat(),
        ),
        "source": "alsel_original",
        "is_featured": True,
        "is_original": True,
    }
    # frontmatter に書いたときだけ付ける。書いていない既存スキルのドキュメントは1項目も増えない。
    if source_type_raw:
        doc["source_type"] = source_type
    if source_url:
        doc["source_url"] = source_url
    return doc


def build_all(slugs: list[str] | None = None, *, existing: dict[str, str] | None = None) -> list[dict]:
    found = discover()
    if slugs:
        missing = [s for s in slugs if s not in found]
        if missing:
            raise SkillError(f"SKILL.md が見つかりません: {', '.join(missing)}")
        found = {s: found[s] for s in slugs}
    pinned = load_pinned_dates()
    errors: list[str] = []
    docs: list[dict] = []
    for slug, path in found.items():
        try:
            docs.append(build_doc(slug, path, pinned=pinned, existing=existing))
        except SkillError as e:
            errors.append(str(e))
    if errors:
        raise SkillError("取り込めないスキルがあります:\n  " + "\n  ".join(errors))
    return docs


# ------------------------------------------------------------
# Meilisearch（urllib のみ）
# ------------------------------------------------------------

def _load_env() -> None:
    env = REPO_ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


class Meili:
    """投入先。target は 'prod'（PROD_MEILI_*）か 'local'（MEILI_URL / MEILI_MASTER_KEY）"""

    def __init__(self, target: str):
        _load_env()
        if target == "prod":
            host, key = os.environ.get("PROD_MEILI_HOST"), os.environ.get("PROD_MEILI_MASTER_KEY")
            if not host or not key:
                raise RuntimeError("PROD_MEILI_HOST / PROD_MEILI_MASTER_KEY が設定されていません")
        else:
            host = os.environ.get("MEILI_URL", "http://localhost:7700")
            key = os.environ.get("MEILI_MASTER_KEY", "")
        self.target = target
        self._host = host.rstrip("/")
        self._key = key

    def req(self, method: str, path: str, body=None):
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(
            f"{self._host}{path}", data=data, method=method,
            headers={"Authorization": f"Bearer {self._key}", "Content-Type": "application/json"},
        )
        try:
            raw = urllib.request.urlopen(r, timeout=120).read()
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"Meilisearch HTTP {e.code}: {e.read().decode(errors='replace')[:400]}") from None
        except urllib.error.URLError as e:
            raise RuntimeError(f"Meilisearch（{self.target}）に接続できません: {e.reason}") from None
        return json.loads(raw) if raw else {}

    def wait(self, task_uid: int, timeout: int = 300) -> dict:
        for _ in range(timeout):
            t = self.req("GET", f"/tasks/{task_uid}")
            if t.get("status") in ("succeeded", "failed", "canceled"):
                return t
            time.sleep(1)
        return {"status": "timeout"}

    def originals(self) -> dict[str, dict]:
        """索引に入っている ALSEL 独自スキル（全項目）を {id: doc} で返す"""
        out: dict[str, dict] = {}
        offset = 0
        while True:
            res = self.req("POST", f"/indexes/{INDEX_NAME}/documents/fetch",
                           {"limit": 200, "offset": offset, "filter": "is_original = true"})
            docs = res.get("results", [])
            for d in docs:
                out[d["id"]] = d
            offset += len(docs)
            if not docs or offset >= res.get("total", 0):
                return out

    def ensure_settings(self) -> None:
        """独自スキル用の項目を filterable / displayed に足す（既にあれば何もしない）"""
        s = self.req("GET", f"/indexes/{INDEX_NAME}/settings")
        filterable = s.get("filterableAttributes") or []
        want_f = sorted(set(filterable) | {"is_original", "is_featured"})
        if want_f != sorted(filterable):
            t = self.req("PUT", f"/indexes/{INDEX_NAME}/settings/filterable-attributes", want_f)
            self.wait(t["taskUid"])
            print("filterable を更新: + is_original, is_featured")
        displayed = s.get("displayedAttributes") or ["*"]
        if displayed != ["*"]:
            add = [a for a in ("is_original", "is_featured", "source_type", "source_url") if a not in displayed]
            if add:
                t = self.req("PUT", f"/indexes/{INDEX_NAME}/settings/displayed-attributes", displayed + add)
                self.wait(t["taskUid"])
                print(f"displayed を更新: + {', '.join(add)}")


# ------------------------------------------------------------
# 差分
# ------------------------------------------------------------

def diff_docs(new_docs: list[dict], current: dict[str, dict]) -> list[str]:
    """投入したら変わる点を、人が読める行のリストで返す（空なら変化なし）"""
    lines: list[str] = []
    for d in new_docs:
        cur = current.get(d["id"])
        if cur is None:
            lines.append(f"+ {d['slug']}: 新規（category={d['category']}, last_updated={d['last_updated'][:10]}）")
            continue
        for k in sorted(set(d) | set(cur)):
            a, b = cur.get(k), d.get(k)
            if a != b:
                sa = json.dumps(a, ensure_ascii=False) if k in cur else "（無し）"
                sb = json.dumps(b, ensure_ascii=False) if k in d else "（削除）"
                if len(sa) > 80 or len(sb) > 80:
                    sa, sb = f"{sa[:60]}…({len(sa)}字)", f"{sb[:60]}…({len(sb)}字)"
                lines.append(f"~ {d['slug']}: {k}: {sa} → {sb}")
    return lines


# ------------------------------------------------------------
# 入口
# ------------------------------------------------------------

def main(argv: list[str] | None = None, *, default_target: str = "local") -> int:
    ap = argparse.ArgumentParser(description="ALSEL 独自スキルを Meilisearch に取り込む")
    ap.add_argument("slugs", nargs="*", help="取り込む slug（省略すると skills/ 配下の全部）")
    ap.add_argument("--target", choices=["local", "prod"], default=default_target,
                    help=f"投入先（既定: {default_target}）")
    ap.add_argument("--dry-run", action="store_true", help="投入せず、変わる点だけ表示する")
    ap.add_argument("--list", action="store_true", help="走査で見つかった slug を表示して終わる")
    ap.add_argument("--all-batch", action="store_true", help=argparse.SUPPRESS)  # 旧オプション。全件と同じ
    args = ap.parse_args(argv)

    if args.list:
        for slug, path in discover().items():
            print(f"{slug}\t{path.relative_to(REPO_ROOT)}")
        return 0

    try:
        meili = Meili(args.target)
        current = meili.originals()
        existing_dates = {d["slug"]: d["last_updated"] for d in current.values() if d.get("last_updated")}
        docs = build_all(args.slugs or None, existing=existing_dates)
    except (SkillError, RuntimeError) as e:
        print(f"エラー: {e}", file=sys.stderr)
        return 1

    for d in docs:
        cur = current.get(d["id"], {})
        for k in PRESERVE_FIELDS:
            if k in cur and k not in d:
                d[k] = cur[k]

    changes = diff_docs(docs, current)
    print(f"対象: {len(docs)} 件 / 投入先: {args.target} / 変わる点: {len(changes)} 行")
    for line in changes:
        print("  " + line)

    if args.dry_run:
        print("dry-run のため投入していません")
        return 0

    if not args.slugs:
        # 07_index.py が読む再投入用ファイル（全件のときだけ書き直す）
        OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
        with OUTPUT_FILE.open("w", encoding="utf-8") as f:
            for d in docs:
                f.write(json.dumps(d, ensure_ascii=False) + "\n")
        print(f"書き出し: {len(docs)} 件 -> {OUTPUT_FILE.relative_to(REPO_ROOT)}")

    try:
        meili.ensure_settings()
        res = meili.req("POST", f"/indexes/{INDEX_NAME}/documents", docs)
        task = meili.wait(res["taskUid"])
    except RuntimeError as e:
        print(f"エラー: {e}", file=sys.stderr)
        return 2
    print(f"投入 task {res['taskUid']}: {task.get('status')}")
    if task.get("status") != "succeeded":
        print(json.dumps(task.get("error"), ensure_ascii=False), file=sys.stderr)
        return 2

    after = meili.originals()
    missing = [d["slug"] for d in docs if d["id"] not in after]
    print(f"検証: {len(docs) - len(missing)}/{len(docs)} 件が is_original=true で取得できます")
    for s in missing:
        print(f"  ✗ 取得できません: {s}")
    return 3 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
