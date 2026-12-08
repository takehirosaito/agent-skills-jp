// GA4 のイベント送信。
// GA は layout.tsx で @next/third-parties の <GoogleAnalytics> を使って読み込んでいるので、
// 同じ dataLayer に gtag('event', ...) の形で積む。
// GA の ID が設定されていない環境（プレビューやローカル）では何もしない。

export type AnalyticsEvent =
  /** スキルのダウンロード。variant: ja=日本語版 SKILL.md / en=英語版（原本）SKILL.md / zip=ZIP */
  | "skill_download"
  /** スキルページのインストール用コマンドをコピー */
  | "install_copy"
  /** GitHub の原本・リポジトリへのリンクをクリック */
  | "github_click"
  /** find-skills のインストール用コマンドをコピー */
  | "find_skills_install_copy";

type Params = Record<string, string | number | boolean | undefined>;

export function trackEvent(name: AnalyticsEvent, params: Params = {}): void {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: unknown[] };
  if (!Array.isArray(w.dataLayer)) return;
  // gtag() と同じく arguments オブジェクトの形で積む必要がある（配列では GA に解釈されない）
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  (function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  })("event", name, params);
}
