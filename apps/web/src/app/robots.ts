import type { MetadataRoute } from "next";

// 主要 AI クローラーは、サイトをまるごと AI エージェント向けに公開している
// 本サイトの性質上、全ページを明示的に許可する（references/ も含む）。
// ダウンロードの API（/api/）だけは外す。中身はスキルのページに全文があり、
// 巡回のたびに関数の実行と計測の費用がかかるため。
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "CCBot",
  "Meta-ExternalAgent",
];

// 人の指示を受けて、その場で取りに来るエージェント。llms.txt で案内している
// 検索・ダウンロードの API を使ってもらうため、/api/ も許可する。
const AI_USER_AGENTS = ["ChatGPT-User", "Claude-User", "Perplexity-User"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // SKILL.md 本文中の相対リンクがブラウザのベース URL から
        // /skill/references/... に誤って解決され Googlebot が 404 を踏むのを防ぐ
        disallow: ["/api/", "/skill/references/", "/skill/*/references/"],
      },
      {
        userAgent: AI_BOTS,
        allow: "/",
        disallow: ["/api/"],
      },
      {
        userAgent: AI_USER_AGENTS,
        allow: "/",
      },
    ],
    sitemap: "https://agent-skills.jp/sitemap.xml",
  };
}
