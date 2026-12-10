// カテゴリの一覧（1ページ目と2ページ目以降で共通）。
// ページ送りは /category/<名前>/page/<番号> の形にして、検索エンジンが全スキルをたどれるようにする。
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SkillCard } from "@/components/SkillCard";
import { Pagination } from "@/components/Pagination";
import { CategoryIcon } from "@/components/TopicIcon";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import { CATEGORY_LABELS, listSkillsPaged } from "@/lib/meilisearch";
import { SITE_NAME, SITE_URL, canonical } from "@/lib/seo";
import { JOB_GUIDES, breadcrumbJsonLd } from "@/lib/guide";

export const CATEGORY_PER_PAGE = 60;

export function categoryPagePath(name: string, page: number): string {
  return page <= 1 ? `/category/${name}` : `/category/${name}/page/${page}`;
}

export async function categoryMetadata(name: string, page: number): Promise<Metadata> {
  const label = CATEGORY_LABELS[name] ?? name;
  const { total, totalPages } = await listSkillsPaged({
    category: name,
    page: 1,
    perPage: CATEGORY_PER_PAGE,
  });
  const countStr = total.toLocaleString();
  const pageNote = page > 1 ? `（${page}ページ目）` : "";
  const title = `${label}の Agent Skills 一覧${pageNote}`;
  const description =
    page > 1
      ? `${label}の Agent Skills ${countStr} 件の一覧（${totalPages}ページ中の${page}ページ目）。日本語の説明つきで、品質スコアの高い順に並べています。`
      : `${label}の Agent Skills を ${countStr} 件収録。Claude・Claude Code・Codex などで使えるスキルを、日本語の説明つきで品質スコアの高い順に一覧できます。`;
  const url = canonical(categoryPagePath(name, page));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      locale: "ja_JP",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
    },
  };
}

export async function CategoryListing({ name, page }: { name: string; page: number }) {
  const result = await listSkillsPaged({
    category: name,
    page,
    perPage: CATEGORY_PER_PAGE,
  });
  const known = !!CATEGORY_LABELS[name];
  // 知らないカテゴリ名、または存在しないページ番号は 404
  if (!known && result.total === 0) notFound();
  if (page > 1 && result.hits.length === 0) notFound();

  const label = CATEGORY_LABELS[name] ?? name;
  const path = categoryPagePath(name, page);
  const url = canonical(path);
  // このカテゴリに関係する職種別ページ
  const jobs = JOB_GUIDES.filter((j) => j.relatedCategories.includes(name));
  const crumbs = [
    { name: "カテゴリ一覧", path: "/category" },
    { name: label, path: `/category/${name}` },
    ...(page > 1 ? [{ name: `${page}ページ目`, path }] : []),
  ];
  const offset = (page - 1) * CATEGORY_PER_PAGE;

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: `${label}の Agent Skills 一覧`,
    description: `${label}に関する Agent Skills の一覧。`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    inLanguage: "ja",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: result.total,
      itemListElement: result.hits.slice(0, 30).map((s, i) => ({
        "@type": "ListItem",
        position: offset + i + 1,
        url: canonical(`/skill/${s.slug}`),
        name: s.name,
      })),
    },
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <JsonLd data={[breadcrumbJsonLd(crumbs), collectionJsonLd]} />
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
          <CategoryIcon slug={name} className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold leading-tight md:text-3xl">
          {label}の Agent Skills 一覧
          {page > 1 && (
            <span className="ml-2 text-base font-normal text-slate-500">{page}ページ目</span>
          )}
        </h1>
      </div>
      <p className="mt-3 text-slate-600">
        全 <strong className="text-slate-900">{result.total.toLocaleString()}</strong>{" "}
        件。ALSEL独自スキルを先頭に、そのあとは品質スコアの高い順に並べています
        {result.totalPages > 1 && `（${result.totalPages}ページ中の${page}ページ目）`}。
      </p>
      <p className="mb-8 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {known && (
          <Link href={`/ranking/${name}`} className="text-blue-700 hover:underline">
            {label}のランキング（品質スコア順）→
          </Link>
        )}
        <Link
          href={`/search?category=${name}`}
          rel="nofollow"
          className="text-blue-700 hover:underline"
        >
          語で検索・並べ替え・絞り込み →
        </Link>
        {jobs.map((j) => (
          <Link
            key={j.slug}
            href={`/guide/shokushu/${j.slug}`}
            className="text-blue-700 hover:underline"
          >
            {j.label}向けのスキル →
          </Link>
        ))}
        <Link href="/topic" className="text-blue-700 hover:underline">
          用途・ツール別に探す →
        </Link>
      </p>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {result.hits.map((skill) => (
          <SkillCard key={skill.id} skill={skill} />
        ))}
      </div>

      {result.hits.length === 0 && (
        <p className="mt-10 text-center text-slate-500">
          このカテゴリにはまだスキルがありません。
        </p>
      )}

      <Pagination
        page={page}
        totalPages={result.totalPages}
        hrefFor={(p) => categoryPagePath(name, p)}
      />
    </main>
  );
}
