// 日付の表示用ヘルパ

/** "2026-06-05T00:00:00Z" → "2026年6月5日"（日本時間）。読めない値は null。 */
export function formatDateJa(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
}

/** <time dateTime> 用の "2026-06-05"（日本時間）。読めない値は null。 */
export function isoDateJst(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // sv-SE ロケールは YYYY-MM-DD で返す
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(d);
}
