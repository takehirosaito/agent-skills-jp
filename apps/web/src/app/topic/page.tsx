import Link from "next/link";
import type { Metadata } from "next";
import { TopicIcon } from "@/components/TopicIcon";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import { JsonLd } from "@/components/JsonLd";
import { getTopicCounts } from "@/lib/meilisearch";
import { breadcrumbJsonLd, pageListJsonLd } from "@/lib/guide";
import { SITE_NAME, canonical } from "@/lib/seo";
import { TOPICS, TOPIC_GROUPS, topicsInGroup } from "@/lib/topics";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/topic";
const TITLE = "用途・ツール別に Agent Skills を探す";
const DESCRIPTION = `スライド作成、Excel、PDF、議事録、SEO、EC、コードレビュー、MCP、React、Python など、${TOPICS.length} の用途・ツールごとに Agent Skills（Claude Skills）をまとめた一覧です。`;
const CRUMBS = [{ name: "用途・ツール別", path: PATH }];

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical(PATH) },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: canonical(PATH),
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

export default async function TopicIndexPage() {
  const counts = await getTopicCounts();
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(CRUMBS),
          pageListJsonLd({
            path: PATH,
            name: TITLE,
            pages: TOPICS.map((t) => ({
              href: `/topic/${t.slug}`,
              title: `${t.label}の Agent Skills`,
            })),
          }),
        ]}
      />
      <Breadcrumbs crumbs={CRUMBS} />
      <h1 className="mb-2 mt-4 text-2xl font-bold md:text-3xl">用途・ツール別に探す</h1>
      <p className="mb-4 max-w-3xl leading-relaxed text-slate-600">
        やりたいことや、使っている技術・サービスの名前からスキルを探せます。それぞれのページには、スキル名か日本語の説明文にその語が入っているスキルを、品質スコアの高い順に載せています。
      </p>
      <nav aria-label="このページの中" className="mb-8 flex flex-wrap gap-2 text-sm">
        {TOPIC_GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-blue-400 hover:text-blue-700"
          >
            {g.label}
          </a>
        ))}
      </nav>

      {TOPIC_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="mb-10 scroll-mt-28">
          <h2 className="text-xl font-bold md:text-2xl">{g.label}</h2>
          <p className="mb-4 mt-1 text-sm text-slate-500">{g.lead}</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {topicsInGroup(g.id).map((t) => (
              <Link
                key={t.slug}
                href={`/topic/${t.slug}`}
                className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center md:h-10 md:w-10 justify-center rounded-lg bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white">
                  <TopicIcon name={t.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block break-keep text-[13px] font-bold leading-snug text-slate-900 [overflow-wrap:anywhere] md:text-base">
                    {t.label}
                  </span>
                  {counts[t.slug] ? (
                    <span className="block text-xs text-slate-500">
                      {counts[t.slug].toLocaleString()} 件
                    </span>
                  ) : null}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <p className="text-sm text-slate-600">
        分野から探すときは{" "}
        <Link href="/category" className="text-blue-700 underline">
          カテゴリ一覧
        </Link>
        、自由な語で探すときは{" "}
        <Link href="/search" className="text-blue-700 underline">
          検索
        </Link>{" "}
        を使ってください。
      </p>
    </main>
  );
}
