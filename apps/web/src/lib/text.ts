// 説明文（description_ja）から、題・要約を機械的に作るヘルパ。
// AI は使わない。句読点の位置で切るだけ。

const CREDIT_MARK = "【ALSEL独自スキル】";

/** 独自スキルの description 末尾に付くクレジット文を取り除く */
export function stripCredit(desc: string): string {
  const i = desc.indexOf(CREDIT_MARK);
  return (i >= 0 ? desc.slice(0, i) : desc).trim();
}

/** 改行・連続する空白を1つの空白にまとめる */
export function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}
