"""collect_skills_sh.py が作った候補について、翻訳などの費用を見積もる。翻訳はしない。

入力のトークン数は、実際に送る文面（translate_chunks の分け方・コードを印に置き換えた後）を作り、
その一部（既定 400 依頼）を Anthropic のトークン数え API（無料）で数えて、全体に当てはめる。
出力のトークン数は、前回の訳し直しの記録（data/retranslate/usage.jsonl）の比率から出す。

使い方: .venv/bin/python scripts/recollect/estimate_cost.py --dir data/recollect/20261209
"""
import argparse
import importlib
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "packages" / "pipeline"))
sys.path.insert(0, str(ROOT / "scripts" / "site_fix"))

import anthropic  # noqa: E402
import prod_meili as pm  # noqa: E402
import short_title as stl  # noqa: E402
import translate_chunks as tr  # noqa: E402

PRICE_IN, PRICE_OUT = 0.10, 0.50   # Claude Haiku 5.5、100 万トークンあたりドル
RETRY_MARGIN = 1.15                # 通らなかったかたまりの頼み直しの分


def count(client, text: str) -> int:
    return client.messages.count_tokens(model=tr.MODEL, messages=[{"role": "user", "content": text}]).input_tokens


def body_requests(content: str) -> list[str]:
    chunks = tr.split_chunks(content)
    todo = [c for c in chunks if c.translate]
    out = []
    for i, c in enumerate(todo, 1):
        p = tr.prepare_chunk(c.text)
        if p is None or not p.masked.strip():
            continue
        out.append(tr.PROMPT.format(total=len(todo), index=i, content=p.masked, retry_note=""))
    return out


# apps/web/src/lib/license.ts と同じ。本文を全部見せてよいライセンス（＝本文を訳す意味があるもの）
PERMISSIVE = {"MIT", "MIT-0", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "CC0-1.0", "Unlicense", "0BSD",
              "MPL-2.0", "CC-BY-4.0", "CC-BY-SA-4.0", "BlueOak-1.0.0", "WTFPL", "UPL-1.0"}


def license_of(c: dict) -> str | None:
    lic = c.get("repo_license")
    return lic if lic and lic != "NOASSERTION" else (c.get("frontmatter_license") or lic)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True)
    ap.add_argument("--sample", type=int, default=400)
    args = ap.parse_args()
    cands = [json.loads(l) for l in (Path(args.dir) / "candidates.jsonl").open(encoding="utf-8")]
    pm._load_env()
    client = anthropic.Anthropic()
    rnd = random.Random(0)

    # 1 件ごとに、本文で送る依頼の数と文字数を出しておく（寛容ライセンスのものだけ本文を訳す）
    per = []
    pool = []
    for c in cands:
        if license_of(c) in PERMISSIVE:
            reqs = body_requests(c["content"])
            per.append((len(reqs), sum(len(r) for r in reqs)))
            pool += reqs
        else:
            per.append((0, 0))
    sample = rnd.sample(pool, min(args.sample, len(pool)))
    del pool
    with ThreadPoolExecutor(4) as ex:
        toks = list(ex.map(lambda t: count(client, t), sample))
    tok_per_char = sum(toks) / max(sum(len(x) for x in sample), 1)
    overhead = count(client, tr.PROMPT.format(total=1, index=1, content="", retry_note=""))
    u_in = u_out = u_req = 0
    for l in (ROOT / "data" / "retranslate" / "usage.jsonl").open():
        d = json.loads(l)
        u_in += d["input_tokens"]; u_out += d["output_tokens"]; u_req += d["requests"]
    ratio = u_out / (u_in - u_req * overhead)   # 出力 ÷（入力 − 決まり文句）。前回の訳し直しの実績

    m6 = importlib.import_module("06_translate")
    m5 = importlib.import_module("05_categorize")
    d_over = count(client, m6.PROMPT_TEMPLATE.format(description=""))
    ds = rnd.sample(cands, min(200, len(cands)))
    with ThreadPoolExecutor(4) as ex:
        dt = list(ex.map(lambda c: count(client, m6.PROMPT_TEMPLATE.format(description=c["description"][:2000])), ds))
    d_tok_per_char = (sum(dt) - d_over * len(ds)) / max(sum(len(c["description"][:2000]) for c in ds), 1)
    sys_tok = count(client, m5.SYSTEM_PROMPT)
    title_over = count(client, stl.build_prompt([]))

    def usd(i, o):
        return (i * PRICE_IN + o * PRICE_OUT) / 1e6

    def scenario(label, idx):
        n = len(idx)
        nreq = sum(per[i][0] for i in idx); chars = sum(per[i][1] for i in idx)
        body_in = chars * tok_per_char
        body_out = max(body_in - nreq * overhead, 0) * ratio
        dchars = sum(len(cands[i]["description"][:2000]) for i in idx)
        desc_body = dchars * d_tok_per_char
        desc_in, desc_out = desc_body + d_over * n, desc_body * ratio
        cat_in, cat_out = sys_tok * n + desc_body + 40 * n, 60 * n
        t_in, t_out = title_over * n / 20 + desc_out + 30 * n, 40 * n
        rows = [("本文の翻訳", body_in * RETRY_MARGIN, body_out * RETRY_MARGIN), ("説明文の翻訳", desc_in, desc_out),
                ("カテゴリ分類", cat_in, cat_out), ("短い題", t_in, t_out)]
        total = sum(usd(i, o) for _, i, o in rows)
        return {"区分": label, "件数": n, "本文を訳す件数": sum(1 for i in idx if per[i][0]), "本文の依頼数": nreq,
                "内訳": {name: {"入力": round(i), "出力": round(o), "ドル": round(usd(i, o), 2)} for name, i, o in rows},
                "合計ドル": round(total, 2), "本文を一括処理（半額）で流した場合": round(total - usd(rows[0][1], rows[0][2]) / 2, 2)}

    allidx = list(range(len(cands)))
    out = {"トークン/字（本文）": round(tok_per_char, 3), "決まり文句のトークン": overhead, "出力の比率": round(ratio, 3),
           "トークン/字（説明文）": round(d_tok_per_char, 3), "分類の決まり文句": sys_tok, "区分": []}
    out["区分"].append(scenario("全部", allidx))
    out["区分"].append(scenario("一覧の上位 1 万に載っているもの", [i for i in allidx if cands[i]["rank"] < 10000]))
    out["区分"].append(scenario("スター 1,000 以上のリポジトリ", [i for i in allidx if (cands[i]["stars"] or 0) >= 1000]))
    out["区分"].append(scenario("スター 100 以上のリポジトリ", [i for i in allidx if (cands[i]["stars"] or 0) >= 100]))
    out["区分"].append(scenario("先頭 1,000 件（人気順）", allidx[:1000]))
    print(json.dumps(out, ensure_ascii=False, indent=2))
    (Path(args.dir) / "estimate.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
