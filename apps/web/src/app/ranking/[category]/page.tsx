import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import {
  GuideHeader,
  GuideSection,
  OtherGuides,
  RankedSkillList,
  SelectionCriteria,
} from "@/components/guide/GuideParts";
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  getOriginalSkills,
  getRankedSkills,
  getStats,
} from "@/lib/meilisearch";
import { breadcrumbJsonLd, guideMetadata, itemListJsonLd } from "@/lib/guide";

export const revalidate = 86400;
// 定義にあるカテゴリだけ。それ以外は 404
export const dynamicParams = false;

const LIMIT = 20;
const ORIGINALS_LIMIT = 6;

type Params = Promise<{ category: string }>;

export function generateStaticParams() {
  return Object.keys(CATEGORY_LABELS).map((category) => ({ category }));
}

function texts(label: string) {
  const h1 = `${label}の Agent Skills ランキング`;
  return {
    h1,
    title: h1,
    description: `${label}の Agent Skills を、品質スコア・スター数・更新日で機械的に並べたランキングです。対象は寛容なライセンスのスキルで、選び方の基準もページに書いています。`,
  };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const label = CATEGORY_LABELS[category];
  if (!label) return {};
  const t = texts(label);
  return guideMetadata({
    path: `/ranking/${category}`,
    title: t.title,
    description: t.description,
  });
}

export default async function Page({ params }: { params: Params }) {
  const { category } = await params;
  const label = CATEGORY_LABELS[category];
  if (!label) notFound();

  const path = `/ranking/${category}`;
  const t = texts(label);
  const crumbs = [
    { name: "ランキング", path: "/ranking" },
    { name: label, path },
  ];

  const [stats, ranked, originals] = await Promise.all([
    getStats(),
    getRankedSkills({ categories: [category], limit: LIMIT }),
    getOriginalSkills({ limit: ORIGINALS_LIMIT, category }),
  ]);
  const total = stats.byCategory[category] ?? 0;

  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd({ path, name: t.h1, skills: ranked.skills }),
        ]}
      />
      <GuideHeader crumbs={crumbs} title={t.h1}>
        <p>
          <span className="mr-1" aria-hidden="true">
            {CATEGORY_ICONS[category]}
          </span>
          カテゴリ「{label}」のスキル{total > 0 ? `（収録 ${total.toLocaleString()} 件）` : ""}
          から、品質スコアの高い順に {ranked.skills.length} 件を並べました。数値で機械的に並べた順位で、中身を動かして確かめた評価ではありません。
        </p>
      </GuideHeader>

      <GuideSection id="ranking" title={`品質スコア順の ${ranked.skills.length} 件`}>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={[`カテゴリが「${label}」のスキルが対象。`]}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
          />
        </div>
        <p className="mt-4 text-sm">
          <Link href={`/category/${category}`} className="text-blue-700 underline">
            {label}のスキルをすべて見る
          </Link>
        </p>
      </GuideSection>

      {originals.skills.length > 0 && (
        <GuideSection title="このカテゴリのALSEL独自スキル（新しい順）">
          <p className="text-slate-700 mb-4">
            株式会社ALSELが作って公開しているスキルです。品質スコアを計算していないので、上の順位とは別に載せます。このカテゴリの独自スキル {originals.candidates} 件のうち、更新日の新しい {originals.skills.length} 件です。
          </p>
          <RankedSkillList skills={originals.skills} ranked={false} />
        </GuideSection>
      )}

      <GuideSection title="ほかのカテゴリのランキング">
        <ul className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_LABELS)
            .filter(([slug]) => slug !== category)
            .map(([slug, name]) => (
              <li key={slug}>
                <Link
                  href={`/ranking/${slug}`}
                  className="inline-block px-4 py-2 border border-slate-200 rounded-full bg-white hover:bg-slate-50 text-sm"
                >
                  {name}
                </Link>
              </li>
            ))}
        </ul>
      </GuideSection>

      <OtherGuides current={path} />
    </main>
  );
}
