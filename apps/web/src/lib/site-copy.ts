// サイトに出す件数・呼び名の表記を1か所にまとめる。
//
// 決めごと:
// - 収録件数は、取れるところでは実数を出す（例「10,163 件」）。「約」「超」は付けない。
// - 件数が取れなかったとき（検索サーバーに届かなかったとき）だけ、下の決まった表記を出す。
// - ALSEL独自・EC実務スキル集の「◯選」も実数。取れなかったときは数を出さない。

/**
 * 収録件数が取れなかったときの表記。
 * 実数を上回らない数にしておくこと（2026-12-08 時点の実数は 10,163 件）。
 */
export const SKILL_COUNT_FALLBACK = "10,000 件超";

/** 収録件数の表記。「10,163 件」。取れなかったときは「10,000 件超」。 */
export function skillCountText(total: number): string {
  return total > 0 ? `${total.toLocaleString()} 件` : SKILL_COUNT_FALLBACK;
}

/** ALSEL独自・EC実務スキル集のページ名。「ALSEL独自・EC実務スキル133選」。 */
export function alselEcTitle(count: number): string {
  return count > 0
    ? `ALSEL独自・EC実務スキル${count}選`
    : "ALSEL独自・EC実務スキル集";
}
