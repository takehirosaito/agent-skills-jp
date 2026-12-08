// GET /sitemap.xml
//
// Next.js の app/sitemap.ts（専用ファイル）で作ると、Vercel 上では最初の 1 回の結果が
// 配られ続け、revalidate を指定しても作り直されなかった（実測）。
// そこで普通のルートとして作り、CDN に「1 時間は使い回す」と伝える。

import { buildSitemap } from "@/lib/sitemap";

// 毎回サーバーで作る（ビルド時に固定しない）。使い回しは下の Cache-Control で CDN に任せる。
export const dynamic = "force-dynamic";

// CDN で使い回す秒数。スキルの追加・削除は、遅くともこの時間で反映される。
const CDN_SECONDS = 3600;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  let entries;
  try {
    entries = await buildSitemap();
  } catch {
    // 作れなかったときは、欠けた sitemap を配らずに「あとでもう一度」と返す
    return new Response("sitemap is temporarily unavailable\n", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "600",
      },
    });
  }

  const body = entries
    .map((e) => {
      const lastmod =
        e.lastModified instanceof Date
          ? e.lastModified.toISOString()
          : e.lastModified;
      return [
        "<url>",
        `<loc>${esc(e.url)}</loc>`,
        ...(lastmod ? [`<lastmod>${esc(lastmod)}</lastmod>`] : []),
        ...(e.changeFrequency
          ? [`<changefreq>${e.changeFrequency}</changefreq>`]
          : []),
        ...(e.priority !== undefined ? [`<priority>${e.priority}</priority>`] : []),
        "</url>",
      ].join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // ブラウザには持たせず、CDN で 1 時間使い回す。期限が切れたら、
      // 古いものを返しながら裏で作り直す。
      "Cache-Control": `public, max-age=0, s-maxage=${CDN_SECONDS}, stale-while-revalidate=86400`,
    },
  });
}
