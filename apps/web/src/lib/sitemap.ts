import type { MetadataRoute } from "next";
import {
  CATEGORY_LABELS,
  getLatestUpdateByCategory,
  getStats,
  listSkillUrls,
} from "@/lib/meilisearch";
import { SITE_URL } from "@/lib/seo";
import { GUIDE_LINKS, JOB_GUIDES } from "@/lib/guide";
import { TOPICS } from "@/lib/topics";

// sitemap.xml の中身を作る。配信は app/sitemap.xml/route.ts。

// lastModified の方針:
// - 分かっている日付だけを出す。分からないものは省く（生成時刻で埋めない）。
// - データで中身が変わるページ（トップ・一覧・新着・カテゴリ）は、収録スキルの最新の更新日。
// - 個別スキルは、そのスキルの更新日（last_updated）。入っていなければ省く。
// - 文章だけのページ（About・規約など）は省く。

function toDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** スキルの一覧が取れなかったときに投げる。配信側は 503 を返し、欠けた sitemap を配らない。 */
export class SitemapSkillsUnavailable extends Error {}

export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const [stats, latestByCategory] = await Promise.all([
    getStats(),
    getLatestUpdateByCategory().catch(() => ({}) as Record<string, string | null>),
  ]);
  const latest = toDate(stats.lastUpdated);

  // データで中身が変わるページ
  const dataPages: MetadataRoute.Sitemap = [
    { path: "", priority: 1.0 },
    { path: "/directory", priority: 0.7 },
    { path: "/category", priority: 0.7 },
    { path: "/topic", priority: 0.7 },
    { path: "/new", priority: 0.7 },
    { path: "/new/all", priority: 0.6 },
    { path: "/alsel-ec-skills", priority: 0.7 },
  ].map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "daily" as const,
    priority,
    ...(latest ? { lastModified: latest } : {}),
  }));

  // 文章だけのページ（更新日を持たないので lastModified は出さない）
  const textPages: MetadataRoute.Sitemap = [
    "/find-skills",
    "/why",
    "/about",
    "/submit",
    "/reports/launch",
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // まとめ・ランキング（一覧の中身は収録データで変わる）
  const guideUrls: MetadataRoute.Sitemap = [
    ...GUIDE_LINKS.map((g) => g.href),
    "/guide",
    ...JOB_GUIDES.map((j) => `/guide/shokushu/${j.slug}`),
    ...Object.keys(CATEGORY_LABELS).map((slug) => `/ranking/${slug}`),
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
    ...(latest ? { lastModified: latest } : {}),
  }));

  // 用途・ツール別のページ（一覧の中身は収録データで変わる）
  const topicUrls: MetadataRoute.Sitemap = TOPICS.map((t) => ({
    url: `${SITE_URL}/topic/${t.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
    ...(latest ? { lastModified: latest } : {}),
  }));

  // カテゴリページ
  const categoryUrls: MetadataRoute.Sitemap = Object.keys(CATEGORY_LABELS).map(
    (slug) => {
      const lm = toDate(latestByCategory[slug]);
      return {
        url: `${SITE_URL}/category/${slug}`,
        changeFrequency: "daily" as const,
        priority: 0.6,
        ...(lm ? { lastModified: lm } : {}),
      };
    },
  );

  // 個別スキルページ
  // 取得に失敗したときに、スキル抜きの sitemap を配ると、検索エンジンに
  // 「スキルのページが無くなった」と伝わってしまう。失敗は失敗として上に返す。
  let skills: Awaited<ReturnType<typeof listSkillUrls>>;
  try {
    skills = await listSkillUrls();
  } catch (e) {
    throw new SitemapSkillsUnavailable(String(e));
  }
  const skillUrls: MetadataRoute.Sitemap = skills.map((s) => {
    const lm = toDate(s.last_updated);
    return {
      url: `${SITE_URL}/skill/${s.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
      ...(lm ? { lastModified: lm } : {}),
    };
  });

  return [
    ...dataPages,
    ...textPages,
    ...guideUrls,
    ...topicUrls,
    ...categoryUrls,
    ...skillUrls,
  ];
}
