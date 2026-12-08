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
  CATEGORY_LABELS,
  getOriginalSkills,
  getSkillsByTerms,
  getStats,
} from "@/lib/meilisearch";
import {
  JOB_GUIDES,
  breadcrumbJsonLd,
  getJobGuide,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

export const revalidate = 86400;
// 定義にある6職種だけ。それ以外は 404
export const dynamicParams = false;

const LIMIT = 15;
const ORIGINALS_LIMIT = 12;

type Params = Promise<{ job: string }>;

export function generateStaticParams() {
  return JOB_GUIDES.map((j) => ({ job: j.slug }));
}

function texts(label: string) {
  const h1 = `${label}向けの Agent Skills`;
  return {
    h1,
    title: `${h1}｜品質スコア順`,
    description: `${label}の仕事に関係する語が入っている Agent Skills を、品質スコア・スター数・更新日で機械的に並べた一覧です。選ぶのに使った語と条件もページに書いています。`,
  };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { job } = await params;
  const def = getJobGuide(job);
  if (!def) return {};
  const t = texts(def.label);
  return guideMetadata({
    path: `/guide/shokushu/${def.slug}`,
    title: t.title,
    description: t.description,
  });
}

export default async function Page({ params }: { params: Params }) {
  const { job } = await params;
  const def = getJobGuide(job);
  if (!def) notFound();

  const path = `/guide/shokushu/${def.slug}`;
  const t = texts(def.label);
  const crumbs = [
    { name: "まとめ", path: "/guide" },
    { name: "職種別", path: "/guide/shokushu" },
    { name: def.label, path },
  ];

  const [stats, ranked, originals] = await Promise.all([
    getStats(),
    getSkillsByTerms({ terms: def.terms, categories: def.categories, limit: LIMIT }),
    def.originals === "all"
      ? getOriginalSkills({ limit: ORIGINALS_LIMIT, category: "ecommerce-marketing" })
      : getOriginalSkills({ limit: ORIGINALS_LIMIT, terms: def.terms }),
  ]);

  const termList = def.terms.map((x) => `「${x}」`).join("");
  const categoryNames = def.categories.map((c) => CATEGORY_LABELS[c] ?? c).join("、");
  const conditions = [
    `スキル名か日本語の説明文に、次の語のどれかが入っているもの: ${termList}`,
    def.categories.length > 0
      ? `カテゴリが ${categoryNames} のもの。`
      : "カテゴリでは絞っていません（全カテゴリが対象）。",
  ];

  // EC運営は、このサイトで作っている独自スキルが中心なので先に出す
  const originalsFirst = def.originals === "all";
  const originalsSection = originals.skills.length > 0 && (
        <GuideSection title="ALSEL独自スキル（新しい順）">
          <p className="text-slate-700 mb-4">
            株式会社ALSELが作って公開しているスキルです。品質スコアを計算していないので、品質スコア順の一覧とは別に載せます。
            {def.originals === "all"
              ? `カテゴリが EC・マーケティングの独自スキル ${originals.candidates} 件のうち、更新日の新しい ${originals.skills.length} 件です。`
              : `上と同じ語が入っている独自スキル ${originals.candidates} 件のうち、更新日の新しい ${originals.skills.length} 件です。`}
            ライセンスはすべて MIT です。
          </p>
          <RankedSkillList skills={originals.skills} ranked={false} />
          <p className="mt-4 text-sm">
            <Link href="/alsel-ec-skills" className="text-blue-700 underline">
              ALSEL独自・EC実務スキルをすべて見る
            </Link>
          </p>
        </GuideSection>
  );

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
          {originalsFirst
            ? `はじめに株式会社ALSELが作った独自スキルを、そのあとに、${def.lead}に関係する語が入っている公開スキルを品質スコアの高い順に ${ranked.skills.length} 件並べました。`
            : `${def.lead}に関係する語が入っているスキルを集めて、品質スコアの高い順に ${ranked.skills.length} 件を並べました。`}語が入っているかどうかで機械的に選んでいるので、仕事との関係が薄いものが混ざることがあります。入れる前に、各スキルのページで説明とライセンスを確認してください。
        </p>
      </GuideHeader>

      {originalsFirst && originalsSection}

      <GuideSection id="ranking" title={`品質スコア順の ${ranked.skills.length} 件`}>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={conditions}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
            note="英数字だけの語（SEO、UI など）は、単語として入っているときだけ数えています。"
          />
        </div>
      </GuideSection>

      {!originalsFirst && originalsSection}

      <GuideSection title="関係するカテゴリのランキング">
        <ul className="flex flex-wrap gap-2">
          {def.relatedCategories.map((c) => (
            <li key={c}>
              <Link
                href={`/ranking/${c}`}
                className="inline-block px-4 py-2 border border-slate-200 rounded-full bg-white hover:bg-slate-50 text-sm"
              >
                {CATEGORY_LABELS[c] ?? c}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-slate-600">
          ほかの職種:{" "}
          {JOB_GUIDES.filter((j) => j.slug !== def.slug).map((j, i) => (
            <span key={j.slug}>
              {i > 0 && "・"}
              <Link href={`/guide/shokushu/${j.slug}`} className="text-blue-700 underline">
                {j.label}
              </Link>
            </span>
          ))}
        </p>
      </GuideSection>

      <OtherGuides current={path} />
    </main>
  );
}
