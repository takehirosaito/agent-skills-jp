"""週 1 回の定期更新（新しいスキルの追加）。上限の内側のときだけ、分類・翻訳して本番に足す。

  1. collect_skills_sh.py     skills.sh の一覧から、本番に無いものを集める（無料）
  2. ingest_candidates prepare 下書きを作る（無料）
  3. 上限の確認                件数か費用の見積もりが上限を超えたら、ここで止める（何も頼まない・何も入れない）
  4. submit → collect          分類・説明文の和訳・本文の和訳（有料。一括処理）
  5. apply                     本番に足す
  6. 短い題                    題が途中で切れるものに一言説明を付ける（有料・少額）

使い方（リポジトリのルートで）:
  .venv/bin/python scripts/refresh/weekly_new_skills.py --check     # 3 まで。費用はかからない
  .venv/bin/python scripts/refresh/weekly_new_skills.py             # 最後まで

上限は --max-skills（既定 1000 件）と --max-usd（既定 3 ドル）。どちらかを超えたら終了コード 3 で止まる。
結果のまとめは data/recollect/<日付>/weekly_summary.md に書く（GitHub Actions では実行結果のページにも出す）。
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PY = sys.executable
COLLECT = str(ROOT / "scripts" / "recollect" / "collect_skills_sh.py")
INGEST = str(ROOT / "scripts" / "recollect" / "ingest_candidates.py")
TITLES = str(ROOT / "scripts" / "site_fix" / "make_short_titles.py")

# 費用の見積もり（ドル）。2026-12-09 の実績（8,466 件で $11.63）に合わせ、2 割ほど高めに出る係数にしてある
USD_PER_M_BODY_CHARS = 0.14    # 本文を訳す対象の、本文 100 万字あたり
USD_PER_M_DESC_CHARS = 0.60    # 説明文 100 万字あたり（和訳と分類）
USD_PER_SKILL = 0.00005        # 分類の決まり文句の分


def sh(*args: str) -> None:
    print("$", " ".join(a.replace(str(ROOT) + "/", "") for a in args[1:]), flush=True)
    subprocess.run(args, check=True, cwd=ROOT)


def load_jsonl(p: Path) -> list[dict]:
    return [json.loads(l) for l in p.open(encoding="utf-8") if l.strip()] if p.exists() else []


def estimate_usd(docs: list[dict]) -> float:
    sys.path.insert(0, str(ROOT / "scripts" / "recollect"))
    import ingest_candidates as ic
    live = [d for d in docs if not ic.hidden_early(d)]
    body = sum(d["content_length"] for d in live if ic.wants_body(d))
    desc = sum(len(d["description_original"]) for d in live)
    return (body * USD_PER_M_BODY_CHARS + desc * USD_PER_M_DESC_CHARS) / 1e6 + len(live) * USD_PER_SKILL


def write_summary(work: Path, lines: list[str]) -> None:
    text = "\n".join(lines) + "\n"
    (work / "weekly_summary.md").write_text(text, encoding="utf-8")
    print(text, flush=True)
    out = os.environ.get("GITHUB_STEP_SUMMARY")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(text)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default=str(ROOT / "data" / "recollect" / time.strftime("%Y%m%d")))
    ap.add_argument("--run", default="weekly")
    ap.add_argument("--min-stars", type=int, default=100)
    ap.add_argument("--max-skills", type=int, default=int(os.environ.get("WEEKLY_MAX_SKILLS", 1000)))
    ap.add_argument("--max-usd", type=float, default=float(os.environ.get("WEEKLY_MAX_USD", 3.0)))
    ap.add_argument("--check", action="store_true", help="上限の確認まで。費用のかかる手順には進まない")
    args = ap.parse_args()
    work = Path(args.dir).resolve()
    run = work / "runs" / args.run
    base = [PY, INGEST, "--dir", str(work), "--run", args.run]

    sh(PY, COLLECT, "--dir", str(work), "--min-stars", str(args.min_stars), "--max-scan", "80")
    sh(PY, INGEST, "prepare", "--dir", str(work), "--run", args.run, "--min-stars", str(args.min_stars))

    docs, held = load_jsonl(run / "docs.jsonl"), load_jsonl(run / "held.jsonl")
    usd = estimate_usd(docs)
    lines = ["## 新しいスキルの追加", "",
             f"- 新しい候補（スター {args.min_stars} 以上）: {len(docs)} 件",
             f"- 費用の見積もり: 約 ${usd:.2f}（上限 ${args.max_usd:.2f}・{args.max_skills} 件）"]
    if held:
        lines.append(f"- 載せない種類（ダウンローダー）に当たるので取り込まなかった: {len(held)} 件")
        lines += [f"  - {h['repo_name']} / {h['repo_path']}" for h in held[:30]]

    if not docs:
        write_summary(work, lines + ["- 新しいスキルはなかった。何も入れていない"])
        return 0
    if len(docs) > args.max_skills or usd > args.max_usd:
        write_summary(work, lines + ["- **上限を超えたので止めた。何も頼んでいない・何も入れていない。** 件数と費用を見て、手で流すかどうかを決める"])
        return 3
    if args.check:
        write_summary(work, lines + ["- 確認だけの実行。上限の内側。何も頼んでいない・何も入れていない"])
        return 0

    if not (run / "batches.json").exists():
        sh(*base[:2], "submit", *base[2:])
    sh(*base[:2], "collect", *base[2:], "--wait")
    sh(*base[:2], "apply", *base[2:])

    rep = json.loads((run / "report.json").read_text(encoding="utf-8"))
    cost = rep.get("費用（ドル・概算）", {})
    lines += [f"- 本番に足した: {rep.get('最終形')} 件（サイトに出る {rep.get('表示される')} 件、うち検索に載せる {rep.get('うち検索に載せる')} 件）",
              f"- 入れなかった（分類・説明文が作れない）: {rep.get('入れない（分類・説明文が作れない）')} 件",
              f"- かかった費用（概算）: ${cost.get('計')}",
              f"- 取り消すとき: `python scripts/recollect/ingest_candidates.py rollback --dir {work.relative_to(ROOT)} --run {args.run}`"]

    # 題が途中で切れるものに、一言説明を付ける（まだ付いていないものだけが対象）
    sh(PY, TITLES, "--run")
    sh(PY, TITLES, "--apply")
    write_summary(work, lines + ["- 短い題を付けた"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
