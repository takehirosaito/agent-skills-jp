import Link from "next/link";
import type { Metadata } from "next";
import { SkillCard } from "@/components/SkillCard";
import { Pagination } from "@/components/Pagination";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import {
  listSkillsPaged,
  getStats,
  isSortKey,
  CATEGORY_LABELS,
  VENDOR_GROUP_LABEL,
  VENDOR_LABELS,
  SORT_OPTIONS,
  type SortKey,
} from "@/lib/meilisearch";
import { skillCountText } from "@/lib/site-copy";
import { SITE_NAME, canonical } from "@/lib/seo";
import { breadcrumbJsonLd } from "@/lib/guide";
import { JsonLd } from "@/components/JsonLd";

const PER_PAGE = 60;

type RawParams = {
  vendor?: string | string[];
  category?: string | string[];
  page?: string | string[];
  sort?: string | string[];
};
type SearchParams = Promise<RawParams>;

type State = { vendor?: string; category?: string; sort: SortKey; page: number };

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

// 前の URL（sort=quality_score:desc など）も読めるようにする
const OLD_SORT: Record<string, SortKey> = {
  "quality_score:desc": "quality",
  "github_stars:desc": "stars",
  "last_updated:desc": "new",
};

function readState(sp: RawParams): State {
  const vendor = one(sp.vendor);
  const category = one(sp.category);
  const sortRaw = one(sp.sort);
  const sort: SortKey = isSortKey(sortRaw) ? sortRaw : (OLD_SORT[sortRaw ?? ""] ?? "quality");
  return {
    vendor: vendor && VENDOR_LABELS[vendor] ? vendor : undefined,
    category: category && CATEGORY_LABELS[category] ? category : undefined,
    sort,
    page: Math.min(1000, Math.max(1, parseInt(one(sp.page) ?? "1", 10) || 1)),
  };
}

function hrefWith(state: State, change: Partial<State>): string {
  const next = { ...state, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.vendor) params.set("vendor", next.vendor);
  if (next.category) params.set("category", next.category);
  if (next.sort !== "quality") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `/directory?${qs}` : "/directory";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const state = readState(await searchParams);
  const stats = await getStats();
  const countText = skillCountText(stats.totalSkills);
  // 絞り込み・並べ替えをしたページは登録させない。ページ送りだけのページは、それぞれを登録の対象にする
  const filtered = !!state.vendor || !!state.category || state.sort !== "quality";
  const pageNote = state.page > 1 ? `（${state.page}ページ目）` : "";
  const title = `Agent Skills 一覧｜全スキルを品質スコア順に${pageNote}`;
  const description = `Agent Skills by ALSEL に収録している全 ${countText}のスキルの一覧${pageNote}。日本語の説明つきで、品質スコア順・スター数順・新着順に並べ替えられます。`;
  const url = canonical(filtered ? "/directory" : hrefWith(state, { page: state.page }));
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: filtered ? { index: false, follow: true } : undefined,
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

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const state = readState(await searchParams);
  const result = await listSkillsPaged({
    vendor: state.vendor,
    category: state.category,
    sort: state.sort,
    page: state.page,
    perPage: PER_PAGE,
  });
  const crumbs = [{ name: "全スキル一覧", path: "/directory" }];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <h1 className="mt-4 text-2xl font-bold md:text-3xl">
        Agent Skills 一覧
        {state.page > 1 && (
          <span className="ml-2 text-base font-normal text-slate-500">
            {state.page}ページ目
          </span>
        )}
      </h1>
      <p className="mt-2 text-slate-600">
        全 <strong className="text-slate-900">{result.total.toLocaleString()}</strong> 件
        {state.vendor && <> · {VENDOR_GROUP_LABEL}: {VENDOR_LABELS[state.vendor]}</>}
        {state.category && <> · カテゴリ: {CATEGORY_LABELS[state.category]}</>}
        。ALSEL独自スキルを先頭に、そのあとは
        {SORT_OPTIONS[state.sort].label}に並べています。
      </p>

      <div className="mb-6 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-slate-500">並び順:</span>
          {(Object.keys(SORT_OPTIONS) as SortKey[]).map((k) => (
            <Link
              key={k}
              href={hrefWith(state, { sort: k })}
              rel={k === "quality" ? undefined : "nofollow"}
              aria-current={state.sort === k ? "true" : undefined}
              className={`rounded-full border px-3 py-1 ${
                state.sort === k
                  ? "border-slate-900 bg-slate-900 font-bold text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {SORT_OPTIONS[k].label}
            </Link>
          ))}
        </div>
        <Link href="/search" className="text-blue-700 hover:underline">
          語で検索・絞り込み →
        </Link>
        <Link href="/category" className="text-blue-700 hover:underline">
          カテゴリから探す →
        </Link>
        <Link href="/topic" className="text-blue-700 hover:underline">
          用途・ツール別に探す →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {result.hits.map((skill) => (
          <SkillCard key={skill.id} skill={skill} showDate={state.sort === "new"} />
        ))}
      </div>

      {result.hits.length === 0 && (
        <p className="mt-10 text-center text-slate-500">該当するスキルがありません。</p>
      )}

      <Pagination
        page={state.page}
        totalPages={result.totalPages}
        hrefFor={(p) => hrefWith(state, { page: p })}
      />
    </main>
  );
}
