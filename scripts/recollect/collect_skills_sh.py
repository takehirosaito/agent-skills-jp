"""skills.sh の一覧（sitemap）から、本番にまだ無いスキルを集める。費用のかかる API は使わない。

やること:
  1. skills.sh の sitemap（スキルの URL = /owner/repo/skill-slug）を読む
  2. 本番 Meilisearch にあるスキルの控え（リポジトリ・パス・本文のハッシュ）を取る
  3. GitHub でリポジトリを引き直す（改名されたリポジトリは同じものとして扱う。スター数・ライセンス・更新日も取る）
  4. 本番に無い分だけ、リポジトリのファイル一覧から SKILL.md を探す
     ※ シンボリックリンク（mode 120000）は本文ではないので使わない
  5. 本文を取り、frontmatter を読み、本番や候補どうしで本文が同じものを落とす
  6. 候補を data/recollect/<日付>/candidates.jsonl に書き、件数と文字数を出す

使い方（リポジトリのルートで）:
  .venv/bin/python scripts/recollect/collect_skills_sh.py            # その日のフォルダに作る
  .venv/bin/python scripts/recollect/collect_skills_sh.py --dir data/recollect/20261209
  .venv/bin/python scripts/recollect/collect_skills_sh.py --min-stars 100   # スター 100 未満のリポジトリは中を探さない（定期更新用）

途中で止めても、同じフォルダでやり直せば続きから進む。
GitHub の認証は GITHUB_TOKEN（無効なら gh コマンドのログイン）を使う。
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "site_fix"))
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
from config import is_excluded_repo, is_excluded_skill  # noqa: E402

SITEMAPS = ["https://www.skills.sh/sitemap-skills-1.xml", "https://www.skills.sh/sitemap-skills-2.xml"]
UA = "agent-skills-collector"
FRONTMATTER = re.compile(r"^﻿?---\r?\n(.*?)\r?\n---", re.DOTALL)
SKIP_DIRS = {"node_modules", "vendor", "dist", "build", ".git"}
HIDDEN_FLAGS = ("is_template", "is_internal", "is_off_topic", "is_duplicate", "is_chinese_leak")


def content_hash(text: str) -> str:
    """03_dedup.py と同じ（空白をそろえて小文字にした本文の SHA256）"""
    return hashlib.sha256(" ".join((text or "").split()).lower().encode()).hexdigest()


def slug_key(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")


def log(*a):
    print(*a, flush=True)


# ---------- GitHub ----------
_TOKEN = None
_TOKEN_LOCK = threading.Lock()


def github_token() -> str:
    global _TOKEN
    if _TOKEN is not None:
        return _TOKEN
    with _TOKEN_LOCK:  # 同時に何本も確かめに行かないようにする
        if _TOKEN is None:
            tok = os.environ.get("GITHUB_TOKEN", "")
            if tok and _gh_status(tok) == 200:
                _TOKEN = tok
            else:
                if tok:
                    log("GITHUB_TOKEN は無効（期限切れ？）。gh コマンドのログインを使う")
                # 環境変数に無効なトークンが残っていると gh もそれを返すので、外して聞く
                env = {k: v for k, v in os.environ.items() if k not in ("GITHUB_TOKEN", "GH_TOKEN")}
                _TOKEN = subprocess.run(["gh", "auth", "token"], capture_output=True, text=True, check=True, env=env).stdout.strip()
                if _gh_status(_TOKEN) != 200:
                    raise SystemExit("GitHub の認証が通らない。GITHUB_TOKEN を入れ直すか、gh auth login をやり直す")
    return _TOKEN


def _gh_status(tok: str) -> int:
    req = urllib.request.Request("https://api.github.com/rate_limit", headers={"Authorization": f"Bearer {tok}", "User-Agent": UA})
    try:
        return urllib.request.urlopen(req, timeout=30).status
    except urllib.error.HTTPError as e:
        return e.code


def gh(url: str, body: dict | None = None):
    """GitHub API。回数の上限に当たったら待ってやり直す。(status, json) を返す"""
    for attempt in range(6):
        req = urllib.request.Request(
            url, data=json.dumps(body).encode() if body is not None else None,
            headers={"Authorization": f"Bearer {github_token()}", "User-Agent": UA,
                     "Accept": "application/vnd.github+json", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                reset = int(e.headers.get("X-RateLimit-Reset") or 0)
                retry = int(e.headers.get("Retry-After") or 0)
                wait = retry or (max(reset - int(time.time()), 0) + 2 if e.headers.get("X-RateLimit-Remaining") == "0" else 30 * (attempt + 1))
                log(f"  GitHub の回数上限。{wait} 秒待つ")
                time.sleep(min(wait, 3700))
                continue
            if e.code in (500, 502, 503, 504):
                time.sleep(5 * (attempt + 1))
                continue
            return e.code, None
        except Exception:
            time.sleep(5 * (attempt + 1))
    return 0, None


def fetch_text(url: str) -> tuple[int, str]:
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.status, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503):
                time.sleep(3 * (attempt + 1))
                continue
            return e.code, ""
        except Exception:
            time.sleep(3 * (attempt + 1))
    return 0, ""


def load_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(l) for l in path.open(encoding="utf-8") if l.strip()]


# ---------- 1. sitemap ----------
def read_sitemap(work: Path) -> list[tuple[str, str]]:
    cache = work / "sitemap_items.json"
    if cache.exists():
        return [tuple(x) for x in json.loads(cache.read_text())]
    items = []
    for url in SITEMAPS:
        st, text = fetch_text(url)
        if st != 200:
            raise SystemExit(f"sitemap を取れない: {url} ({st})")
        for loc in re.findall(r"<loc>https://(?:www\.)?skills\.sh/([^<]+)</loc>", text):
            p = urllib.parse.unquote(loc).strip("/").split("/")
            if len(p) == 3:
                items.append((f"{p[0]}/{p[1]}", p[2]))
    cache.write_text(json.dumps(items))
    return items


# ---------- 2. 本番の控え ----------
def prod_snapshot(work: Path) -> list[dict]:
    cache = work / "prod_snapshot.jsonl"
    if cache.exists():
        return load_jsonl(cache)
    rows = []
    fields = ["id", "slug", "name", "repo_name", "repo_url", "repo_path", "content_full", *HIDDEN_FLAGS]
    for d in pm.iter_documents(fields, page=500):
        rows.append({
            "id": d["id"], "slug": d.get("slug"), "name": d.get("name"),
            "repo_name": d.get("repo_name") or "", "repo_path": d.get("repo_path") or "",
            "hash": content_hash(d.get("content_full") or "") if d.get("content_full") else None,
            "hidden": any(d.get(k) for k in HIDDEN_FLAGS),
        })
    with cache.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return rows


# ---------- 3. リポジトリの引き直し ----------
def resolve_repos(work: Path, names: set[str]) -> dict[str, dict]:
    """owner/repo（小文字）→ {id, full_name, stars, license, pushed_at, branch, archived, fork}。無いものは {"missing": True}"""
    cache = work / "repos.jsonl"
    known = {r["key"]: r for r in load_jsonl(cache)}
    todo = sorted(n for n in names if n not in known and re.fullmatch(r"[\w.-]+/[\w.-]+", n))
    log(f"リポジトリの引き直し: 済み {len(known)} / 残り {len(todo)}")
    with cache.open("a", encoding="utf-8") as f:
        for i in range(0, len(todo), 50):
            part = todo[i:i + 50]
            q = "query {" + " ".join(
                f'r{j}: repository(owner: {json.dumps(n.split("/")[0])}, name: {json.dumps(n.split("/")[1])}) '
                "{ databaseId nameWithOwner stargazerCount pushedAt isArchived isFork "
                "licenseInfo { spdxId } defaultBranchRef { name } }"
                for j, n in enumerate(part)) + "}"
            st, res = gh("https://api.github.com/graphql", {"query": q})
            data = (res or {}).get("data") or {}
            if st != 200 or not data:
                log(f"  GraphQL 失敗 ({st})。この 50 件は飛ばす")
                continue
            for j, n in enumerate(part):
                r = data.get(f"r{j}")
                row = {"key": n, "missing": True} if not r else {
                    "key": n, "id": r["databaseId"], "full_name": r["nameWithOwner"], "stars": r["stargazerCount"],
                    "pushed_at": r["pushedAt"], "archived": r["isArchived"], "fork": r["isFork"],
                    "license": (r.get("licenseInfo") or {}).get("spdxId"),
                    "branch": (r.get("defaultBranchRef") or {}).get("name"),
                }
                known[n] = row
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            f.flush()
            if (i // 50) % 10 == 0:
                log(f"  {min(i + 50, len(todo))}/{len(todo)}")
    return known


# ---------- 4. ファイル一覧 ----------
def fetch_trees(work: Path, repos: list[dict]) -> dict[int, dict]:
    """repo id → {"skills": [SKILL.md のパス…], "symlinks": 件数, "truncated": bool}"""
    cache = work / "trees.jsonl"
    known = {r["id"]: r for r in load_jsonl(cache)}
    todo = [r for r in repos if r["id"] not in known and r.get("branch")]
    log(f"ファイル一覧: 済み {len(known)} / 残り {len(todo)}")

    def one(r):
        url = f"https://api.github.com/repos/{r['full_name']}/git/trees/{urllib.parse.quote(r['branch'], safe='')}?recursive=1"
        st, res = gh(url)
        if st != 200 or not res:
            return {"id": r["id"], "error": st, "skills": [], "symlinks": 0}
        skills, links = [], 0
        for e in res.get("tree", []):
            p = e.get("path", "")
            if p.rsplit("/", 1)[-1].lower() != "skill.md":
                continue
            if any(part in SKIP_DIRS for part in p.split("/")):
                continue
            if e.get("mode") == "120000":  # シンボリックリンク。中身は「別ファイルへのパス」1 行なので本文として使わない
                links += 1
                continue
            if e.get("type") == "blob":
                skills.append(p)
        return {"id": r["id"], "skills": skills, "symlinks": links, "truncated": bool(res.get("truncated"))}

    with cache.open("a", encoding="utf-8") as f, ThreadPoolExecutor(6) as ex:
        for n, row in enumerate(ex.map(one, todo), 1):
            known[row["id"]] = row
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
            if n % 200 == 0:
                f.flush()
                log(f"  {n}/{len(todo)}")
    return known


# ---------- 5. 本文 ----------
def fetch_contents(work: Path, targets: list[tuple[dict, str]]) -> dict[str, str]:
    """(repo, path) → 本文。ファイルに 1 件ずつ控える"""
    store = work / "raw"
    store.mkdir(exist_ok=True)

    def key(r, p):
        return hashlib.sha1(f"{r['id']}:{p}".encode()).hexdigest()

    def one(t):
        r, p = t
        fp = store / (key(r, p) + ".md")
        if fp.exists():
            return key(r, p), fp.read_text(encoding="utf-8")
        url = f"https://raw.githubusercontent.com/{r['full_name']}/{urllib.parse.quote(r['branch'], safe='')}/{urllib.parse.quote(p)}"
        st, text = fetch_text(url)
        if st != 200:
            return key(r, p), ""
        fp.write_text(text, encoding="utf-8")
        return key(r, p), text

    out = {}
    with ThreadPoolExecutor(16) as ex:
        for n, (k, text) in enumerate(ex.map(one, targets), 1):
            out[k] = text
            if n % 2000 == 0:
                log(f"  本文 {n}/{len(targets)}")
    return {(r["id"], p): out[key(r, p)] for r, p in targets}


def parse_frontmatter(content: str) -> dict | None:
    m = FRONTMATTER.match(content)
    if not m:
        return None
    try:
        data = yaml.safe_load(m.group(1))
    except yaml.YAMLError:
        return None
    return data if isinstance(data, dict) else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=str(ROOT / "data" / "recollect" / time.strftime("%Y%m%d")))
    ap.add_argument("--min-stars", type=int, default=0, help="スター数がこれより少ないリポジトリは、中を探さない")
    ap.add_argument("--max-scan", type=int, default=0,
                    help="フォルダ名で見つからないスキルを frontmatter の name で探すとき、残りのファイルがこの数を超えるリポジトリは省く（0 = 省かない）")
    args = ap.parse_args()
    work = Path(args.dir)
    work.mkdir(parents=True, exist_ok=True)
    report = {}

    items = read_sitemap(work)
    report["sitemap のスキル"] = len(items)
    prod = prod_snapshot(work)
    report["本番の件数"] = len(prod)

    cand_repos = {r.lower() for r, _ in items}
    prod_repos = {p["repo_name"].lower() for p in prod if p["repo_name"] and "/" in p["repo_name"]}
    repos = resolve_repos(work, cand_repos | prod_repos)

    if not any(not r.get("missing") for r in repos.values()):
        raise SystemExit("リポジトリを 1 件も引けなかった。GitHub の認証を確かめる")

    def rid(name: str):
        r = repos.get(name.lower())
        return r["id"] if r and not r.get("missing") else None

    # 本番にあるもの（リポジトリは改名後の id でそろえる）
    have_path, have_key, have_hash = set(), set(), set()
    for p in prod:
        i = rid(p["repo_name"]) or p["repo_name"].lower()
        have_path.add((i, p["repo_path"].lower()))
        parts = p["repo_path"].split("/")
        for k in {slug_key(parts[-2]) if len(parts) >= 2 else "", slug_key(p["name"]), slug_key(p["slug"])}:
            if k:
                have_key.add((i, k))
        if p["hash"]:
            have_hash.add(p["hash"])

    # sitemap の順（人気順に近い）を保ったまま、リポジトリごとにまとめる
    wanted: dict[int, list[tuple[int, str]]] = {}
    gone = 0
    for rank, (rname, slug) in enumerate(items):
        r = repos.get(rname.lower())
        if not r or r.get("missing"):
            gone += 1
            continue
        if is_excluded_repo(r["full_name"]):
            continue
        wanted.setdefault(r["id"], []).append((rank, slug))
    report["リポジトリが無くなっていた・非公開"] = gone
    by_id = {r["id"]: r for r in repos.values() if not r.get("missing")}

    # ファイル一覧と本文を取るのは、まだ本番に無いスキルが 1 つでもあるリポジトリだけ（全部そろっていれば探すものが無い）
    search = {i for i, lst in wanted.items()
              if (by_id[i].get("stars") or 0) >= args.min_stars and any((i, slug_key(s)) not in have_key for _, s in lst)}
    trees = fetch_trees(work, [by_id[i] for i in wanted if i in search])
    report["対象リポジトリ"] = len(wanted)
    report["うち中を探したリポジトリ"] = len(search)
    report["シンボリックリンクの SKILL.md（使わない）"] = sum(t.get("symlinks", 0) for i, t in trees.items() if i in wanted)

    # 本文を取るファイルを決める。
    #   1) フォルダ名が、まだ本番に無いスキルの名前と合うもの
    #   2) それで見つからないスキルが残るリポジトリは、残りのファイルも取って frontmatter の name で突き合わせる
    #      （--max-scan を付けたときは、残りがその数以下のリポジトリだけ）
    def dir_key(r: dict, p: str) -> str:
        parts = p.split("/")
        return slug_key(parts[-2]) if len(parts) >= 2 else slug_key(r["full_name"].split("/")[1])

    have_by_repo: dict = {}
    for j, k in have_key:
        have_by_repo.setdefault(j, set()).add(k)
    targets, skipped_scan = [], 0
    for i in wanted:
        if i not in search:
            continue
        r = by_id[i]
        missing = {slug_key(s) for _, s in wanted[i]} - have_by_repo.get(i, set())
        paths = [p for p in trees.get(i, {}).get("skills", [])
                 if (i, p.lower()) not in have_path and not is_excluded_skill(r["full_name"], p)]
        by_dir = [p for p in paths if dir_key(r, p) in missing]
        rest = [p for p in paths if dir_key(r, p) not in missing]
        targets += [(r, p) for p in by_dir]
        if missing - {dir_key(r, p) for p in by_dir} and rest:
            if args.max_scan and len(rest) > args.max_scan:
                skipped_scan += 1
            else:
                targets += [(r, p) for p in rest]
    report["ファイルが多く、名前での突き合わせを省いたリポジトリ"] = skipped_scan
    report["本番に無いパスの SKILL.md"] = len(targets)
    log(f"本文を取る: {len(targets)} 件")
    contents = fetch_contents(work, targets)

    # リポジトリごとに「slug → 候補ファイル」
    files: dict[int, dict[str, list[tuple[str, dict, str]]]] = {}
    stats = {"取れない": 0, "frontmatter が無い・読めない": 0, "name か description が無い": 0, "description が 20 字未満": 0}
    for r, p in targets:
        text = contents.get((r["id"], p), "")
        if not text:
            stats["取れない"] += 1
            continue
        fm = parse_frontmatter(text)
        if fm is None:
            stats["frontmatter が無い・読めない"] += 1
            continue
        name, desc = str(fm.get("name") or "").strip(), str(fm.get("description") or "").strip()
        if not name or not desc:
            stats["name か description が無い"] += 1
            continue
        if len(desc) < 20:
            stats["description が 20 字未満"] += 1
            continue
        parts = p.split("/")
        keys = {slug_key(name), slug_key(parts[-2]) if len(parts) >= 2 else slug_key(r["full_name"].split("/")[1])}
        for k in keys:
            if k:
                files.setdefault(r["id"], {}).setdefault(k, []).append((p, fm, text))
    report.update(stats)

    out, seen_hash, seen_file = [], set(), set()
    c = {"本番にもうある": 0, "スターが足りず探していない": 0, "SKILL.md が見つからない": 0, "本文が本番と同じ": 0, "候補どうしで本文が同じ": 0, "同じファイル": 0}
    for i, lst in wanted.items():
        r = by_id[i]
        for rank, slug in lst:
            k = slug_key(slug)
            if (i, k) in have_key:
                c["本番にもうある"] += 1
                continue
            if i not in search:
                c["スターが足りず探していない"] += 1
                continue
            cands = files.get(i, {}).get(k)
            if not cands:
                c["SKILL.md が見つからない"] += 1
                continue
            p, fm, text = min(cands, key=lambda x: (len(x[0].split("/")), len(x[0])))
            if (i, p) in seen_file:
                c["同じファイル"] += 1
                continue
            seen_file.add((i, p))
            h = content_hash(text)
            if h in have_hash:
                c["本文が本番と同じ"] += 1
                continue
            if h in seen_hash:
                c["候補どうしで本文が同じ"] += 1
                continue
            seen_hash.add(h)
            body = FRONTMATTER.sub("", text, count=1)
            out.append({
                "rank": rank, "skills_sh_slug": slug, "repo_name": r["full_name"], "repo_id": i, "repo_path": p,
                "branch": r["branch"], "name": str(fm.get("name")).strip(), "description": str(fm.get("description")).strip(),
                "frontmatter_license": str(fm.get("license") or "") or None, "repo_license": r.get("license"),
                "stars": r.get("stars"), "pushed_at": r.get("pushed_at"), "archived": r.get("archived"), "fork": r.get("fork"),
                "content": text, "content_length": len(text), "body_length": len(body),
            })
    report.update(c)
    out.sort(key=lambda x: x["rank"])
    with (work / "candidates.jsonl").open("w", encoding="utf-8") as f:
        for o in out:
            f.write(json.dumps(o, ensure_ascii=False) + "\n")
    report["新しい候補"] = len(out)
    report["候補の本文の合計（字）"] = sum(o["content_length"] for o in out)
    report["候補の説明文の合計（字）"] = sum(len(o["description"]) for o in out)
    (work / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    log(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
