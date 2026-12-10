import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SkillCard } from "@/components/SkillCard";
import { TopicIcon } from "@/components/TopicIcon";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import { JsonLd } from "@/components/JsonLd";
import { getTopicSkills } from "@/lib/meilisearch";
import { breadcrumbJsonLd, itemListJsonLd } from "@/lib/guide";
import { SITE_NAME, canonical } from "@/lib/seo";
import { TOPICS, TOPIC_GROUPS, getTopic, topicsInGroup } from "@/lib/topics";

// 1日1回作り直す
export const revalidate = 86400;
// 定義にない slug は 404
export const dynamicParams = false;

const LIMIT = 60;
const PER_REPO = 3;

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const topic = getTopic(slug);
  if (!topic) return {};
  const { total } = await getTopicSkills(topic, { limit: 1 });
  const path = `/topic/${topic.slug}`;
  const title = `${topic.label}の Agent Skills・Claude Skills 一覧`;
  const description = `${topic.label}に使える Agent Skills（Claude Skills）の一覧。スキル名か説明文に「${topic.terms.slice(0, 3).join("」「")}」などの語が入っているスキル${total > 0 ? ` ${total.toLocaleString()} 件` : ""}から、品質スコアの高い順に日本語の説明つきで載せています。`;
  return {
    title,
    description,
    alternates: { canonical: canonical(path) },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical(path),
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

export default async function TopicPage({ params }: { params: Params }) {
  const { slug } = await params;
  const topic = getTopic(slug);
  if (!topic) notFound();

  const result = await getTopicSkills(topic, {
    limit: LIMIT,
    perRepo: PER_REPO,
    originalsLimit: 6,
  });
  const path = `/topic/${topic.slug}`;
  const group = TOPIC_GROUPS.find((g) => g.id === topic.group);
  const siblings = topicsInGroup(topic.group).filter((t) => t.slug !== topic.slug);
  const crumbs = [
    { name: "用途・ツール別", path: "/topic" },
    { name: topic.label, path },
  ];
  const listName = `${topic.label}の Agent Skills`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs),
          itemListJsonLd({ path, name: listName, skills: result.skills }),
        ]}
      />
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-4 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
          <TopicIcon name={topic.icon} className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold leading-tight md:text-3xl">
          {topic.label}の Agent Skills 一覧
        </h1>
      </div>
      <p className="mt-3 max-w-3xl leading-relaxed text-slate-600">
        {topic.label}に使える Agent Skills（Claude Skills）を集めました。該当は{" "}
        <strong className="text-slate-900">{result.total.toLocaleString()}</strong>{" "}
        件。そのうち {result.skills.length} 件
        {result.originals.length > 0 && `と、ALSEL独自スキル ${result.originals.length} 件`}
        を、ページ下の「選び方」の順で載せています。
      </p>

      {result.originals.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-1 text-xl font-bold">ALSEL独自スキル</h2>
          <p className="mb-4 text-sm text-slate-500">
            株式会社ALSEL が作ったスキル（新しい順）。品質スコアを計算していないので、下の一覧とは分けています。
          </p>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {result.originals.map((skill) => (
              <SkillCard key={skill.id} skill={skill} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-1 text-xl font-bold">
          {topic.label}のスキル {result.skills.length} 件
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          スキル名に語が入っているものを先に、そのあとに説明文に入っているものを、それぞれ品質スコアの高い順に並べています。
        </p>
        {result.skills.length === 0 ? (
          <p className="text-slate-500">
            条件に合うスキルを取得できませんでした。時間をおいて開き直してください。
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {result.skills.map((skill) => (
              <SkillCard key={skill.id} skill={skill} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-700">
        <h2 className="mb-2 font-bold text-slate-900">このページの選び方（機械的に選んでいます）</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            スキル名か日本語の説明文に、次の語のどれかが入っているスキル:{" "}
            {topic.terms.map((t, i) => (
              <span key={t}>
                {i > 0 && "、"}
                <Link
                  href={`/search?q=${encodeURIComponent(t)}`}
                  rel="nofollow"
                  className="text-blue-700 underline"
                >
                  {t}
                </Link>
              </span>
            ))}
          </li>
          <li>
            並び順は、スキル名に語が入っているものを先に、それぞれ品質スコアの高い順。同点なら、リポジトリのスター数が多い順、更新日が新しい順。
          </li>
          <li>同じリポジトリのスキルは {PER_REPO} 件まで。日本語の説明文があるものだけ。</li>
          <li>
            語が入っているかどうかだけで選んでいるので、その用途が中心ではないスキルも含まれます。品質スコアは公開情報から自動で計算した点数で、中身を動かして確かめた評価ではありません。
          </li>
        </ul>
        <p className="mt-3">
          ここに載っていないスキルは、上の語のリンクから検索すると全件を見られます（絞り込み・並べ替えもできます）。
        </p>
      </section>

      {siblings.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold">
            {group ? `「${group.label}」のほかのページ` : "ほかのページ"}
          </h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {siblings.map((t) => (
              <Link
                key={t.slug}
                href={`/topic/${t.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:border-blue-400 hover:text-blue-700"
              >
                <TopicIcon name={t.icon} className="h-3.5 w-3.5" />
                {t.label}
              </Link>
            ))}
          </div>
          <p className="mt-4 text-sm">
            <Link href="/topic" className="text-blue-700 hover:underline">
              用途・ツール別をすべて見る →
            </Link>
          </p>
        </section>
      )}
    </main>
  );
}
