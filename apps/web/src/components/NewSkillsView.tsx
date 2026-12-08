import Link from "next/link";
import type { Skill } from "@/lib/meilisearch";
import { SkillCard } from "@/components/SkillCard";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL, canonical } from "@/lib/seo";

export type NewScope = "original" | "all";

const TABS: { scope: NewScope; href: string; label: string }[] = [
  { scope: "original", href: "/new", label: "ALSEL独自" },
  { scope: "all", href: "/new/all", label: "全体" },
];

/** /new と /new/all の共通レイアウト（タブで切り替え） */
export function NewSkillsView({
  scope,
  skills,
}: {
  scope: NewScope;
  skills: Skill[];
}) {
  const path = scope === "original" ? "/new" : "/new/all";
  const heading =
    scope === "original" ? "新着スキル（ALSEL独自）" : "新着スキル（全体）";

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "新着スキル",
        item: canonical("/new"),
      },
      ...(scope === "all"
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: "全体",
              item: canonical("/new/all"),
            },
          ]
        : []),
    ],
  };

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${canonical(path)}#list`,
    name: heading,
    numberOfItems: skills.length,
    itemListElement: skills.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: canonical(`/skill/${s.slug}`),
      name: s.name,
    })),
  };

  return (
    <main className="max-w-6xl mx-auto py-10 px-6">
      <JsonLd data={[breadcrumbJsonLd, itemListJsonLd]} />
      <Link href="/" className="text-sm text-slate-500 hover:underline">
        ← ホームへ戻る
      </Link>
      <h1 className="text-3xl font-bold mt-3 mb-2">{heading}</h1>
      <p className="text-slate-600 mb-6 leading-relaxed">
        {scope === "original" ? (
          <>
            株式会社ALSELが作成したスキルを、更新日の新しい順に{" "}
            <strong>{skills.length}</strong> 件並べています。更新日は、スキルを公開または改訂した日です。
          </>
        ) : (
          <>
            収録している全スキルを、更新日の新しい順に{" "}
            <strong>{skills.length}</strong> 件並べています。GitHub から収集したスキルの更新日は、原本リポジトリの最終更新日（収集した時点の値）です。更新日が取得できていないスキルは、この一覧には出ません。
          </>
        )}
      </p>

      <div className="flex items-center gap-2 mb-8 flex-wrap">
        {TABS.map((t) => (
          <Link
            key={t.scope}
            href={t.href}
            aria-current={t.scope === scope ? "page" : undefined}
            className={`px-4 py-1.5 rounded-full border text-sm ${
              t.scope === scope
                ? "bg-slate-900 text-white border-slate-900"
                : "border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </Link>
        ))}
        <a
          href="/feed.xml"
          className="ml-auto text-sm text-slate-500 hover:text-slate-900 hover:underline"
        >
          RSS（ALSEL独自の新着）
        </a>
      </div>

      {skills.length === 0 ? (
        <p className="text-slate-500">データを準備中です。</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {skills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} showDate />
          ))}
        </div>
      )}
    </main>
  );
}
