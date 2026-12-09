"""日本語訳（content_full_ja）の機械点検。

AI は使わない。文字数・見出し・かなの割合・行の繰り返しだけで判定する。
判定の基準は check() の中にある。1つでも当てはまれば「壊れている」とする。

使い方:
  python packages/pipeline/translation_check.py <skills.jsonl>          # 集計と例を表示
  python packages/pipeline/translation_check.py <skills.jsonl> --out f  # 判定結果を JSON で保存
"""
from __future__ import annotations

import collections
import json
import re
import sys

HIDDEN = ("is_template", "is_internal", "is_off_topic", "is_duplicate", "is_chinese_leak")

KANA = re.compile(r"[぀-ヿ]")
CJK = re.compile(r"[぀-ヿ一-鿿]")
HAN = re.compile(r"[一-鿿]")
HANGUL = re.compile(r"[가-힯]")
# 日本語では使わない字（簡体字・繁体字）。中国語の行を見分けるのに使う。
ZH_ONLY = frozenset(
    "这们说对发还进过应开关问题请让给从该仅须务储扫删读时个为么间见头语认识记许设计议论证试调谈课谁质贸费资赶达选遗邮"
    "针钟钥铁银错键锁镜难领颜风飞饭馆鸟龙长东车业门实两无书电气汉满灵热爱权极构标样档桥检欢毕沟济涨润灭环现疗盖监盘确"
    "础离种积窗竞笔简类粮纯线练组细终经结绕绘络统继绩续维综缓编罗脑腾节获蓝虑补规览观讯访词译详谅谢贝负贡败账货购贴赞"
    "赢趋跃转轮软载较辑输边辽迁迈运远违连迟适递逻郑释钱铺销锐闭闻闲闹阀阅队阶际阳阴阵险隐顶项顺预频颗额饮饰馈驱验骤鱼"
    "鸡齐齿龄亿仓优传伤价众养军农决净减凤击创别办劝动华卫历压变吓听员吗园围场坏处备复够妈导层岁币师带帮广库张强归录彻"
    "总悬惯惊愿戏战户护报择拟拥换损摄扩抢执扑挂挥捡搁撑敌显晓术杀图团块单卖奖"
    "這們說對發關應還來會學體國實點麼樣經與單從讓轉變數產處據裡邊圖檔寫讀擇聽歡廣價灣當參區獨壓驗總繼續權檢"
)
FENCE = re.compile(r"^\s*(```|~~~)")
HEADING = re.compile(r"^#{1,6}\s+\S")
FRONTMATTER = re.compile(r"\A\s*---\s*\n.*?\n---\s*\n", re.S)

# 訳の出だしに混ざる、AI の前置き・断り書き
PREAMBLE = re.compile(
    r"\A\s*(以下(は|が|に).{0,40}(翻訳|日本語訳|訳文)|翻訳(結果|は以下)|Here is|Here's|I (cannot|can't|am unable)|"
    r"申し訳(ありません|ございません)|翻訳(できません|することができません))",
    re.I,
)


WRAPPER = re.compile(r"\A```(?:markdown|md)?\s*\n(.*?)\n```\s*\Z", re.S)
LOOSE_FRONTMATTER = re.compile(r"\A(?:[A-Za-z_][\w-]*\s*:[^\n]*\n)+\s*\n+")


def strip_wrapper(text: str) -> str:
    """訳の全体が ```markdown ... ``` で囲まれていることがある。サイトの表示と同じように外す。"""
    t = text.strip()
    m = WRAPPER.match(t)
    return m.group(1) if m else t


def strip_frontmatter(text: str) -> str:
    """冒頭の frontmatter を外す（--- が落ちて name: から始まる形も）。サイトの表示と同じ処理。"""
    t = FRONTMATTER.sub("", text, count=1)
    return LOOSE_FRONTMATTER.sub("", t, count=1)


def prose_lines(text: str) -> list[str]:
    """コードブロックの外にある、中身のある行だけを返す。"""
    out, in_code = [], False
    for line in text.splitlines():
        if FENCE.match(line):
            in_code = not in_code
            continue
        if in_code:
            continue
        t = line.strip()
        if t:
            out.append(t)
    return out


def chinese_chars(line: str) -> int:
    """中国語のまま残っている行なら、その行の漢字の数を返す（日本語の行なら 0）。

    かなが 1 字でもあれば日本語の行とみなす（文中に中国語の語を引用しているだけ）。
    かなが無い行は、日本語では使わない字が 2 字以上あれば中国語とみなす
    （漢字 12 字以下の短い行は 1 字でよい）。漢字だけの日本語の見出しや表の行は数えない。
    """
    if KANA.search(line):
        return 0
    han = len(HAN.findall(line))
    if han < 4:
        return 0
    only = sum(1 for c in line if c in ZH_ONLY)
    return han if only >= 2 or (only >= 1 and han <= 12) else 0


def korean_chars(line: str) -> int:
    """韓国語のまま残っている行なら、その行のハングルの数を返す（かなのある行は引用とみなして 0）。"""
    if KANA.search(line):
        return 0
    n = len(HANGUL.findall(line))
    return n if n >= 4 else 0


def ends_cleanly(text: str) -> bool:
    """最後の行が、文末の記号・表の行・コードブロックの終わりで終わっているか。"""
    lines = [x.strip() for x in text.strip().splitlines() if x.strip()]
    if not lines:
        return False
    last = lines[-1]
    return bool(FENCE.match(last)) or last[-1] in "。．.！？!?|"


def check(doc: dict) -> list[str]:
    """壊れている理由の一覧を返す（空なら問題なし）。"""
    en = strip_frontmatter((doc.get("content_full") or "").strip())
    ja = strip_frontmatter(strip_wrapper(doc.get("content_full_ja") or ""))
    reasons: list[str] = []
    if not ja:
        return reasons

    # 0. 原文と対応していない: 原文の本文が 100 字未満なのに、訳が 300 字以上ある
    #    （原文が別ファイルへの参照だけ、などのときに、訳が作り話になっている）
    if len(en) < 100 and len(ja) >= 300:
        return ["source_mismatch"]
    if not en:
        return reasons

    en_prose = prose_lines(en)
    ja_prose = prose_lines(ja)
    en_prose_chars = sum(len(x) for x in en_prose)
    ja_prose_chars = sum(len(x) for x in ja_prose)

    # 1. 極端に短い: 訳の文字数が原文の 45% 未満（原文が 1,500 字以上のとき）
    #    ふつうは 50〜100% に収まる（全体の 99% が 49% 以上）。
    #    45% 未満のものを抜き出して読むと、どれも文の途中で終わっていた。
    if len(en) >= 1500 and len(ja) < len(en) * 0.45:
        reasons.append("short")

    # 2. 途中で終わる
    #    a) 見出しの数が原文の 60% 未満（原文に見出しが 5 つ以上あるとき）
    en_heads = sum(1 for x in en.splitlines() if HEADING.match(x))
    ja_heads = sum(1 for x in ja.splitlines() if HEADING.match(x))
    if en_heads >= 5 and ja_heads < en_heads * 0.60:
        reasons.append("truncated_headings")
    #    a') 見出しが原文より 3 つ以上少なく（原文に 8 つ以上・訳が 85% 未満）、
    #        かつ訳の最後の行が文末の記号・表・コードブロックで終わっていない
    elif (
        en_heads >= 8
        and ja_heads <= en_heads - 3
        and ja_heads < en_heads * 0.85
        and not ends_cleanly(ja)
    ):
        reasons.append("truncated_headings")
    #    b) コードブロックが閉じていない（原文は閉じているのに、訳は ``` の数が奇数）
    en_f = sum(1 for x in en.splitlines() if FENCE.match(x))
    ja_f = sum(1 for x in ja.splitlines() if FENCE.match(x))
    if en_f % 2 == 0 and ja_f % 2 == 1:
        reasons.append("unclosed_code")

    # 3. 同じ文の繰り返し: 20 字以上の同じ行が、訳に 6 回以上あり、かつ原文での最多回数の 3 倍以上
    #    表の行（| で始まる）と、かな・漢字を含まない行（コードや設定の行）は数えない。
    def top_repeat(lines: list[str]) -> int:
        c = collections.Counter(
            x for x in lines if len(x) >= 20 and not x.startswith("|") and CJK.search(x)
        )
        return max(c.values()) if c else 0

    def top_repeat_any(lines: list[str]) -> int:
        c = collections.Counter(x for x in lines if len(x) >= 20 and not x.startswith("|"))
        return max(c.values()) if c else 0

    ja_rep, en_rep = top_repeat(ja_prose), top_repeat_any(en_prose)
    if ja_rep >= 6 and ja_rep >= max(1, en_rep) * 3:
        reasons.append("repeated")

    # 4. 未翻訳のまま: コードの外の文が 300 字以上あるのに、かな・漢字の割合が 10% 未満
    if ja_prose_chars >= 300:
        cjk = sum(len(CJK.findall(x)) for x in ja_prose)
        if cjk / ja_prose_chars < 0.10:
            reasons.append("untranslated")
    #    （原文が中国語のとき）かなが 1 字も無い = 中国語のまま
    if doc.get("language_original") == "zh" and ja_prose_chars >= 200:
        if not any(KANA.search(x) for x in ja_prose):
            reasons.append("untranslated")

    # 6. 中国語が残っている: コードの外に、中国語のままの行が合わせて 200 字以上ある
    #    （または 60 字以上で、訳の漢字全体の 15% 以上）。
    #    漢字の 6 割以上が中国語の行なら「未翻訳」、それ未満なら「一部が中国語のまま」。
    zh = sum(chinese_chars(x) for x in ja_prose)
    han = sum(len(HAN.findall(x)) for x in ja_prose)
    if zh >= 200 or (zh >= 60 and zh >= han * 0.15):
        reasons.append("untranslated" if zh >= han * 0.6 else "foreign_left")
    #    韓国語のままの行が合わせて 200 字以上ある
    if sum(korean_chars(x) for x in ja_prose) >= 200:
        reasons.append("foreign_left")

    # 5. AI の前置き・断り書きで始まっている
    if PREAMBLE.search(ja):
        reasons.append("preamble")

    return sorted(set(reasons))


# 本文をサイトに載せてよいライセンス（apps/web/src/lib/license.ts と同じ）
PERMISSIVE = frozenset({
    "MIT", "MIT-0", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "CC0-1.0", "Unlicense", "0BSD",
    "MPL-2.0", "CC-BY-4.0", "CC-BY-SA-4.0", "BlueOak-1.0.0", "WTFPL", "UPL-1.0",
})


def missing_translation(doc: dict) -> bool:
    """本文を載せてよいライセンスで、原文が日本語でないのに、日本語訳がまだ無いもの。"""
    if any(doc.get(k) for k in HIDDEN):
        return False
    if doc.get("language_original") == "ja" or doc.get("is_original"):
        return False
    if doc.get("license") not in PERMISSIVE:
        return False
    return bool((doc.get("content_full") or "").strip()) and not (doc.get("content_full_ja") or "").strip()


def is_target(doc: dict) -> bool:
    """点検の対象: サイトに出ていて、原文が日本語ではなく、日本語訳が入っているもの。"""
    if any(doc.get(k) for k in HIDDEN):
        return False
    if doc.get("language_original") == "ja" or doc.get("is_original"):
        return False
    return bool((doc.get("content_full_ja") or "").strip())


def main(argv: list[str]) -> int:
    path = argv[1]
    out_path = argv[argv.index("--out") + 1] if "--out" in argv else None
    total = targets = 0
    by_reason: collections.Counter[str] = collections.Counter()
    flagged: list[dict] = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            doc = json.loads(line)
            if any(doc.get(k) for k in HIDDEN):
                continue
            total += 1
            if not is_target(doc):
                continue
            targets += 1
            reasons = check(doc)
            if reasons:
                for r in reasons:
                    by_reason[r] += 1
                flagged.append(
                    {
                        "id": doc["id"],
                        "slug": doc["slug"],
                        "reasons": reasons,
                        "en_chars": len(doc.get("content_full") or ""),
                        "ja_chars": len(doc.get("content_full_ja") or ""),
                        "license": doc.get("license"),
                    }
                )
    print(f"サイトに出ているスキル: {total} / 点検の対象: {targets} / 壊れている: {len(flagged)}")
    for r, n in by_reason.most_common():
        print(f"  {r}: {n}")
    if out_path:
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(flagged, f, ensure_ascii=False, indent=1)
        print(f"保存: {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
