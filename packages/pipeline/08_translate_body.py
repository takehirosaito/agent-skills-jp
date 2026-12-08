"""
パイプライン step 08: SKILL.md 本文の日本語翻訳
==============================================
06 が短い description(frontmatter の1文)を翻訳するのに対し、
08 は本文(content_full)全体を Markdown 構造を保ったまま翻訳する。

入力:  data/translated_skills.jsonl  (06 の出力)
出力:  data/translated_body_skills.jsonl  (content_full_ja を追加)

Anthropic Messages Batches API（50% 割引）。モデルは Claude Haiku 5.5。

長い本文を 1 回で訳すと出力の上限で途中までしか返らないので、translate_chunks.py で
見出しごとに数千字ずつに分け、かたまりごとに頼んでからつなぎ直す。
frontmatter と大きなコードの囲みは訳さずそのまま通す。
1 つでも訳せなかったかたまりがある本文は、日本語訳なし（原文だけ表示）にする。
"""

import json
import os
import time
from pathlib import Path

import anthropic

import translate_chunks as tr
from config import DATA_DIR

INPUT_FILE = DATA_DIR / "translated_skills.jsonl"
OUTPUT_FILE = DATA_DIR / "translated_body_skills.jsonl"

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY")
MODEL = tr.MODEL

MIN_CONTENT_LENGTH = 200     # これより短いものは description_ja で代替
MAX_CONTENT_LENGTH = 400000  # 分けて訳すので長さの上限は実質なし（異常に大きいファイルだけ除く）


def _load_body_cache() -> dict[str, str]:
    """既存の本文翻訳結果を content_full -> content_full_ja でキャッシュ"""
    cache: dict[str, str] = {}
    if OUTPUT_FILE.exists():
        with OUTPUT_FILE.open(encoding="utf-8") as f:
            for line in f:
                try:
                    s = json.loads(line)
                except json.JSONDecodeError:
                    continue
                orig = (s.get("content_full") or "").strip()
                ja = (s.get("content_full_ja") or "")
                if orig and ja and ja.strip():
                    cache.setdefault(orig, ja)
    return cache


def prepare_batch_requests(skills: list[dict]) -> tuple[list[dict], dict[str, list[tr.Chunk]]]:
    """本文をかたまりに分け、訳すかたまりごとに 1 リクエストを作る。

    custom_id は「<スキルの id>__<かたまりの番号>」。戻り値の 2 つ目は id → かたまりの列。
    """
    requests_list = []
    plans: dict[str, list[tr.Chunk]] = {}
    for s in skills:
        chunks = tr.split_chunks(s["content_full"])
        plans[s["id"]] = chunks
        todo = [i for i, c in enumerate(chunks) if c.translate and tr.prepare_chunk(c.text)]
        for n, i in enumerate(todo, 1):
            masked = tr.prepare_chunk(chunks[i].text).masked
            requests_list.append(
                {
                    "custom_id": f"{s['id']}__{i}",
                    "params": {
                        "model": MODEL,
                        "max_tokens": tr.MAX_TOKENS,
                        "thinking": {"type": "disabled"},
                        "messages": [
                            {
                                "role": "user",
                                "content": tr.PROMPT.format(
                                    total=len(todo), index=n, content=masked, retry_note=""
                                ),
                            }
                        ],
                    },
                }
            )
    return requests_list, plans


def assemble(plans: dict[str, list[tr.Chunk]], raw: dict[str, str]) -> dict[str, str]:
    """かたまりごとの訳をつなぎ直す。原文と構造が合わないかたまりが 1 つでもある本文は返さない。"""
    out: dict[str, str] = {}
    for skill_id, chunks in plans.items():
        outputs: list[str | None] = []
        ok = True
        for i, c in enumerate(chunks):
            if not c.translate:
                outputs.append(None)
                continue
            prepared = tr.prepare_chunk(c.text)
            if prepared is None:  # コードだけのかたまり
                outputs.append(None)
                continue
            text = raw.get(f"{skill_id}__{i}")
            cleaned = tr.finish_chunk(prepared, text)[0] if text is not None else None
            if cleaned is None:
                ok = False
                break
            outputs.append(cleaned)
        if ok:
            out[skill_id] = tr.join_chunks(chunks, outputs)
    return out


def run_batch_translation(client, requests_list: list[dict]) -> dict[str, str]:
    """custom_id → 訳文（最後まで出力できたものだけ）"""
    print(f"バッチAPI投入: {len(requests_list)}件", flush=True)
    results: dict[str, str] = {}
    # 1 バッチは 10 万件までなので、余裕を見て 2 万件ずつに分ける
    for start in range(0, len(requests_list), 20000):
        part = requests_list[start:start + 20000]
        batch = client.messages.batches.create(requests=part)
        print(f"バッチID: {batch.id}（{len(part)}件）", flush=True)
        while True:
            time.sleep(60)
            status = client.messages.batches.retrieve(batch.id)
            rc = status.request_counts
            print(
                f"  状態: {status.processing_status} "
                f"(succeeded={rc.succeeded}, processing={rc.processing}, "
                f"errored={rc.errored}, expired={rc.expired})",
                flush=True,
            )
            if status.processing_status == "ended":
                break
        for result in client.messages.batches.results(batch.id):
            if result.result.type != "succeeded":
                continue
            msg = result.result.message
            if msg.stop_reason != "end_turn":
                continue  # 出力の上限で切れた・断られたものは使わない
            results[result.custom_id] = "".join(b.text for b in msg.content if b.type == "text")
    return results


def main():
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)

    skills: list[dict] = []
    with INPUT_FILE.open(encoding="utf-8") as f:
        for line in f:
            try:
                skills.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    print(f"対象: {len(skills)}件", flush=True)

    cache = _load_body_cache()
    print(f"本文翻訳キャッシュ: {len(cache)}件", flush=True)

    translations: dict[str, str] = {}
    skills_to_translate: list[dict] = []
    skipped_short = skipped_long = skipped_ja = 0
    for s in skills:
        content = (s.get("content_full") or "").strip()
        if s.get("language_original") == "ja":
            skipped_ja += 1
            continue
        if len(content) < MIN_CONTENT_LENGTH:
            skipped_short += 1
            continue
        if len(content) > MAX_CONTENT_LENGTH:
            skipped_long += 1
            continue
        if content in cache:
            translations[s["id"]] = cache[content]
        else:
            skills_to_translate.append(s)
    print(
        f"スキップ: ja={skipped_ja}, 短すぎ={skipped_short}, 長すぎ={skipped_long}",
        flush=True,
    )
    print(
        f"キャッシュ命中: {len(translations)}件 / 新規翻訳対象: {len(skills_to_translate)}件",
        flush=True,
    )

    if skills_to_translate:
        requests_list, plans = prepare_batch_requests(skills_to_translate)
        new_translations = assemble(plans, run_batch_translation(client, requests_list))
        translations.update(new_translations)
        print(
            f"新規翻訳完了: {len(new_translations)}件"
            f"（訳せなかった {len(skills_to_translate) - len(new_translations)}件は日本語訳なし）",
            flush=True,
        )

    # 書き出し
    written = 0
    translated_count = 0
    with OUTPUT_FILE.open("w", encoding="utf-8") as f_out:
        for skill in skills:
            if skill["id"] in translations:
                skill["content_full_ja"] = translations[skill["id"]]
                translated_count += 1
            elif skill.get("language_original") == "ja":
                # 元から日本語なので原文をコピー
                skill["content_full_ja"] = skill.get("content_full", "")
            else:
                # 未翻訳(短すぎ/長すぎ/訳せなかった)
                skill["content_full_ja"] = None
            f_out.write(json.dumps(skill, ensure_ascii=False) + "\n")
            written += 1
    print(
        f"本文翻訳完了: {translated_count}件を日本語化 / 合計 {written} 件を {OUTPUT_FILE} に保存",
        flush=True,
    )


if __name__ == "__main__":
    main()
