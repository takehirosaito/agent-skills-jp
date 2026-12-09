"""説明文（description_ja）が日本語になっていないスキルを、訳し直す。

- 対象: サイトに出ていて、原文が日本語でなく、description_ja が 20 字以上あるのに、かなが 1 字も無いもの
  （英語や中国語の原文がそのまま入っている）。
- 訳は Claude Haiku 5.5。訳した結果にかなが入っているものだけ書き込む。
- 途中経過は data/retranslate/descriptions.json に保存する。

使い方:
  python scripts/site_fix/retranslate_descriptions.py --plan    # 件数と字数だけ（API を呼ばない）
  python scripts/site_fix/retranslate_descriptions.py --run     # 訳す（費用がかかる）
  python scripts/site_fix/retranslate_descriptions.py --apply   # バックアップ → 本番に書き込む
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "packages" / "pipeline"))

import prod_meili as pm  # noqa: E402
import translate_chunks as tr  # noqa: E402
import translation_check as tc  # noqa: E402

OUT = pm.ROOT / "data" / "retranslate" / "descriptions.json"
FIELDS = ["id", "slug", "language_original", "is_original", "description_ja", "description_original", *tc.HIDDEN]

PROMPT = """以下は AI エージェント向けスキルの説明文です。原文は英語・中国語・韓国語など何語でも構いません。

タスク: 日本語に翻訳してください。

ルール:
- 出力は必ず日本語にする（原文の言語のまま返さない）
- コマンド、ファイル名、製品名、サービス名、API 名はそのまま残す
- 原文に無いことを足さない。原文にあることを省かない
- 自然で丁寧な日本語（「〜します」「〜できます」）
- 訳文だけを返す。前置き・断り書き・かぎかっこは付けない

原文:
{text}"""


def targets() -> list[dict]:
    docs = []
    for d in pm.iter_documents(fields=FIELDS, page=1000):
        if any(d.get(k) for k in tc.HIDDEN) or d.get("is_original") or d.get("language_original") == "ja":
            continue
        ja = (d.get("description_ja") or "").strip()
        if len(ja) >= 20 and not tc.KANA.search(ja):
            docs.append(d)
    return docs


def load() -> dict:
    return json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}


def run(docs: list[dict]) -> None:
    import os
    import anthropic

    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], max_retries=6, timeout=120)
    done = load()
    n_in = n_out = 0
    for i, d in enumerate(docs, 1):
        if d["id"] in done:
            continue
        src = (d.get("description_original") or d.get("description_ja") or "").strip()
        msg = client.messages.create(
            model=tr.MODEL,
            max_tokens=2000,
            thinking={"type": "disabled"},
            messages=[{"role": "user", "content": PROMPT.format(text=src[:3000])}],
        )
        n_in += msg.usage.input_tokens
        n_out += msg.usage.output_tokens
        text = "".join(b.text for b in msg.content if b.type == "text").strip()
        done[d["id"]] = {"slug": d["slug"], "before": d.get("description_ja"), "after": text,
                         "ok": msg.stop_reason == "end_turn" and bool(tc.KANA.search(text))}
        if i % 20 == 0:
            OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"入力 {n_in:,} 出力 {n_out:,} トークン / 訳せた {sum(1 for v in done.values() if v['ok'])} / {len(done)}")


def apply(docs: list[dict]) -> None:
    done = load()
    changes = [{"id": d["id"], "description_ja": done[d["id"]]["after"]}
               for d in docs if done.get(d["id"], {}).get("ok")]
    if not changes:
        print("書き込むものがありません")
        return
    ts = time.strftime("%Y%m%d-%H%M%S")
    b = pm.ROOT / "data" / "backups" / f"{ts}-descriptions"
    b.mkdir(parents=True)
    (b / "before.json").write_text(json.dumps(
        [{"id": d["id"], "slug": d["slug"], "description_ja": d.get("description_ja")} for d in docs],
        ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"バックアップ: {b.relative_to(pm.ROOT)}")
    t = pm.req("PUT", f"/indexes/{pm.INDEX}/documents", changes)  # PUT = 部分更新
    print(f"書き込み {len(changes)} 件:", pm.wait_task(t["taskUid"]).get("status"))


def main(argv: list[str]) -> int:
    docs = targets()
    chars = sum(len(d.get("description_original") or d.get("description_ja") or "") for d in docs)
    print(f"対象 {len(docs)} 件 / {chars:,} 字 / 訳し終えたもの {sum(1 for d in docs if d['id'] in load())} 件")
    if "--run" in argv:
        run(docs)
    elif "--apply" in argv:
        apply(docs)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
