import Link from "next/link";
import type { Metadata } from "next";
import { CategoryIcon } from "@/components/TopicIcon";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import { CATEGORY_LABELS, getCategories } from "@/lib/meilisearch";
import { SITE_NAME, canonical } from "@/lib/seo";
import { breadcrumbJsonLd } from "@/lib/guide";
import { JsonLd } from "@/components/JsonLd";

export const revalidate = 3600;

// カテゴリ数は定義から数える（手で書いた数が実際とずれないように）
const CATEGORY_COUNT = Object.keys(CATEGORY_LABELS).length;
const TITLE = "Agent Skills のカテゴリ一覧";
const DESCRIPTION = `Agent Skills を ${CATEGORY_COUNT} カテゴリで分類。LLM・AI開発、ソフトウェア開発、データ分析、EC・マーケティング、デザイン、DevOps など、分野別に Agent Skills を探せます。`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical("/category") },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: canonical("/category"),
    siteName: SITE_NAME,
    type: "website",
    locale: "ja_JP",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
  },
};

export default async function CategoryIndexPage() {
  const categories = await getCategories();
  const sorted = [...categories].sort((a, b) => b.count - a.count);
  const total = sorted.reduce((sum, c) => sum + c.count, 0);
  const crumbs = [{ name: "カテゴリ一覧", path: "/category" }];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <h1 className="mb-2 mt-4 text-2xl font-bold md:text-3xl">カテゴリ一覧</h1>
      <p className="mb-8 text-slate-600">
        全 <strong>{total.toLocaleString()}</strong> 件のスキルを{" "}
        <strong>{sorted.length}</strong> カテゴリに自動分類しています。用途やツールの名前から探すときは{" "}
        <Link href="/topic" className="text-blue-700 underline">
          用途・ツール別
        </Link>{" "}
        も使えます。
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((cat) => (
          <Link
            key={cat.slug}
            href={`/category/${cat.slug}`}
            className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white">
              <CategoryIcon slug={cat.slug} className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-snug text-slate-900">
                {cat.name}
              </span>
              <span className="block text-sm text-slate-500">
                {cat.count.toLocaleString()} 件
              </span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
