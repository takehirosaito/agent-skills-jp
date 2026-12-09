"""SKILL.md 本文を「分けて」日本語に訳すための部品。

長い原文を1回の呼び出しで訳すと、出力の上限で途中までしか返ってこない
（2026-05 の一括翻訳で 281 件が途中で切れた原因）。ここでは、

  1. 原文を、見出し・空行の位置で数千字ずつに分ける（コードの囲みは割らない）
  2. frontmatter と大きなコードの囲みは訳さずそのまま通す
  3. かたまりの中のコードの囲みは、印（<<<CODE_BLOCK_1>>>）に置き換えてから頼み、訳のあとで元に戻す
     （コードを渡すと、落とされたり書き換えられたりすることがあるため。コードの中は訳さない）
  4. 1つずつ訳し、見出しの数と印の並びが原文と合うことを確かめる
  5. もとの順に、もとの改行のままつなぐ

分割とつなぎ直しは API を使わない純粋な関数（tests/test_translate_chunks.py）。
"""
from __future__ import annotations

import re
from dataclasses import dataclass

MODEL = "claude-haiku-5-5"
MAX_TOKENS = 32000          # 1 かたまりの出力上限。CHUNK_CHARS の訳には十分に余る
CHUNK_CHARS = 6000          # 1 かたまりの原文の目安（字）
CODE_PASSTHROUGH = 3000     # これより長いコードの囲みは訳に出さず、そのまま通す

_FENCE_RX = re.compile(r"^ {0,3}(`{3,}|~{3,})")
_HEADING_RX = re.compile(r"^#{1,6}\s+\S")
_FRONTMATTER_RX = re.compile(r"\A---[ \t]*\n.*?\n---[ \t]*\n", re.S)
_WRAPPER_RX = re.compile(r"\A```(?:markdown|md)?[ \t]*\n(.*)\n```[ \t]*\Z", re.S)
_CJK_RX = re.compile(r"[぀-ヿ一-鿿]")
_KANA_RX = re.compile(r"[぀-ヿ]")
_HAN_RX = re.compile(r"[一-鿿]")

PROMPT = """以下は AI エージェント向けスキルパッケージの SKILL.md（Markdown）の一部です（全 {total} 個に分けたうちの {index} 個目）。

タスク: この部分だけを日本語に翻訳してください。

ルール:
- 出力は必ず日本語にする。原文が英語・韓国語・中国語など何語でも、また複数の言語が混ざっていても、見出しを含めてすべて日本語に訳す（原文の言語のまま整えて返さない）
- Markdown の構造をそのまま保つ（見出しの数と段、リスト、表、リンク、引用）
- 原文に無い見出し・題・文・説明を足さない。原文にあるものを省かない
- `<<<CODE_BLOCK_1>>>` のような行は、コードブロックの置き場所を示す印。その行は一字も変えず、同じ位置・同じ順番でそのまま残す。印を足したり消したりしない。``` で囲んだコードブロックを新しく作らない
- コマンド、ファイル名、変数名、API 名、URL、インラインコード（` で囲まれた部分）はそのまま残す
- 専門用語は適切にカタカナにする（API、SDK、CLI、エージェント、コンテキスト など）
- 自然で丁寧な日本語（「〜できます」「〜します」）
- 途中で終わっているように見えても、補ったり要約したりしない。書かれている分だけを最後まで訳す
- 訳文の Markdown だけを返す。前置き・断り書き・質問・全体を囲む ``` は付けない
{retry_note}
原文:
{content}

（原文はここまで）

上の原文を、ルールに従って日本語に翻訳した Markdown だけを返してください。原文の言語（中国語・韓国語・英語など）のまま書き直して返してはいけません。"""

# 原文が中国語のとき、漢字の文がそのまま返ってくることが多いので、はっきり書く
ZH_NOTE = (
    "\n注意: この原文は中国語です。漢字の文をそのまま写さないでください。"
    "必ず、ひらがな・カタカナを使った日本語の文に書き直します"
    "（例: 「扫描全程只读」→「スキャンは最初から最後まで読み取り専用です」）。"
    "見出し・表・箇条書きの中の中国語も、すべて日本語にします。\n"
)

RETRY_NOTE = "\n注意: 前の試行は「{problem}」ため使えませんでした。上のルールを守って訳し直してください。\n"


@dataclass
class Chunk:
    text: str
    translate: bool


# ------------------------------------------------------------
# 分ける
# ------------------------------------------------------------

def _blocks(text: str) -> list[tuple[str, str]]:
    """text を (種類, 文字列) の列にする。種類は frontmatter / code / prose。つなぐと text に戻る。"""
    out: list[tuple[str, str]] = []
    m = _FRONTMATTER_RX.match(text)
    if m:
        out.append(("frontmatter", m.group(0)))
        text = text[m.end():]
    buf: list[str] = []
    fence: str | None = None
    for line in text.splitlines(keepends=True):
        fm = _FENCE_RX.match(line)
        if fence is None:
            if fm:
                if buf:
                    out.append(("prose", "".join(buf)))
                buf = [line]
                fence = fm.group(1)
            else:
                buf.append(line)
        else:
            buf.append(line)
            if fm and fm.group(1)[0] == fence[0] and len(fm.group(1)) >= len(fence) and not line.strip().strip(fence[0]):
                out.append(("code", "".join(buf)))
                buf, fence = [], None
    if buf:
        out.append(("code" if fence else "prose", "".join(buf)))
    return out


def _split_prose(text: str, limit: int) -> list[str]:
    """文章を、見出しの前 → 空行 → 行 の順で、limit 字以内に分ける。"""
    if len(text) <= limit:
        return [text]
    lines = text.splitlines(keepends=True)
    for is_break in (
        lambda i: bool(_HEADING_RX.match(lines[i])),
        lambda i: lines[i - 1].strip() == "" and lines[i].strip() != "",
        lambda i: True,
    ):
        parts, cur = [], ""
        for i, line in enumerate(lines):
            if cur and i > 0 and is_break(i) and len(cur) + len(line) > limit // 3 and len(cur) >= limit // 3:
                # まだ小さいうちは切らない。十分たまっていたら、切れ目で区切る
                parts.append(cur)
                cur = ""
            cur += line
        if cur:
            parts.append(cur)
        if all(len(p) <= limit for p in parts):
            return parts
    # 1 行が limit を超える（改行の無い長文）。字数で切る
    out: list[str] = []
    for p in parts:
        out += [p[i:i + limit] for i in range(0, len(p), limit)]
    return out


def split_chunks(text: str, limit: int = CHUNK_CHARS, code_passthrough: int = CODE_PASSTHROUGH) -> list[Chunk]:
    """原文をかたまりに分ける。"".join(c.text for c in chunks) == text が必ず成り立つ。"""
    units: list[Chunk] = []
    for kind, s in _blocks(text):
        if kind == "frontmatter":
            units.append(Chunk(s, False))
        elif kind == "code":
            # 長いコードは訳に出さない。短いコードは前後の文章と一緒に出す（文脈になる）
            units.append(Chunk(s, len(s) <= code_passthrough))
        else:
            units += [Chunk(p, True) for p in _split_prose(s, limit)]

    chunks: list[Chunk] = []
    for u in units:
        last = chunks[-1] if chunks else None
        if u.translate and last and last.translate and len(last.text) + len(u.text) <= limit:
            last.text += u.text
        elif not u.translate and last and not last.translate:
            last.text += u.text
        else:
            chunks.append(Chunk(u.text, u.translate))
    # 訳すものが無い（空白だけ）かたまりは通すだけにする
    for c in chunks:
        if c.translate and not c.text.strip():
            c.translate = False
    return chunks


# ------------------------------------------------------------
# 確かめる・つなぐ
# ------------------------------------------------------------

def count_structure(text: str) -> tuple[int, int]:
    """(コードの囲みの外にある見出しの数, 囲みの行の数)"""
    headings = fences = 0
    fence: str | None = None
    for line in text.splitlines():
        fm = _FENCE_RX.match(line)
        if fm:
            fences += 1
            if fence is None:
                fence = fm.group(1)
            elif fm.group(1)[0] == fence[0] and len(fm.group(1)) >= len(fence):
                fence = None
            continue
        if fence is None and _HEADING_RX.match(line):
            headings += 1
    return headings, fences


def clean_output(source: str, output: str) -> str:
    """訳文の前後を原文の空白に合わせる。全体が ```markdown で囲まれていたら外す。"""
    body = output.strip("\n")
    m = _WRAPPER_RX.match(body.strip())
    if m and not source.lstrip().startswith("```"):
        body = m.group(1)
    lead = source[: len(source) - len(source.lstrip("\n"))]
    trail = source[len(source.rstrip()):]
    return lead + body.strip("\n").rstrip() + trail


def drop_added_title(source: str, output: str) -> str:
    """原文が見出しで始まらないのに、訳の先頭に題が足されていたら、その1行を外す。"""
    src_first = next((l for l in source.splitlines() if l.strip()), "")
    lines = output.splitlines(keepends=True)
    i = next((n for n, l in enumerate(lines) if l.strip()), None)
    if i is None or _HEADING_RX.match(src_first) or not _HEADING_RX.match(lines[i]):
        return output
    if count_structure(output)[0] != count_structure(source)[0] + 1:
        return output
    rest = lines[i + 1:]
    while rest and not rest[0].strip():
        rest.pop(0)
    return "".join(lines[:i] + rest)


def chinese_left(text: str) -> tuple[int, int]:
    """(中国語のままの行にある漢字の数, コードの外の漢字の数)"""
    import translation_check as tc

    lines = tc.prose_lines(text)
    return sum(tc.chinese_chars(x) for x in lines), sum(len(_HAN_RX.findall(x)) for x in lines)


def looks_chinese(text: str) -> bool:
    """かたまりの文が、おもに中国語か。"""
    zh, han = chinese_left(text)
    return zh >= 20 and zh >= han * 0.3


def not_japanese(output: str) -> str | None:
    """訳が日本語になっていなければ、その理由。"""
    prose = "".join(s for k, s in _blocks(output) if k == "prose")
    han, kana = len(_HAN_RX.findall(prose)), len(_KANA_RX.findall(prose))
    if han >= 40 and kana < 10:
        return "日本語になっていない（かなが無く、中国語のまま）"
    import translation_check as tc

    hangul = len(tc.HANGUL.findall(prose))
    if hangul >= 40 and kana < 10:
        return "日本語になっていない（かなが無く、韓国語のまま）"
    if sum(tc.korean_chars(x) for x in tc.prose_lines(output)) >= 100:
        return "韓国語のままの文が残っている"
    zh, han_lines = chinese_left(output)
    if zh >= 60 and zh >= han_lines * 0.15:
        return "中国語のままの文が残っている"
    return None


def chunk_problem(source: str, output: str) -> str | None:
    """訳したかたまりが原文と合っているか。合っていれば None、合わなければ理由。"""
    sh, sf = count_structure(source)
    oh, of = count_structure(output)
    if sf != of:
        return f"コードの囲みの数が違う（原文 {sf}・訳 {of}）"
    if sh != oh:
        return f"見出しの数が違う（原文 {sh}・訳 {oh}）"
    prose = "".join(s for k, s in _blocks(source) if k == "prose")
    letters = re.sub(r"[\s\W\d_]", "", prose)
    if len(letters) >= 200 and len(_CJK_RX.findall(output)) < 20:
        return "日本語になっていない"
    # 短いかたまりでも、中国語のまま返ってきたものは使わない
    bad = not_japanese(output)
    if bad:
        return bad
    if len(source.strip()) >= 400 and len(output.strip()) < len(source.strip()) * 0.15:
        return "短すぎる"
    return None


_MARK = "<<<CODE_BLOCK_{n}>>>"
_MARK_RX = re.compile(r"<<<CODE_BLOCK_(\d+)>>>")
_MARK_LINE_RX = re.compile(r"^[ \t]*<<<CODE_BLOCK_(\d+)>>>[ \t]*$", re.M)


def mask_code(text: str) -> tuple[str, list[str]]:
    """コードの囲みを印の行に置き換える。戻り値は (置き換えた文字列, 囲みの列)。"""
    blocks: list[str] = []
    out: list[str] = []
    for kind, s in _blocks(text):
        if kind == "code":
            blocks.append(s)
            out.append(_MARK.format(n=len(blocks)) + ("\n" if s.endswith("\n") else ""))
        else:
            out.append(s)
    return "".join(out), blocks


def unmask_code(text: str, blocks: list[str]) -> str | None:
    """印の行をコードの囲みに戻す。印が 1 つずつ・もとの順で・行として残っていなければ None。"""
    want = [str(i) for i in range(1, len(blocks) + 1)]
    if _MARK_RX.findall(text) != want or _MARK_LINE_RX.findall(text) != want:
        return None

    def restore(m: re.Match) -> str:
        b = blocks[int(m.group(1)) - 1]
        return b[:-1] if b.endswith("\n") else b

    return _MARK_LINE_RX.sub(restore, text)


@dataclass
class Prepared:
    head: str            # 先頭にあったコードの囲み（頼まずに、そのまま前に付ける）
    masked: str          # 頼む本文（中のコードは印に置き換え済み）
    blocks: list[str]    # 印に対応するコードの囲み
    tail: str            # 末尾にあったコードの囲み


def prepare_chunk(source: str) -> Prepared | None:
    """頼む前の準備。訳すものが無ければ None。

    かたまりの先頭・末尾にあるコードの囲みは、頼む本文から外す
    （先頭に印があると、その印だけ落として返されることが多いため）。
    """
    parts = _blocks(source)
    is_prose = [k == "prose" and bool(s.strip()) for k, s in parts]
    if not any(is_prose):
        return None
    first = is_prose.index(True)
    last = len(is_prose) - 1 - is_prose[::-1].index(True)
    head = "".join(s for _, s in parts[:first])
    tail = "".join(s for _, s in parts[last + 1:])
    masked, blocks = mask_code("".join(s for _, s in parts[first:last + 1]))
    return Prepared(head, masked, blocks, tail)


def finish_chunk(prepared: Prepared, reply: str) -> tuple[str | None, str | None]:
    """返ってきた訳を点検して、コードを戻す。(訳, None) か (None, 使えない理由)。"""
    out = clean_output(prepared.masked, drop_added_title(prepared.masked, reply))
    problem = chunk_problem(prepared.masked, out)
    if problem:
        return None, problem
    restored = unmask_code(out, prepared.blocks)
    if restored is None:
        return None, "コードブロックの印（<<<CODE_BLOCK_n>>>）が、もとの数・順番のまま残っていない"
    return prepared.head + restored + prepared.tail, None


def restore_code(source: str, translated: str) -> str:
    """訳の中のコードの囲みを、同じ順番の原文の囲みに差し替える（数が同じときだけ）。

    コードの中身は訳さない決まりなので、訳の側で 1 字でも変わっていたら原文に戻す。
    """
    src_code = [s for k, s in _blocks(source) if k == "code"]
    parts = _blocks(translated)
    if len(src_code) != sum(1 for k, _ in parts if k == "code"):
        return translated
    it = iter(src_code)
    out = []
    for k, s in parts:
        if k != "code":
            out.append(s)
            continue
        orig = next(it)
        # 囲みの後ろの改行の有無は、訳の側に合わせる
        if s.endswith("\n") and not orig.endswith("\n"):
            orig += "\n"
        elif not s.endswith("\n") and orig.endswith("\n"):
            orig = orig[:-1]
        out.append(orig)
    return "".join(out)


def join_chunks(chunks: list[Chunk], outputs: list[str | None]) -> str:
    """訳したもの（通すだけのものは None）を、もとの順につなぐ。"""
    assert len(chunks) == len(outputs)
    return "".join(c.text if o is None else o for c, o in zip(chunks, outputs))


# ------------------------------------------------------------
# 訳す（API）
# ------------------------------------------------------------

class TranslationFailed(Exception):
    pass


def translate_chunk(client, source: str, index: int, total: int, usage: dict | None = None, tries: int = 3) -> str:
    """1 かたまりを訳す。原文と構造が合うまで tries 回まで試す。"""
    prepared = prepare_chunk(source)
    if prepared is None:
        return source  # コードだけのかたまり。訳すものが無い
    masked = prepared.masked
    last = "?"
    base = ZH_NOTE if looks_chinese(masked) else ""
    note = base
    for _ in range(tries):
        prompt = PROMPT.format(total=total, index=index, content=masked, retry_note=note)
        with client.messages.stream(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            thinking={"type": "disabled"},
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            msg = stream.get_final_message()
        if usage is not None:
            usage["input_tokens"] = usage.get("input_tokens", 0) + msg.usage.input_tokens
            usage["output_tokens"] = usage.get("output_tokens", 0) + msg.usage.output_tokens
            usage["requests"] = usage.get("requests", 0) + 1
        if msg.stop_reason != "end_turn":
            last = f"stop_reason={msg.stop_reason}"
            if msg.stop_reason == "refusal":
                break
            continue
        text = "".join(b.text for b in msg.content if b.type == "text")
        out, problem = finish_chunk(prepared, text)
        if out is not None:
            return out
        last = problem
        note = base + RETRY_NOTE.format(problem=problem)
    raise TranslationFailed(last)


def translate_document(client, text: str, usage: dict | None = None, cache: dict | None = None) -> str:
    """本文全体を訳す。cache（原文のかたまり → 訳）を渡すと、途中からやり直せる。"""
    chunks = split_chunks(text)
    todo = [i for i, c in enumerate(chunks) if c.translate]
    outputs: list[str | None] = [None] * len(chunks)
    for n, i in enumerate(todo, 1):
        src = chunks[i].text
        if cache is not None and src in cache:
            outputs[i] = cache[src]
            continue
        outputs[i] = translate_chunk(client, src, n, len(todo), usage)
        if cache is not None:
            cache[src] = outputs[i]
    return restore_code(text, join_chunks(chunks, outputs))
