import Link from "next/link";
import type { Metadata } from "next";
import { SlidersHorizontal, X } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { SkillCard } from "@/components/SkillCard";
import { Pagination } from "@/components/Pagination";
import {
  searchSkillsAdvanced,
  isSortKey,
  CATEGORY_LABELS,
  VENDOR_GROUP_LABEL,
  VENDOR_LABELS,
  VENDOR_NOTE,
  SORT_OPTIONS,
  SEARCH_SORT_CAP,
  type SearchSort,
} from "@/lib/meilisearch";
import { SITE_NAME, canonical } from "@/lib/seo";
import { HOME_TOPIC_SLUGS, getTopic } from "@/lib/topics";

const PER_PAGE = 30;

type RawParams = {
  q?: string | string[];
  vendor?: string | string[];
  category?: string | string[];
  open?: string | string[];
  original?: string | string[];
  sort?: string | string[];
  page?: string | string[];
};
type SearchParams = Promise<RawParams>;

/** URL の値を、この画面で使う形にそろえる（知らない値は捨てる） */
type State = {
  q: string;
  category?: string;
  vendor?: string;
  open: boolean;
  original: boolean;
  sort: SearchSort;
  page: number;
};

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function readState(sp: RawParams): State {
  const q = (one(sp.q) ?? "").trim().slice(0, 100);
  const category = one(sp.category);
  const vendor = one(sp.vendor);
  const sortRaw = one(sp.sort);
  const sort: SearchSort = isSortKey(sortRaw) ? sortRaw : q ? "relevance" : "quality";
  const page = Math.min(1000, Math.max(1, parseInt(one(sp.page) ?? "1", 10) || 1));
  return {
    q,
    category: category && CATEGORY_LABELS[category] ? category : undefined,
    vendor: vendor && VENDOR_LABELS[vendor] ? vendor : undefined,
    open: one(sp.open) === "1",
    original: one(sp.original) === "1",
    sort,
    page,
  };
}

/** いまの条件から一部だけ変えた URL を作る。条件を変えたらページは1に戻す。 */
function hrefWith(state: State, change: Partial<State>): string {
  const next = { ...state, page: 1, ...change };
  const defaultSort: SearchSort = next.q ? "relevance" : "quality";
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.vendor) params.set("vendor", next.vendor);
  if (next.open) params.set("open", "1");
  if (next.original) params.set("original", "1");
  if (next.sort !== defaultSort) params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const state = readState(await searchParams);
  const hasCondition =
    !!state.q ||
    !!state.category ||
    !!state.vendor ||
    state.open ||
    state.original ||
    state.page > 1 ||
    state.sort !== "quality";
  const title = state.q ? `「${state.q}」の検索結果` : "スキルを検索・絞り込み";
  const description = state.q
    ? `「${state.q}」を含む Agent Skills を Agent Skills by ALSEL から検索した結果一覧。`
    : "Agent Skills を日本語で検索。カテゴリ・想定ツール・ライセンスで絞り込み、品質スコア順・スター数順・新着順に並べ替えられます。";
  // 条件の組み合わせで似たページが大量にできるので、canonical は /search にそろえ、
  // 条件つきのページは検索エンジンに登録させない（リンクはたどらせる）
  const url = canonical("/search");
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: hasCondition ? { index: false, follow: true } : undefined,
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

function FilterLink({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      rel="nofollow"
      aria-current={active ? "true" : undefined}
      className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm ${
        active
          ? "bg-blue-600 font-bold text-white"
          : "text-slate-700 hover:bg-slate-100"
      }`}
    >
      <span className="min-w-0 truncate">{label}</span>
      {count !== undefined && (
        <span className={`shrink-0 text-xs ${active ? "text-blue-100" : "text-slate-400"}`}>
          {count.toLocaleString()}
        </span>
      )}
    </Link>
  );
}

function FilterPanel({
  state,
  facets,
}: {
  state: State;
  facets: { category: Record<string, number>; vendor: Record<string, number> };
}) {
  const categories = Object.entries(facets.category).sort((a, b) => b[1] - a[1]);
  const vendors = Object.entries(facets.vendor).sort((a, b) => b[1] - a[1]);
  const groupTitle = "mb-1 px-3 text-xs font-bold tracking-wide text-slate-500";
  return (
    <div className="space-y-6">
      <div>
        <p className={groupTitle}>カテゴリ</p>
        <FilterLink
          href={hrefWith(state, { category: undefined })}
          active={!state.category}
          label="すべて"
        />
        {categories.map(([slug, n]) => (
          <FilterLink
            key={slug}
            href={hrefWith(state, { category: state.category === slug ? undefined : slug })}
            active={state.category === slug}
            label={CATEGORY_LABELS[slug] ?? slug}
            count={n}
          />
        ))}
      </div>
      <div>
        <p className={groupTitle} title={VENDOR_NOTE}>{VENDOR_GROUP_LABEL}</p>
        <FilterLink
          href={hrefWith(state, { vendor: undefined })}
          active={!state.vendor}
          label="すべて"
        />
        {vendors.map(([slug, n]) => (
          <FilterLink
            key={slug}
            href={hrefWith(state, { vendor: state.vendor === slug ? undefined : slug })}
            active={state.vendor === slug}
            label={VENDOR_LABELS[slug] ?? slug}
            count={n}
          />
        ))}
      </div>
      <div>
        <p className={groupTitle}>条件</p>
        <FilterLink
          href={hrefWith(state, { open: !state.open })}
          active={state.open}
          label="本文を読める・ダウンロードできる"
        />
        <FilterLink
          href={hrefWith(state, { original: !state.original })}
          active={state.original}
          label="ALSEL独自スキル"
        />
        <p className="mt-2 px-3 text-xs leading-relaxed text-slate-500">
          「本文を読める」は、ライセンスが MIT・Apache-2.0 などのスキルです。
        </p>
      </div>
    </div>
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const state = readState(await searchParams);
  const result = await searchSkillsAdvanced(state.q, {
    category: state.category,
    vendor: state.vendor,
    openOnly: state.open,
    originalOnly: state.original,
    sort: state.sort,
    page: state.page,
    perPage: PER_PAGE,
  });

  const sortChoices: { key: SearchSort; label: string }[] = [
    ...(state.q ? [{ key: "relevance" as const, label: "関連度順" }] : []),
    { key: "quality", label: SORT_OPTIONS.quality.label },
    { key: "stars", label: SORT_OPTIONS.stars.label },
    { key: "new", label: SORT_OPTIONS.new.label },
  ];

  const chips: { label: string; href: string }[] = [];
  if (state.category) {
    chips.push({
      label: `カテゴリ: ${CATEGORY_LABELS[state.category]}`,
      href: hrefWith(state, { category: undefined }),
    });
  }
  if (state.vendor) {
    chips.push({
      label: `${VENDOR_GROUP_LABEL}: ${VENDOR_LABELS[state.vendor]}`,
      href: hrefWith(state, { vendor: undefined }),
    });
  }
  if (state.open) {
    chips.push({ label: "本文を読める", href: hrefWith(state, { open: false }) });
  }
  if (state.original) {
    chips.push({ label: "ALSEL独自", href: hrefWith(state, { original: false }) });
  }

  const from = result.total === 0 ? 0 : (state.page - 1) * PER_PAGE + 1;
  const to = Math.min(result.total, state.page * PER_PAGE);
  const suggestTopics = HOME_TOPIC_SLUGS.slice(0, 8)
    .map((s) => getTopic(s))
    .filter((t): t is NonNullable<typeof t> => !!t);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 md:px-6">
      <h1 className="mb-4 text-2xl font-bold">
        {state.q ? `「${state.q}」の検索結果` : "スキルを検索・絞り込み"}
      </h1>
      <SearchBar initial={state.q} size="sm" />

      <div className="mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        {/* 絞り込み: 広い画面では左に常に出す。狭い画面では折りたたむ */}
        <aside className="hidden lg:block">
          <FilterPanel state={state} facets={result.facets} />
        </aside>

        <div className="min-w-0">
          <details className="mb-4 rounded-xl border border-slate-200 bg-white lg:hidden">
            <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-bold text-slate-800">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              絞り込み（カテゴリ・想定ツール・条件）
              {chips.length > 0 && (
                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">
                  {chips.length}
                </span>
              )}
            </summary>
            <div className="border-t border-slate-200 p-3">
              <FilterPanel state={state} facets={result.facets} />
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="text-sm text-slate-600">
              <strong className="text-base text-slate-900">
                {result.total.toLocaleString()}
              </strong>{" "}
              件
              {result.total > 0 && (
                <span className="ml-2 text-slate-500">
                  （{from.toLocaleString()}〜{to.toLocaleString()} 件目）
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="mr-1 text-slate-500">並び順:</span>
              {sortChoices.map((c) => (
                <Link
                  key={c.key}
                  href={hrefWith(state, { sort: c.key })}
                  rel="nofollow"
                  aria-current={state.sort === c.key ? "true" : undefined}
                  className={`rounded-full border px-3 py-1 ${
                    state.sort === c.key
                      ? "border-slate-900 bg-slate-900 font-bold text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              {chips.map((c) => (
                <Link
                  key={c.label}
                  href={c.href}
                  rel="nofollow"
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-blue-800 hover:bg-blue-100"
                  aria-label={`${c.label} の絞り込みを外す`}
                >
                  {c.label}
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
              <Link
                href={hrefWith(state, {
                  category: undefined,
                  vendor: undefined,
                  open: false,
                  original: false,
                })}
                rel="nofollow"
                className="text-blue-700 hover:underline"
              >
                絞り込みをすべて外す
              </Link>
            </div>
          )}

          {result.capped && (
            <p className="mt-3 text-xs text-slate-500">
              並べ替えは、関連度の高い上位 {SEARCH_SORT_CAP.toLocaleString()} 件の中で行っています。
            </p>
          )}

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {result.hits.map((skill) => (
              <SkillCard key={skill.id} skill={skill} showDate={state.sort === "new"} />
            ))}
          </div>

          {result.hits.length === 0 && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm leading-relaxed text-slate-700">
              <p className="font-bold text-slate-900">該当するスキルが見つかりませんでした。</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>語を短くする、英語の名前（例: PDF、Excel、React）でも試す</li>
                {chips.length > 0 && <li>絞り込みを外す</li>}
                <li>下の用途から探す</li>
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {suggestTopics.map((t) => (
                  <Link
                    key={t.slug}
                    href={`/topic/${t.slug}`}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1 hover:border-blue-400 hover:text-blue-700"
                  >
                    {t.label}
                  </Link>
                ))}
                <Link href="/topic" className="px-2 py-1 text-blue-700 hover:underline">
                  用途・ツール別をすべて見る →
                </Link>
              </div>
            </div>
          )}

          <Pagination
            page={state.page}
            totalPages={result.totalPages}
            hrefFor={(p) => hrefWith(state, { page: p })}
          />
        </div>
      </div>
    </main>
  );
}
