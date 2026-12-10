"""collect_skills_sh.py が集めた候補を、分類・翻訳して本番に入れる。

手順（run ごとに data/recollect/<日付>/runs/<名前>/ に途中経過を置く。どの手順もやり直せる）:
  prepare  候補を選び、本番に入れる形の下書きを作る（費用なし）
  submit   分類・説明文の翻訳・本文の翻訳を、一括処理（Batch API・半額）に出す ※費用がかかる
  collect  一括処理の結果を取り、通らなかった本文のかたまりだけ頼み直し、点検して最終形を作る ※頼み直しに少し費用
  apply    最終形を本番 Meilisearch に足す（足した id を applied_ids.txt に控える）
  rollback applied_ids.txt の id を本番から消す

使い方:
  python scripts/recollect/ingest_candidates.py prepare --dir data/recollect/20261209 --run trial50 --min-stars 100 --sample 50
  python scripts/recollect/ingest_candidates.py submit  --dir data/recollect/20261209 --run trial50
  python scripts/recollect/ingest_candidates.py collect --dir data/recollect/20261209 --run trial50 [--wait]
  python scripts/recollect/ingest_candidates.py apply   --dir data/recollect/20261209 --run trial50

モデルは translate_chunks.MODEL（Claude Haiku 5.5）。
"""
import argparse
import difflib
import hashlib
import importlib
import json
import random
import re
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))
sys.path.insert(0, str(ROOT / "scripts" / "site_fix"))

import anthropic  # noqa: E402
import prod_meili as pm  # noqa: E402
import translate_chunks as tr  # noqa: E402
import translation_check as tc  # noqa: E402
from config import is_excluded_repo, is_excluded_skill, is_held_kind  # noqa: E402

m2 = importlib.import_module("02_parse")
m4 = importlib.import_module("04_score")
m5 = importlib.import_module("05_categorize")
m6 = importlib.import_module("06_translate")
m7 = importlib.import_module("07_index")
m8 = importlib.import_module("08_translate_body")

MODEL = tr.MODEL
# apps/web/src/lib/license.ts と同じ。本文を全部見せてよいライセンス（＝本文を訳すもの）
PERMISSIVE = {"MIT", "MIT-0", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "CC0-1.0", "Unlicense", "0BSD",
              "MPL-2.0", "CC-BY-4.0", "CC-BY-SA-4.0", "BlueOak-1.0.0", "WTFPL", "UPL-1.0"}
_LICENSE_ALIASES = {re.sub(r"[^a-z0-9]", "", k.lower()): k for k in PERMISSIVE}
_LICENSE_ALIASES.update({"apache2": "Apache-2.0", "apachelicense20": "Apache-2.0", "mitlicense": "MIT"})
_KANA = re.compile(r"[ぁ-んァ-ヶ]")

CLASSIFY_SYSTEM = f"""あなたは Agent Skills（AI エージェント用スキルパッケージ）の分類担当です。スキル名・リポジトリ・ファイルの場所・description を読んで、次の 3 つを決めてください。

1. category: 最も適切なカテゴリを 1 つ。複数当てはまるときは、主な目的を表すもの。
{m5._CAT_BLOCK}

   判定の注意:
   - LLM・プロンプト・エージェント設計・MCP・RAG・評価が中心なら ai-development
   - 一般のコーディング・Git・テストは development
   - 分析・可視化・ML の訓練は data-analysis
   - TTS・文字起こし・動画編集・音声・画像加工は media-audio
   - 翻訳・多言語化だけのスキルは business か development
   - misc は、どれにも当てはまらないときだけ

2. internal: そのスキルが「特定の組織・特定のリポジトリ・特定の個人の環境の中でしか役に立たない」なら true。
   例: ある会社の社内手順、そのリポジトリ自身の開発・リリース手順（「このリポジトリの PR を作る」「このプロジェクトのテストを回す」など）、個人の設定や個人用メモ、中身が空のひな形。
   その製品やサービスの利用者なら誰でも使えるもの（公式の SDK・API・クラウドの使い方など）は false。迷ったら false。

3. off_topic: AI エージェントに作業をさせるためのスキルではないもの（占い、小説・ロールプレイの人格、特定の人物のまね、思想・信条の文章、冗談だけのもの）なら true。迷ったら false。

出力は次の JSON 1 行だけ。前置き・説明・コードの囲みは書かない:
{{"category": "<slug>", "confidence": <0.0-1.0>, "internal": <true|false>, "off_topic": <true|false>}}
"""


# 一覧に無いカテゴリ名（"cloud"・"marketing" など）を作って答えることがある。頼み直すときは、使える名前を並べて渡す
RETRY_CLASSIFY_NOTE = ("注意: category には、次のどれかをそのまま書いてください。これ以外の語は使えません: "
                       + ", ".join(sorted(m5.CATEGORY_KEYS)) + "。どれにも当てはまらないときは misc です。\n\n")

RETRY_DESC_NOTE = ("注意: 訳文には、中国語だけで使う漢字（簡体字・繁体字）や原文の言語の単語を残さず、"
                   "日本語の漢字か言い換えにしてください。長さは 400 字以内にしてください。\n\n")


def log(*a):
    print(*a, flush=True)


def load_jsonl(p: Path) -> list[dict]:
    return [json.loads(l) for l in p.open(encoding="utf-8") if l.strip()] if p.exists() else []


def write_jsonl(p: Path, rows) -> None:
    with p.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def decide_license(c: dict) -> str:
    """リポジトリのライセンスを優先。無い・未指定のときだけ、frontmatter にはっきり書いてあるものを採る"""
    repo = c.get("repo_license")
    if repo and repo != "NOASSERTION":
        return repo
    fm = _LICENSE_ALIASES.get(re.sub(r"[^a-z0-9]", "", (c.get("frontmatter_license") or "").lower()))
    return fm or repo or "unknown"


def similar(a: str, b: str) -> float:
    a, b = " ".join(a.split())[:20000], " ".join(b.split())[:20000]
    return difflib.SequenceMatcher(None, a, b, autojunk=False).quick_ratio()


# ---------- prepare ----------
def cmd_prepare(args, work: Path, run: Path) -> None:
    cands = load_jsonl(work / "candidates.jsonl")
    cands = [c for c in cands if (c.get("stars") or 0) >= args.min_stars
             and not is_excluded_repo(c["repo_name"]) and not is_excluded_skill(c["repo_name"], c["repo_path"])]
    log(f"スター {args.min_stars} 以上の候補: {len(cands)}")
    # 載せないと決めた種類（動画・音楽のダウンローダー）に当たるものは取り込まず、一覧に残して人が見る
    held = [c for c in cands if is_held_kind(c["name"], c["repo_path"], c["repo_name"])]
    cands = [c for c in cands if not is_held_kind(c["name"], c["repo_path"], c["repo_name"])]
    if held:
        log(f"載せない種類に当たるので取り込まない: {len(held)} 件（held.jsonl）")

    # ほかの run で扱ったもの・本番にもうあるものは外す
    skip_ids: set[str] = set()
    for other in args.exclude_run or []:
        skip_ids |= {d["id"] for d in load_jsonl(work / "runs" / other / "docs.jsonl")}
    prod_slugs, prod_ids, prod_names = set(), set(), {}
    for d in pm.iter_documents(["id", "slug", "name", "repo_name", *tc.HIDDEN], page=1000):
        prod_slugs.add(d["slug"]); prod_ids.add(d["id"])
        if not any(d.get(k) for k in tc.HIDDEN):
            prod_names.setdefault((d.get("name") or "").lower(), []).append(d["id"])

    docs, used_slugs = [], set()
    for c in cands:
        raw_url = f"https://raw.githubusercontent.com/{c['repo_name']}/{c['branch']}/{c['repo_path']}"
        doc_id = str(uuid.uuid5(uuid.NAMESPACE_URL, raw_url))
        if doc_id in skip_ids or doc_id in prod_ids:
            continue
        name, desc = c["name"], c["description"]
        slug = m2.slugify(name)
        if slug in prod_slugs or slug in used_slugs:
            slug = f"{slug}-{hashlib.sha256(raw_url.encode()).hexdigest()[:6]}"
        used_slugs.add(slug)
        lic = decide_license(c)
        doc = {
            "id": doc_id, "slug": slug, "name": name,
            "description_original": desc, "language_original": m2.detect_language(desc),
            "vendor": m2.detect_vendor(c["repo_path"], c["repo_name"]),
            "repo_name": c["repo_name"], "repo_url": f"https://github.com/{c['repo_name']}", "repo_path": c["repo_path"],
            "raw_url": raw_url, "author": c["repo_name"].split("/")[0],
            "content_full": c["content"], "content_length": c["content_length"],
            "source": "skills_sh", "github_stars": c.get("stars") or 0, "license": lic, "last_updated": c.get("pushed_at"),
            "is_original": False, "is_featured": False,
        }
        doc["quality_score"] = m4.compute_score(doc, {"stars": doc["github_stars"], "last_updated": doc["last_updated"],
                                                     "license": lic if lic not in ("unknown", "NOASSERTION") else None})
        doc["_rank"] = c["rank"]
        docs.append(doc)
    if args.sample:
        docs = sorted(random.Random(0).sample(docs, min(args.sample, len(docs))), key=lambda d: d["_rank"])

    # 同じ名前で中身もほぼ同じものは、写しとして非表示にする（本番の表示中のもの、または先に出てきた候補と比べる）
    prod_same = {n for n in {d["name"].lower() for d in docs} if n in prod_names}
    prod_body: dict[str, list[str]] = {}
    if prod_same:
        ids = {i for n in prod_same for i in prod_names[n]}
        for d in pm.iter_documents(["id", "name", "content_full"], page=200):
            if d["id"] in ids:
                prod_body.setdefault((d.get("name") or "").lower(), []).append(d.get("content_full") or "")
    seen: dict[str, list[str]] = {}
    dup = 0
    for d in docs:
        key = d["name"].lower()
        others = prod_body.get(key, []) + seen.get(key, [])
        if any(similar(d["content_full"], o) >= 0.9 for o in others):
            d["is_duplicate"] = True
            dup += 1
        else:
            seen.setdefault(key, []).append(d["content_full"])
        if m7.is_template_description(d["description_original"]):
            d["is_template"] = True
    run.mkdir(parents=True, exist_ok=True)
    write_jsonl(run / "docs.jsonl", docs)
    write_jsonl(run / "held.jsonl", [{k: h[k] for k in ("name", "repo_name", "repo_path", "description")} for h in held])
    body = [d for d in docs if wants_body(d)]
    log(f"下書き: {len(docs)} 件 | 写しとして非表示: {dup} | ひな形の説明文: {sum(bool(d.get('is_template')) for d in docs)}"
        f" | 本文を訳す: {len(body)} 件（{sum(d['content_length'] for d in body):,} 字）| 日本語が原文: {sum(d['language_original'] == 'ja' for d in docs)}")


def hidden_early(d: dict) -> bool:
    return bool(d.get("is_duplicate") or d.get("is_template"))


def wants_body(d: dict) -> bool:
    return (not hidden_early(d) and d["license"] in PERMISSIVE and d["language_original"] != "ja"
            and m8.MIN_CONTENT_LENGTH <= len(d["content_full"].strip()) <= m8.MAX_CONTENT_LENGTH)


# ---------- submit ----------
def build_requests(docs: list[dict]) -> list[dict]:
    reqs = []
    for d in docs:
        if hidden_early(d):
            continue  # 非表示が決まっているものには費用をかけない
        user = (f"スキル名: {d['name']}\nリポジトリ: {d['repo_name']}\nファイル: {d['repo_path']}\n\n"
                f"description:\n{d['description_original'][:1500]}")
        reqs.append({"custom_id": f"c_{d['id']}", "params": {
            "model": MODEL, "max_tokens": 150, "thinking": {"type": "disabled"},
            "system": [{"type": "text", "text": CLASSIFY_SYSTEM, "cache_control": {"type": "ephemeral"}}],
            "messages": [{"role": "user", "content": user}]}})
        if d["language_original"] != "ja":
            reqs.append({"custom_id": f"d_{d['id']}", "params": {
                "model": MODEL, "max_tokens": 800, "thinking": {"type": "disabled"},
                "messages": [{"role": "user", "content": m6.PROMPT_TEMPLATE.format(description=d["description_original"][:2000])}]}})
    body_reqs, _ = m8.prepare_batch_requests([d for d in docs if wants_body(d)])
    for r in body_reqs:
        r["custom_id"] = "b_" + r["custom_id"]
    return reqs + body_reqs


def cmd_submit(args, work: Path, run: Path) -> None:
    state_f = run / "batches.json"
    if state_f.exists():
        raise SystemExit(f"もう出してある: {state_f}（出し直すならこのファイルを消す）")
    docs = load_jsonl(run / "docs.jsonl")
    reqs = build_requests(docs)
    kinds = {k: sum(r["custom_id"].startswith(k) for r in reqs) for k in ("c_", "d_", "b_")}
    log(f"依頼: 分類 {kinds['c_']} / 説明文 {kinds['d_']} / 本文のかたまり {kinds['b_']}（計 {len(reqs)}）")
    client = anthropic.Anthropic()
    ids = []
    # 1 回に 10 万件・256MB まで。余裕を見て 1 万件ずつ
    for i in range(0, len(reqs), 10000):
        b = client.messages.batches.create(requests=reqs[i:i + 10000])
        ids.append(b.id)
        log(f"  一括処理に出した: {b.id}（{len(reqs[i:i + 10000])} 件）")
        state_f.write_text(json.dumps({"batches": ids, "requests": len(reqs), "kinds": kinds}, ensure_ascii=False))


# ---------- collect ----------
def fetch_results(client, run: Path, wait: bool) -> dict[str, dict] | None:
    state = json.loads((run / "batches.json").read_text())
    while True:
        st = [client.messages.batches.retrieve(b) for b in state["batches"]]
        rc = [s.request_counts for s in st]
        log("  状態:", [s.processing_status for s in st], "| 済", sum(r.succeeded for r in rc), "処理中", sum(r.processing for r in rc),
            "エラー", sum(r.errored for r in rc), "期限切れ", sum(r.expired for r in rc))
        if all(s.processing_status == "ended" for s in st):
            break
        if not wait:
            return None
        time.sleep(60)
    out, usage = {}, {"input_tokens": 0, "output_tokens": 0, "cache_read": 0, "cache_write": 0, "requests": 0}
    for b in state["batches"]:
        for r in client.messages.batches.results(b):
            if r.result.type != "succeeded":
                continue
            msg = r.result.message
            u = msg.usage
            usage["input_tokens"] += u.input_tokens; usage["output_tokens"] += u.output_tokens; usage["requests"] += 1
            usage["cache_read"] += getattr(u, "cache_read_input_tokens", 0) or 0
            usage["cache_write"] += getattr(u, "cache_creation_input_tokens", 0) or 0
            out[r.custom_id] = {"stop": msg.stop_reason, "text": "".join(x.text for x in msg.content if x.type == "text")}
    (run / "usage_batch.json").write_text(json.dumps(usage))
    return out


def parse_classify(text: str, fallback: bool = False) -> dict | None:
    """fallback=True のときは、一覧に無いカテゴリ名を misc（その他）として受ける。社内向け・題材外の判定はそのまま使う"""
    m = re.search(r"\{[^{}]*\}", text or "", re.S)
    if not m:
        return None
    try:
        o = json.loads(m.group(0))
    except json.JSONDecodeError:
        return None
    if o.get("category") not in m5.CATEGORY_KEYS:
        if not fallback or not isinstance(o.get("category"), str):
            return None
        o["category"], o["confidence"] = "misc", 0.0
    try:
        conf = float(o.get("confidence", 0.5))
    except (TypeError, ValueError):
        conf = 0.5
    return {"category": o["category"], "confidence": conf, "internal": o.get("internal") is True, "off_topic": o.get("off_topic") is True}


def foreign_kanji(text: str) -> str:
    """日本語の文字コード（cp932）に無い漢字を返す。簡体字・繁体字が訳に残っているときに見つかる"""
    out = []
    for ch in text:
        if "\u4e00" <= ch <= "\u9fff":
            try:
                ch.encode("cp932")
            except UnicodeEncodeError:
                out.append(ch)
    return "".join(dict.fromkeys(out))


_QUOTED = re.compile(r"「[^」]*」|『[^』]*』|“[^”]*”|\"[^\"]*\"|`[^`]*`|'[^']*'")


def good_description(text: str | None) -> str | None:
    t = (text or "").strip()
    # 原文が挙げている呼び出し語（「写大纲」など）を引用のまま残すのは正しい。引用の外に残っているときだけ弾く
    if foreign_kanji(_QUOTED.sub("", t)):
        return None
    # 長い説明文は訳も 600 字を超えることがある。1,000 字を超えるものだけ、暴走とみて使わない
    if not t or m6.looks_like_leak(t) or not _KANA.search(t) or len(t) > 1000:
        return None
    return t


def cmd_collect(args, work: Path, run: Path) -> None:
    client = anthropic.Anthropic()
    docs = load_jsonl(run / "docs.jsonl")
    res_f = run / "batch_results.json"
    if res_f.exists():
        res = json.loads(res_f.read_text())
    else:
        res = fetch_results(client, run, args.wait)
        if res is None:
            log("まだ終わっていない")
            return
        res_f.write_text(json.dumps(res, ensure_ascii=False))
    ok = {k: v["text"] for k, v in res.items() if v["stop"] == "end_turn"}
    retry_usage = {"input_tokens": 0, "output_tokens": 0, "requests": 0}

    def ask(system, user, max_tokens):
        kw = {"system": system} if system else {}
        msg = client.messages.create(model=MODEL, max_tokens=max_tokens, thinking={"type": "disabled"},
                                     messages=[{"role": "user", "content": user}], **kw)
        retry_usage["input_tokens"] += msg.usage.input_tokens; retry_usage["output_tokens"] += msg.usage.output_tokens
        retry_usage["requests"] += 1
        return "".join(x.text for x in msg.content if x.type == "text") if msg.stop_reason == "end_turn" else ""

    # 本文: かたまりごとの結果をつなぐ。通らなかった本文は、通ったかたまりを生かして残りだけ頼み直す
    body_docs = [d for d in docs if wants_body(d)]
    _, plans = m8.prepare_batch_requests(body_docs)
    raw = {k[2:]: v for k, v in ok.items() if k.startswith("b_")}
    bodies = m8.assemble(plans, raw)
    failed = [d for d in body_docs if d["id"] not in bodies]
    log(f"本文: 一括処理で通った {len(bodies)} / {len(body_docs)} | 頼み直す {len(failed)}")
    retry_f = run / "body_retry.json"
    retried = json.loads(retry_f.read_text()) if retry_f.exists() else {}

    def redo(d):
        if d["id"] in retried:
            return d["id"], retried[d["id"]]
        chunks = plans[d["id"]]
        cache = {}
        for i, c in enumerate(chunks):
            p = tr.prepare_chunk(c.text) if c.translate else None
            t = raw.get(f"{d['id']}__{i}")
            if p is not None and t is not None:
                out = tr.finish_chunk(p, t)[0]
                if out is not None:
                    cache[c.text] = out
        try:
            return d["id"], tr.translate_document(client, d["content_full"], retry_usage, cache)
        except Exception as e:  # 訳せないものは、本文の訳なしで進める
            return d["id"], {"error": f"{type(e).__name__}: {e}"[:200]}

    with ThreadPoolExecutor(8) as ex:
        for n, (i, out) in enumerate(ex.map(redo, failed), 1):
            retried[i] = out
            if n % 50 == 0:
                retry_f.write_text(json.dumps(retried, ensure_ascii=False))
    retry_f.write_text(json.dumps(retried, ensure_ascii=False))
    for i, out in retried.items():
        if isinstance(out, str):
            bodies[i] = out

    final, dropped = [], []
    counts = {"分類の頼み直し": 0, "説明文の頼み直し": 0}
    small_f = run / "small_retry.json"   # 分類・説明文の頼み直しの控え（やり直しても同じ結果になるように）
    small = json.loads(small_f.read_text()) if small_f.exists() else {}
    for d in docs:
        d = dict(d)
        d.pop("_rank", None)
        if hidden_early(d):
            # 非表示が決まっているもの。訳は付けず、原文の説明文のまま入れておく（表示されない）
            d.update({"category": "misc", "category_confidence": 0.0, "description_ja": d["description_original"],
                      "noindex": False, "translation_issue": []})
            final.append(d)
            continue
        cl = parse_classify(ok.get(f"c_{d['id']}")) or parse_classify(small.get(f"c_{d['id']}"))
        if cl is None:
            counts["分類の頼み直し"] += 1
            user = (f"スキル名: {d['name']}\nリポジトリ: {d['repo_name']}\nファイル: {d['repo_path']}\n\n"
                    f"description:\n{d['description_original'][:1500]}")
            small[f"c_{d['id']}"] = ask(CLASSIFY_SYSTEM, RETRY_CLASSIFY_NOTE + user, 150)
            cl = parse_classify(small[f"c_{d['id']}"])
        if cl is None:
            # 頼み直しても一覧に無い名前を答えたものは、落とさずに「その他」に入れる
            cl = parse_classify(small.get(f"c_{d['id']}"), fallback=True)
            counts["分類を「その他」にした"] = counts.get("分類を「その他」にした", 0) + bool(cl)
        if cl is None:
            dropped.append({"id": d["id"], "slug": d["slug"], "reason": "分類できない"})
            continue
        if d["language_original"] == "ja":
            ja = d["description_original"]
        else:
            ja = good_description(ok.get(f"d_{d['id']}")) or good_description(small.get(f"d_{d['id']}"))
            for _ in range(2):
                if ja:
                    break
                counts["説明文の頼み直し"] += 1
                small[f"d_{d['id']}"] = ask(None, RETRY_DESC_NOTE + m6.PROMPT_TEMPLATE.format(description=d["description_original"][:2000]), 800)
                ja = good_description(small[f"d_{d['id']}"])
        if not ja:
            dropped.append({"id": d["id"], "slug": d["slug"], "reason": "説明文を日本語にできない"})
            continue
        d.update({"category": cl["category"], "category_confidence": cl["confidence"], "description_ja": ja})
        if cl["internal"]:
            d["is_internal"] = True
        if cl["off_topic"]:
            d["is_off_topic"] = True
        if d["id"] in bodies:
            d["content_full_ja"] = tr.restore_code(d["content_full"], bodies[d["id"]])
        issues = tc.check(d) if tc.is_target(d) else []
        if wants_body(d) and d["id"] not in bodies:
            issues = ["untranslated"]  # 本文を見せるライセンスなのに訳が無い → 注意書きと noindex
        d["noindex"], d["translation_issue"] = bool(issues), issues
        final.append(d)
    small_f.write_text(json.dumps(small, ensure_ascii=False))
    write_jsonl(run / "final.jsonl", final)
    write_jsonl(run / "dropped.jsonl", dropped)
    (run / "usage_retry.json").write_text(json.dumps(retry_usage))

    bu = json.loads((run / "usage_batch.json").read_text()) if (run / "usage_batch.json").exists() else {}
    cost = ((bu.get("input_tokens", 0) + bu.get("cache_write", 0) * 1.25 + bu.get("cache_read", 0) * 0.1) * 0.10
            + bu.get("output_tokens", 0) * 0.50) / 1e6 / 2
    cost_retry = (retry_usage["input_tokens"] * 0.10 + retry_usage["output_tokens"] * 0.50) / 1e6
    vis = [d for d in final if not any(d.get(k) for k in tc.HIDDEN)]
    report = {
        "下書き": len(docs), "最終形": len(final), "入れない（分類・説明文が作れない）": len(dropped),
        "表示される": len(vis), "うち検索に載せる": sum(not d["noindex"] for d in vis), "うち注意書きと noindex": sum(d["noindex"] for d in vis),
        "非表示": {k: sum(bool(d.get(k)) for d in final) for k in tc.HIDDEN if any(d.get(k) for d in final)},
        "本文の訳あり": sum(bool(d.get("content_full_ja")) for d in final), "本文を訳す対象": len(body_docs),
        "印の内訳": {}, **counts,
        "一括処理のトークン": bu, "頼み直しのトークン": retry_usage,
        "費用（ドル・概算）": {"一括処理": round(cost, 3), "頼み直し": round(cost_retry, 3), "計": round(cost + cost_retry, 3)},
    }
    for d in vis:
        for r in d["translation_issue"]:
            report["印の内訳"][r] = report["印の内訳"].get(r, 0) + 1
    (run / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    log(json.dumps(report, ensure_ascii=False, indent=2))


# ---------- apply / rollback ----------
def cmd_apply(args, work: Path, run: Path) -> None:
    final = load_jsonl(run / "final.jsonl")
    have_ids, have_slugs = set(), set()
    for d in pm.iter_documents(["id", "slug"], page=1000):
        have_ids.add(d["id"]); have_slugs.add(d["slug"])
    clash = [d["slug"] for d in final if d["id"] in have_ids or d["slug"] in have_slugs]
    if clash:
        raise SystemExit(f"本番にもうある id か slug がある（{len(clash)} 件。例: {clash[:5]}）。prepare からやり直す")
    before = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    (run / "applied_ids.txt").write_text("\n".join(d["id"] for d in final) + "\n")
    for i in range(0, len(final), 200):
        t = pm.req("POST", f"/indexes/{pm.INDEX}/documents", final[i:i + 200])
        s = pm.wait_task(t["taskUid"])
        if s.get("status") != "succeeded":
            raise SystemExit(f"投入に失敗: task {t['taskUid']} {s.get('error')}")
        log(f"  投入 {min(i + 200, len(final))}/{len(final)}")
    after = pm.req("GET", f"/indexes/{pm.INDEX}/stats")["numberOfDocuments"]
    log(f"索引全体: {before} → {after}（+{after - before}）")


def cmd_rollback(args, work: Path, run: Path) -> None:
    ids = (run / "applied_ids.txt").read_text().split()
    t = pm.req("POST", f"/indexes/{pm.INDEX}/documents/delete-batch", ids)
    s = pm.wait_task(t["taskUid"])
    log(f"削除: {s.get('status')} {s.get('details')}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["prepare", "submit", "collect", "apply", "rollback"])
    ap.add_argument("--dir", required=True)
    ap.add_argument("--run", required=True)
    ap.add_argument("--min-stars", type=int, default=100)
    ap.add_argument("--sample", type=int, default=0, help="試し用に、この件数だけ無作為に選ぶ")
    ap.add_argument("--exclude-run", action="append", help="ほかの run で扱ったものを外す")
    ap.add_argument("--wait", action="store_true", help="collect: 一括処理が終わるまで待つ")
    args = ap.parse_args()
    work = Path(args.dir)
    run = work / "runs" / args.run
    pm._load_env()
    {"prepare": cmd_prepare, "submit": cmd_submit, "collect": cmd_collect, "apply": cmd_apply, "rollback": cmd_rollback}[args.cmd](args, work, run)


if __name__ == "__main__":
    main()
