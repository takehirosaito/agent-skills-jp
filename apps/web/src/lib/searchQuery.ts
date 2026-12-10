// 検索語の前処理。検索エンジン（Meilisearch）へ渡す前にそろえる。

/** かな・漢字 */
const JAPANESE = /[぀-ヿ㐀-鿿]/;

/**
 * 全角の英数字・全角の空白・半角カナを、ふつうの形にそろえる。
 * 「ＳＥＯ」「レビュー　返信」のように打たれても同じ結果になるように。
 */
export function normalizeQuery(query: string): string {
  return query.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/**
 * 語にかな・漢字が入っていれば、日本語として区切るよう検索エンジンに伝える。
 *
 * 伝えないと、検索エンジンが語の言語を当てにいく。「議事録」「経理」のような漢字だけの語は
 * 中国語と見なされ、日本語の説明文と区切り方が合わずに 0 件になったり、
 * 中国語の原文にだけ当たったりする。
 */
export function queryLocales(query: string): { locales?: string[] } {
  return JAPANESE.test(query) ? { locales: ["jpn"] } : {};
}
