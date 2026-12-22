// ダウンロードを数えるかどうかの判定（Vercel Analytics の skill_download 用）。
//
// サーバー側の track() は、来たリクエストをそのまま 1 件と数え、1 件ごとに課金される。
// クローラーがダウンロードの API を片っ端から開くため、件数がページ閲覧を大きく上回っていた。
// ボットを除いて、人と AI エージェントの分だけを数える。
// ファイルの配布そのものは誰に対しても止めない（数えないだけ）。

// 人の指示で動くエージェント。User-Agent に案内用の URL（…/bot）が入ることがあるので、
// クローラーの判定より先に見る。
const USER_AGENT_UA = /(?:chatgpt|claude|perplexity|mistralai)-user/i;

// クローラー・監視・プレビュー取得など
const CRAWLER_UA =
  /bot\b|bot\/|crawl|spider|slurp|scrapy|headless|phantomjs|puppeteer|playwright|googleother|google-inspectiontool|google-extended|meta-(?:externalagent|externalfetcher|webindexer)|facebookexternalhit|bytespider|ia_archiver|lighthouse|pingdom|uptime|monitor/i;

/**
 * 数えるもの:
 *   - サイトのボタンを押した人（ブラウザ）
 *   - curl や CLI、AI エージェントからの取得（Mozilla を名乗らないもの）
 * 数えないもの:
 *   - 名乗っているクローラー、User-Agent が空のもの
 *   - ブラウザを名乗っているのに、ブラウザが必ず付けるヘッダーが無いもの（なりすまし）
 */
export function shouldCountDownload(headers: Headers): boolean {
  const ua = headers.get("user-agent")?.trim() ?? "";
  if (USER_AGENT_UA.test(ua)) return true;
  if (!ua || CRAWLER_UA.test(ua)) return false;
  if (!/^mozilla\//i.test(ua)) return true;
  if (headers.has("sec-fetch-site")) return true;
  // Sec-Fetch-* を付けない古い Safari は、サイト内からの遷移かどうかで見る
  return /^https:\/\/agent-skills\.jp\//.test(headers.get("referer") ?? "");
}
