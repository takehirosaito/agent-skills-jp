import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GuideHeader, GuideSection } from "@/components/guide/GuideParts";
import { CategoryIcon } from "@/components/TopicIcon";
import { CATEGORY_LABELS } from "@/lib/meilisearch";
import {
  GUIDE_LINKS,
  JOB_GUIDES,
  breadcrumbJsonLd,
  guideMetadata,
  pageListJsonLd,
} from "@/lib/guide";

const PATH = "/guide";
const TITLE = "まとめ・ガイド一覧";
const H1 = "まとめ・ガイド";
const DESCRIPTION =
  "Agent Skills のしくみの解説、Claude・Claude Code・Codex などツールごとの使い方、職種別のスキル、カテゴリ別ランキングへの入口です。一覧はどれも、品質スコア・スター数・ライセンス・更新日で機械的に選んでいます。";
const CRUMBS = [{ name: "まとめ", path: PATH }];

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

export default function Page() {
  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(CRUMBS),
          pageListJsonLd({ path: PATH, name: H1, pages: GUIDE_LINKS }),
        ]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          はじめての人向けの解説と、目的別のスキル一覧です。一覧はどれも、品質スコア・スター数・ライセンス・更新日で機械的に選んでいて、選び方は各ページに書いています。
        </p>
      </GuideHeader>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDE_LINKS.map((g) => (
          <li key={g.href}>
            <Link
              href={g.href}
              className="block h-full p-5 border border-slate-200 rounded-lg bg-white hover:shadow transition"
            >
              <span className="font-bold text-lg text-slate-900">{g.title}</span>
              <span className="block text-sm text-slate-600 mt-2 leading-relaxed">{g.summary}</span>
            </Link>
          </li>
        ))}
      </ul>

      <GuideSection title="職種別のスキル">
        <ul className="flex flex-wrap gap-2">
          {JOB_GUIDES.map((j) => (
            <li key={j.slug}>
              <Link
                href={`/guide/shokushu/${j.slug}`}
                className="inline-block px-4 py-2 border border-slate-200 rounded-full bg-white hover:bg-slate-50 text-sm"
              >
                {j.label}
              </Link>
            </li>
          ))}
        </ul>
      </GuideSection>

      <GuideSection title="カテゴリ別ランキング">
        <ul className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
            <li key={slug}>
              <Link
                href={`/ranking/${slug}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-200 rounded-full bg-white hover:bg-slate-50 text-sm"
              >
                <CategoryIcon slug={slug} className="h-4 w-4 text-blue-700" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </GuideSection>
    </main>
  );
}
