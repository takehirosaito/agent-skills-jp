// GET /feed.xml — ALSEL独自スキルの新着 RSS 2.0

import { getNewSkills } from "@/lib/meilisearch";
import { SITE_NAME, SITE_URL, canonical } from "@/lib/seo";
import { stripCredit } from "@/lib/text";

export const revalidate = 3600;

const FEED_ITEMS = 50;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // XML 1.0 で使えない制御文字を落とす
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

export async function GET() {
  const skills = await getNewSkills({ scope: "original", limit: FEED_ITEMS });
  const newest = skills[0]?.last_updated ?? null;

  const items = skills
    .map((s) => {
      const url = canonical(`/skill/${s.slug}`);
      const desc = stripCredit(s.description_ja || s.description_original || "");
      return `    <item>
      <title>${esc(s.name)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>
      <pubDate>${new Date(s.last_updated as string).toUTCString()}</pubDate>
      <description>${esc(desc)}</description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${SITE_NAME}｜ALSEL独自スキルの新着`)}</title>
    <link>${esc(canonical("/new"))}</link>
    <atom:link href="${esc(canonical("/feed.xml"))}" rel="self" type="application/rss+xml" />
    <description>${esc("株式会社ALSELが作成した Agent Skills の新着。更新日の新しい順。")}</description>
    <language>ja</language>${
      newest
        ? `\n    <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>`
        : ""
    }
    <image>
      <url>${esc(`${SITE_URL}/logo.png`)}</url>
      <title>${esc(`${SITE_NAME}｜ALSEL独自スキルの新着`)}</title>
      <link>${esc(canonical("/new"))}</link>
    </image>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
