import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GuideHeader, OtherGuides } from "@/components/guide/GuideParts";
import { getCategories } from "@/lib/meilisearch";
import { breadcrumbJsonLd, guideMetadata, pageListJsonLd } from "@/lib/guide";

export const revalidate = 86400;

const PATH = "/ranking";
const TITLE = "カテゴリ別 Agent Skills ランキング";
const H1 = "カテゴリ別ランキング";
const DESCRIPTION =
  "Agent Skills をカテゴリごとに、品質スコア・スター数・更新日で機械的に並べたランキングの一覧です。選び方の基準は各ページに書いています。";
const CRUMBS = [{ name: "ランキング", path: PATH }];

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

export default async function Page() {
  const categories = await getCategories();
  const pages = categories.map((c) => ({
    href: `/ranking/${c.slug}`,
    title: `${c.name}の Agent Skills ランキング`,
  }));
  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[breadcrumbJsonLd(CRUMBS), pageListJsonLd({ path: PATH, name: H1, pages })]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          カテゴリごとに、品質スコアの高い順にスキルを並べました。数値で機械的に並べた順位で、中身を動かして確かめた評価ではありません。選び方は各ページに書いています。
        </p>
      </GuideHeader>
      <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/ranking/${c.slug}`}
              className="block h-full p-5 border border-slate-200 rounded-lg bg-white hover:shadow transition"
            >
              <span className="text-2xl" aria-hidden="true">
                {c.icon}
              </span>
              <span className="block font-bold text-slate-900 mt-2">{c.name}</span>
              {c.count > 0 && (
                <span className="block text-sm text-slate-500 mt-1">
                  収録 {c.count.toLocaleString()} 件
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <OtherGuides current={PATH} />
    </main>
  );
}
