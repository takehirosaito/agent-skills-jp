// 検索結果を、こちらで確かめて並べ直す。
//
// 検索エンジン（Meilisearch）の結果をそのまま出すと、関係のないスキルが混ざる。
// - 「1〜2 文字違い」も当てる設定が効きすぎる。漢字 2 文字の「経理」で「経済」に、
//   「makeshop」で「meshopt」に当たる。
// - カタカナの語が途中で切られ、「インスタ」で「プラグイン」に当たる。
// - ALSEL 独自スキルの説明文の末尾にある案内書き（「※楽天の商品名SEOは別スキル `rakuten-seo`」）に当たり、
//   「楽天seo」「makeshop」で、他のモール・カートのスキルが出る。
// そこで、検索エンジンの結果を候補として受け取り、語が実際に入っているものだけを残して、
// スキル名・題・説明文の冒頭に語があるものを上に並べる。

import { normalizeQuery } from "./searchQuery";
import { SEARCH_SYNONYMS } from "./searchSynonyms";

const KATAKANA_CHAR = /[ァ-ヺー-ヿ]/;
const KATAKANA_ONLY = /^[ァ-ヺー-ヿ]+$/;
const LATIN_ONLY = /^[a-z0-9][a-z0-9.+#&/_-]*$/;
const FOUR_KANJI = /^[㐀-鿿]{4}$/;
const HAS_LETTER = /[\p{L}\p{N}]/u;
/** 英数字の並び / カタカナの並び / それ以外（漢字・ひらがな など） */
const RUNS = /[a-z][a-z0-9.+#&_-]*|[ァ-ヺー-ヿ]+|[^a-zァ-ヺー-ヿ]+/g;

const MAX_PARTS = 8;

/** 照らし合わせる前に、文字の形と大文字・小文字をそろえる */
function fold(text: string | null | undefined): string {
  return (text ?? "").normalize("NFKC").toLowerCase();
}

/**
 * 検索語を、照らし合わせる単位に分ける。
 * 空白で分け、さらに文字の種類の変わり目で分ける（「楽天seo」→ 楽天 / seo、「商品ページ」→ 商品 / ページ）。
 * 漢字とひらがなは分けない（「問い合わせ」「売り上げ」はそのまま）。
 */
export function splitQueryParts(query: string): string[] {
  const parts: string[] = [];
  for (const word of fold(normalizeQuery(query)).split(" ")) {
    for (const run of word.match(RUNS) ?? []) {
      const part = run.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "");
      if (part && HAS_LETTER.test(part) && !parts.includes(part)) parts.push(part);
    }
  }
  return parts.slice(0, MAX_PARTS);
}

/**
 * 検索エンジンに渡す語の並び。
 * カタカナの語は引用符で囲み、その語そのものだけを探させる。囲まないと、語の頭が同じ別の語
 * （「インスタ」で「インスタンス」）や、1 文字違いの語にも当たる。
 * ただし引用符で囲むと同じ意味の語（「エクセル」→ excel）が効かなくなるので、同じ意味の語がある語は囲まない。
 */
export function engineQuery(parts: string[]): string {
  return parts
    .map((part) => (KATAKANA_ONLY.test(part) && !SEARCH_SYNONYMS[part] ? `"${part}"` : part))
    .join(" ");
}

/**
 * 語が文章のどこにあるか（無ければ -1）。text は fold 済みのもの。
 * - 英数字の語: 単語として入っているときだけ（"seo" は "geo-seo" の seo に当て、"seoul" には当てない。
 *   "lp" は "help" に当てない。"excel" は "excellence" に当てない）。4 文字以上の語は、語尾の s / ed / ing / er を許す。
 * - カタカナの語: カタカナの並びの頭にあるか、3 文字以上の別の語の後ろに付いた形だけ
 *   （「ログ」は「ブログ」「カタログ」に当てず、「アクセスログ」には当てる）。
 * - それ以外: 文字の並びがそのまま入っていれば一致。
 */
export function findPart(part: string, text: string): number {
  if (!part || !text) return -1;
  if (LATIN_ONLY.test(part)) {
    const escaped = part.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
    const plural = part.length > 3 ? "(?:s|es|ed|ing|er|ers)?" : "";
    return text.search(new RegExp(`(?<![a-z0-9])${escaped}${plural}(?![a-z0-9])`));
  }
  if (KATAKANA_ONLY.test(part)) {
    for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
      let start = at;
      while (start > 0 && KATAKANA_CHAR.test(text[start - 1])) start--;
      const before = at - start;
      if (before === 0 || before >= 3) return at;
    }
    return -1;
  }
  return text.indexOf(part);
}

/**
 * 説明文のうち、そのスキル自身の説明にあたる部分。
 * ALSEL 独自スキルの説明文は、末尾に「※◯◯は別スキル `xxx`」という案内書きが付く。
 * そこに出てくる語は他のスキルの話なので、照らし合わせる対象から外す。
 */
export function ownDescription(description: string | null | undefined): string {
  const text = description ?? "";
  const at = text.indexOf("※");
  if (at < 0) return text;
  const note = text.slice(at);
  // 「別スキル `xxx`」のほか、「◯◯は別」「別カート」「対象外」という書き方もある
  return /別|対象外|`/.test(note) ? text.slice(0, at) : text;
}

export type RankableSkill = {
  name?: string | null;
  slug?: string | null;
  title_ja?: string | null;
  description_ja?: string | null;
  description_original?: string | null;
  author?: string | null;
};

type Folded = { name: string; title: string; body: string; original: string; author: string };

function bodyScore(at: number): number {
  return at < 0 ? 0 : at < 40 ? 6 : at < 120 ? 4 : 2;
}

function partScore(part: string, skill: Folded, allowHalves = true): number {
  let best = 0;
  const variants = [part, ...(SEARCH_SYNONYMS[part] ?? [])];
  variants.forEach((variant, i) => {
    // 同じ意味の別の語で当たったものは、語そのもので当たったものより少し下げる
    const weight = i === 0 ? 1 : 0.85;
    if (findPart(variant, skill.name) >= 0) best = Math.max(best, 10 * weight);
    if (findPart(variant, skill.title) >= 0) best = Math.max(best, 8 * weight);
    best = Math.max(best, bodyScore(findPart(variant, skill.body)) * weight);
    // 英数字の語は、原文（英語の説明文）と作者名も見る。日本語の説明文では訳されて消えていることがある
    if (LATIN_ONLY.test(variant)) {
      best = Math.max(best, bodyScore(findPart(variant, skill.original)) * weight * 0.75);
      if (findPart(variant, skill.author) >= 0) best = Math.max(best, 2 * weight);
    }
  });
  // 漢字 4 文字の語（「画像生成」「売上分析」）は、2 文字ずつに分けて両方あれば、弱い一致として拾う
  if (best === 0 && allowHalves && FOUR_KANJI.test(part)) {
    const head = partScore(part.slice(0, 2), skill, false);
    const tail = partScore(part.slice(2), skill, false);
    if (head > 0 && tail > 0) best = 0.5 * Math.min(head, tail);
  }
  return best;
}

/**
 * 語の当たり具合の点数。分けた語のどれか 1 つでも入っていなければ 0（結果から外す）。
 * スキル名 > 題の一言説明 > 説明文の冒頭 > 説明文の後ろ > 作者名、の順に高い。
 */
export function relevanceScore(parts: string[], skill: RankableSkill): number {
  if (parts.length === 0) return 0;
  const folded: Folded = {
    name: fold(`${skill.name ?? ""} ${skill.slug ?? ""}`),
    title: fold(skill.title_ja),
    body: fold(ownDescription(skill.description_ja)),
    original: fold(ownDescription(skill.description_original)),
    author: fold(skill.author),
  };
  let total = 0;
  for (const part of parts) {
    const score = partScore(part, folded);
    if (score === 0) return 0;
    total += score;
  }
  return total;
}
