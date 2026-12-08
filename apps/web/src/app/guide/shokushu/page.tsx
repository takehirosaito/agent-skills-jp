import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GuideHeader, OtherGuides } from "@/components/guide/GuideParts";
import {
  JOB_GUIDES,
  breadcrumbJsonLd,
  guideMetadata,
  pageListJsonLd,
} from "@/lib/guide";

const PATH = "/guide/shokushu";
const TITLE = "職種別の Agent Skills｜営業・EC運営・経理ほか6職種";
const H1 = "職種別の Agent Skills";
const DESCRIPTION =
  "営業・マーケティング・EC運営・経理総務・デザイン・開発の6つの職種ごとに、仕事に関係する語が入っているスキルを品質スコア順に並べました。選ぶのに使った語と条件は各ページに書いています。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: "職種別", path: PATH },
];

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

export default function Page() {
  const pages = JOB_GUIDES.map((j) => ({
    href: `/guide/shokushu/${j.slug}`,
    title: `${j.label}向けの Agent Skills`,
  }));
  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[breadcrumbJsonLd(CRUMBS), pageListJsonLd({ path: PATH, name: H1, pages })]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          職種ごとに、仕事に関係する語（「提案書」「請求書」など）がスキル名か説明文に入っているスキルを集め、品質スコアの高い順に並べました。選ぶのに使った語と条件は、各ページに書いています。
        </p>
      </GuideHeader>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {JOB_GUIDES.map((j) => (
          <li key={j.slug}>
            <Link
              href={`/guide/shokushu/${j.slug}`}
              className="block h-full p-5 border border-slate-200 rounded-lg bg-white hover:shadow transition"
            >
              <span className="font-bold text-lg text-slate-900">{j.label}</span>
              <span className="block text-sm text-slate-600 mt-2 leading-relaxed">
                選ぶのに使う語: {j.terms.join("、")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <OtherGuides current={PATH} />
    </main>
  );
}
