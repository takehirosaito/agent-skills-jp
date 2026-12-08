"""スキルページの題に足す「一言説明」（title_ja）を AI で作るための部品。

サイトは、説明文（description_ja）の最初の一文から機械的に一言説明を作る
（apps/web/src/lib/text.ts の taglineFromDescription）。一文が長いと途中で切って「…」を付けるので、
切れてしまうものだけ、AI で 30 字以内の一言説明を作って title_ja に入れる。
title_ja があるスキルは、サイトがそれを題に使う。

needs_short_title() は、サイト側の「途中で切る」条件と同じ判定（text.ts と揃えること）。
"""
from __future__ import annotations

import re

MODEL = "claude-haiku-5-5"
MAX_LEN = 30   # 全角換算（半角の英数字・記号は 0.5 字）。画面に出る幅でそろえる
MIN_LEN = 6
KEEP_WHOLE = 38  # text.ts の keepWhole。これ以下なら一文がそのまま題に入るので、作らない

CREDIT_MARK = "【ALSEL独自スキル】"
_KANA = re.compile(r"[぀-ヿ]")
_OPENERS, _CLOSERS, _ENDERS = "「『（([【", "」』）)]】", "。．！？!?"

PROMPT = """以下は AI エージェント向けスキル（Agent Skill）の名前と説明文です。それぞれについて、検索結果の題に使う日本語の「一言説明」を作ってください。

ルール:
- 全角で 12〜24 字に収める（半角の英数字・記号は 2 字で 1 字と数える）。長くなるときは、対象や動作を主なもの 1〜2 個に絞る
- 何を対象に何をするスキルかが分かるようにする
- 説明文に書いてあることだけを使う。書いていない機能・効果・数字・評価（「最強」「完全」「簡単」「プロ級」など）を足さない
- 体言止めか「〜する」「〜できる」の形で終える。句点や「…」を付けない。「〜スキル」「〜ツール」で終えない
- スキル名をそのまま繰り返さない。固有名詞（製品名・サービス名）は説明文の表記のまま使う
- かぎ括弧や記号で飾らない

出力: 入力と同じ番号を付けて、1 行に 1 件、「番号<TAB>一言説明」の形だけを返す。前置きや説明は付けない。

{items}"""


def strip_credit(desc: str) -> str:
    i = desc.find(CREDIT_MARK)
    return (desc[:i] if i >= 0 else desc).strip()


def one_line(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def split_sentences(text: str) -> list[str]:
    out, depth, start, i = [], 0, 0, 0
    while i < len(text):
        ch = text[i]
        if ch in _OPENERS:
            depth += 1
        elif ch in _CLOSERS:
            depth = max(0, depth - 1)
        elif depth == 0 and ch in _ENDERS:
            while i + 1 < len(text) and text[i + 1] in _ENDERS:
                i += 1
            out.append(text[start:i + 1])
            start = i + 1
        i += 1
    if start < len(text):
        out.append(text[start:])
    return [x.strip() for x in out if x.strip()]


def first_sentence(desc: str) -> str:
    s = split_sentences(one_line(strip_credit(desc)))
    return re.sub(r"[。．！？!?]+$", "", s[0]).strip() if s else ""


def _strip_parens(s: str) -> str:
    s = re.sub(r"（[^（）]*）", "", s)
    s = re.sub(r"\([^()]*\)", "", s)
    return re.sub(r"\s+", " ", s).strip()


def needs_short_title(name: str, description_ja: str | None) -> bool:
    """サイトの機械的な題が途中で切れる（「…」が付く）か、作れないスキルか。"""
    if not description_ja or _KANA.search(name or ""):
        return False
    sentence = first_sentence(description_ja)
    if not sentence or not _KANA.search(sentence):
        return False
    no_parens = _strip_parens(sentence)
    s = no_parens if _KANA.search(no_parens) else sentence
    s = re.sub(r"スキルです$", "スキル", s)
    return len(s) > KEEP_WHOLE


def build_prompt(items: list[dict]) -> str:
    lines = []
    for n, it in enumerate(items, 1):
        desc = one_line(strip_credit(it.get("description_ja") or ""))[:400]
        lines.append(f"{n}\t名前: {it['name']}\t説明文: {desc}")
    return PROMPT.format(items="\n".join(lines))


def width(s: str) -> float:
    """全角換算の字数（半角は 0.5）"""
    return sum(0.5 if ord(c) < 0x7F else 1.0 for c in s)


def title_problem(title: str, name: str = "") -> str | None:
    if not MIN_LEN <= width(title) <= MAX_LEN:
        return f"字数 {width(title):g}"
    if not _KANA.search(title):
        return "かなが無い"
    if title.endswith(("…", "。", "．", "、", "...")) or "\t" in title or "\n" in title:
        return "末尾・記号"
    if title.endswith(("スキル", "ツール", "スキルです")):
        return "「スキル」で終わる"
    if name and title.strip().lower() == name.strip().lower():
        return "スキル名と同じ"
    return None


def parse_reply(text: str, items: list[dict]) -> dict[str, str]:
    """「番号<TAB>一言説明」の行を読み、id → 一言説明 を返す。条件に合わない行は捨てる。"""
    out: dict[str, str] = {}
    for line in text.splitlines():
        m = re.match(r"^\s*(\d+)[\t\s.．:：、)）]+(.+?)\s*$", line)
        if not m:
            continue
        n = int(m.group(1))
        if not 1 <= n <= len(items):
            continue
        title = m.group(2).strip().strip("「」『』\"'").strip()
        if title_problem(title, items[n - 1].get("name", "")) is None:
            out[items[n - 1]["id"]] = title
    return out
