import Link from "next/link";
import type { Metadata } from "next";
import { SearchBar } from "@/components/SearchBar";
import { CategoryTile } from "@/components/CategoryTile";
import { SkillCard } from "@/components/SkillCard";
import { TrackedLink } from "@/components/TrackedLink";
import {
  getStats,
  getFeaturedSkills,
  getCategories,
  getAlselEcSkills,
  getNewSkills,
  VENDOR_LABELS,
} from "@/lib/meilisearch";
import {
  ALSEL_EC_CATEGORIES,
  categorizeAlselEcSlug,
  type AlselEcCategoryId,
} from "@/lib/alsel-ec-categories";
import { SITE_DEFAULT_TITLE, SITE_NAME, canonical } from "@/lib/seo";
import { skillCountText } from "@/lib/site-copy";
import { GUIDE_LINKS, JOB_GUIDES } from "@/lib/guide";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getStats();
  const countText = skillCountText(stats.totalSkills);
  const description = `世界中から収集した Agent Skills ${countText}を日本語で検索・比較。Claude、OpenAI、Gemini、OpenCode に対応するスキルを、用途・対応 AI・導入方法から探せる専門データベースです。`;
  return {
    // トップは title.template を適用させないため absolute を使う
    title: { absolute: SITE_DEFAULT_TITLE },
    description,
    alternates: {
      canonical: canonical("/"),
      types: {
        "application/rss+xml": [
          { url: canonical("/feed.xml"), title: "ALSEL独自スキルの新着" },
        ],
      },
    },
    openGraph: {
      title: SITE_DEFAULT_TITLE,
      description,
      url: canonical("/"),
      siteName: SITE_NAME,
      type: "website",
      locale: "ja_JP",
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_DEFAULT_TITLE,
      description,
    },
  };
}

export default async function HomePage() {
  const [stats, featured, categories, alselEc, newOriginals] =
    await Promise.all([
      getStats(),
      getFeaturedSkills(12),
      getCategories(),
      getAlselEcSkills(),
      getNewSkills({ scope: "original", limit: 9 }),
    ]);

  // ALSEL EC スキルをカテゴリ別に件数集計
  const alselEcCounts: Record<AlselEcCategoryId, number> = {
    amazon: 0,
    rakuten: 0,
    shopify: 0,
    yahoo: 0,
    "other-cart": 0,
    legal: 0,
    data: 0,
    customer: 0,
    ad: 0,
    master: 0,
  };
  for (const s of alselEc) {
    const cat = categorizeAlselEcSlug(s.slug);
    alselEcCounts[cat]++;
  }

  return (
    <main>
      {/* ヒーロー */}
      <section className="bg-gradient-to-b from-slate-50 to-white py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm tracking-widest text-slate-500 mb-4 uppercase">
            AI時代のスキル大全。
          </p>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6 leading-tight">
            世界中の <span className="text-blue-600">Agent Skills</span> を、
            <span className="md:block">日本語で探す。</span>
          </h1>
          <p className="text-lg text-slate-600 mb-10 max-w-3xl mx-auto leading-relaxed">
            Claude、OpenAI、Gemini、OpenCode などに対応する Agent Skills を、日本語で検索・比較できる専門データベース。
            <strong>{skillCountText(stats.totalSkills)}</strong>を収録。
          </p>
          <SearchBar />
          <p className="text-sm text-slate-500 mt-6">
            現在{" "}
            <strong>{stats.totalSkills.toLocaleString()}</strong> 件のスキルから検索できます
          </p>
        </div>
      </section>

      {/* ALSEL EC AI 大型誘導セクション（最優先導線） */}
      <section
        className="relative py-10 px-6 overflow-hidden border-y"
        style={{
          background:
            "linear-gradient(135deg, #FFFCF4 0%, #FAF3E0 55%, #F5E9C8 100%)",
          borderColor: "#E8D9A8",
        }}
      >
        {/* 装飾：ゴールドの淡い発光 */}
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-30 blur-3xl pointer-events-none"
          style={{ backgroundColor: "#C9A84C" }}
        />
        <div
          className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ backgroundColor: "#C9A84C" }}
        />

        <div className="relative max-w-6xl mx-auto">
          <div className="text-center mb-6">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 mb-3 rounded-full text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: "#0f172a" }}
            >
              <span style={{ color: "#C9A84C" }}>★</span>
              EC事業者の方へ・ALSEL公式
            </div>
            <h2
              className="text-2xl md:text-4xl font-bold tracking-tight mb-3 leading-tight"
              style={{ color: "#0f172a" }}
            >
              EC の売上を、
              <span
                style={{
                  background:
                    "linear-gradient(90deg, #B8902C 0%, #DBB855 50%, #B8902C 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                AI で加速する。
              </span>
            </h2>
            <p
              className="text-sm md:text-base max-w-3xl mx-auto leading-relaxed"
              style={{ color: "#475569" }}
            >
              19年・5,000社のEC支援ノウハウを
              <strong style={{ color: "#0f172a" }}>
                {alselEc.length}本のAIスキル
              </strong>
              に体系化。「使えるAI運用」まで
              <strong style={{ color: "#0f172a" }}>ALSELが伴走支援</strong>
              します。
            </p>
          </div>

          {/* 数字訴求 3カード（横並び・コンパクト） */}
          <div className="flex items-center justify-center gap-6 md:gap-12 mb-6 flex-wrap">
            <div className="text-center">
              <div
                className="text-3xl md:text-5xl font-black leading-none"
                style={{ color: "#B8902C" }}
              >
                19
                <span
                  className="text-base md:text-lg ml-1"
                  style={{ color: "#475569" }}
                >
                  年
                </span>
              </div>
              <div
                className="text-xs md:text-sm font-bold mt-1"
                style={{ color: "#475569" }}
              >
                伴走実績
              </div>
            </div>
            <div
              className="hidden md:block w-px h-12"
              style={{ backgroundColor: "#E8D9A8" }}
            />
            <div className="text-center">
              <div
                className="text-3xl md:text-5xl font-black leading-none"
                style={{ color: "#B8902C" }}
              >
                5,000
                <span
                  className="text-base md:text-lg ml-1"
                  style={{ color: "#475569" }}
                >
                  社+
                </span>
              </div>
              <div
                className="text-xs md:text-sm font-bold mt-1"
                style={{ color: "#475569" }}
              >
                EC支援
              </div>
            </div>
            <div
              className="hidden md:block w-px h-12"
              style={{ backgroundColor: "#E8D9A8" }}
            />
            <div className="text-center">
              <div
                className="text-3xl md:text-5xl font-black leading-none"
                style={{ color: "#B8902C" }}
              >
                {alselEc.length}
                <span
                  className="text-base md:text-lg ml-1"
                  style={{ color: "#475569" }}
                >
                  選
                </span>
              </div>
              <div
                className="text-xs md:text-sm font-bold mt-1"
                style={{ color: "#475569" }}
              >
                AIスキル
              </div>
            </div>
          </div>

          {/* メインCTA */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-stretch sm:items-center max-w-2xl mx-auto">
            <a
              href="https://alsel.co.jp/pages/alsel-ecai-lp"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-bold text-sm md:text-base shadow-lg hover:shadow-2xl hover:scale-[1.02] transition text-white"
              style={{ backgroundColor: "#0f172a" }}
            >
              ALSEL EC AI を見る ↗
            </a>
            <a
              href="https://alsel.co.jp/pages/contact"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-bold text-sm md:text-base shadow-md hover:shadow-xl hover:scale-[1.02] transition"
              style={{ backgroundColor: "#C9A84C", color: "#0f172a" }}
            >
              無料で相談する ↗
            </a>
          </div>
        </div>
      </section>

      {/* find-skills CTA (AIエージェントから直接使う) */}
      <section className="py-6 px-6 bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row gap-8 items-start md:items-center justify-between">
            <div className="flex-1">
              <div
                className="inline-block px-2 py-0.5 mb-3 rounded-full text-xs font-bold text-slate-900"
                style={{ backgroundColor: "#C9A84C" }}
              >
                ALSEL独自スキル
              </div>
              <h2 className="text-2xl md:text-3xl font-bold mb-3 leading-tight">
                Claude Code / Codex / Gemini CLI から、
                <span className="md:block">日本語でスキルを発見。</span>
              </h2>
              <p className="text-slate-300 leading-relaxed text-sm md:text-base">
                <code className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-100">find-skills</code> を入れるだけで、AIエージェントに「楽天SEOのスキル探して」「PDFを処理したい」と日本語で頼むと、本サイトの{skillCountText(stats.totalSkills)}から最適なスキルを推薦・インストール案内します。
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0 md:min-w-[260px]">
              <Link
                href="/find-skills"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-medium hover:opacity-90"
                style={{ backgroundColor: "#C9A84C", color: "#0f172a" }}
              >
                find-skills を入れる →
              </Link>
              <TrackedLink
                href="/api/skill/find-skills/zip"
                download
                event="skill_download"
                eventParams={{ slug: "find-skills", variant: "zip", location: "home" }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800"
              >
                📦 ZIP を直接ダウンロード
              </TrackedLink>
            </div>
          </div>
        </div>
      </section>

      {/* ALSEL独自・EC実務スキル特集 */}
      <section className="py-8 px-6 bg-gradient-to-br from-amber-50 via-white to-amber-50/40 border-y border-amber-200/60">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-baseline justify-between mb-4 gap-4 flex-wrap">
            <div>
              <div
                className="inline-block px-2.5 py-0.5 mb-2 rounded-full text-xs font-bold text-slate-900"
                style={{ backgroundColor: "#C9A84C" }}
              >
                ALSEL独自・EC特集
              </div>
              <h2 className="text-2xl md:text-3xl font-bold">
                日本のEC実務スキル {alselEc.length} 選
              </h2>
            </div>
            <Link
              href="/alsel-ec-skills"
              className="text-sm text-amber-700 hover:underline font-medium"
            >
              特集ページで全件を見る →
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {ALSEL_EC_CATEGORIES.map((cat) => {
              const count = alselEcCounts[cat.id] ?? 0;
              return (
                <Link
                  key={cat.id}
                  href={`/alsel-ec-skills#${cat.id}`}
                  className="block p-6 bg-white border border-slate-200 rounded-xl hover:shadow-md transition group"
                  style={{ borderLeftWidth: "5px", borderLeftColor: cat.color }}
                >
                  <div
                    className="w-16 h-16 rounded-xl flex items-center justify-center font-bold text-2xl mb-4"
                    style={{ backgroundColor: cat.bg, color: cat.color }}
                  >
                    {cat.mark}
                  </div>
                  <div className="font-bold text-lg leading-snug text-slate-900">
                    {cat.label}
                  </div>
                  <div className="text-sm text-slate-500 mt-1.5">
                    {count} スキル
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 新着スキル（ALSEL独自の新しい順） */}
      {newOriginals.length > 0 && (
        <section className="py-10 px-6">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-baseline justify-between mb-6 gap-4 flex-wrap">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold">新着スキル</h2>
                <p className="text-sm text-slate-500 mt-1">
                  ALSEL独自スキルを、更新日の新しい順に表示しています。
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <a
                  href="/feed.xml"
                  className="text-slate-500 hover:text-slate-900 hover:underline"
                >
                  RSS
                </a>
                <Link href="/new" className="text-blue-600 hover:underline">
                  新着をすべて見る →
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {newOriginals.map((skill) => (
                <SkillCard key={skill.id} skill={skill} showDate />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* カテゴリ */}
      <section className="py-8 px-6">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">カテゴリから探す</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <CategoryTile
                key={cat.slug}
                name={cat.name}
                slug={cat.slug}
                count={cat.count}
                icon={cat.icon}
              />
            ))}
          </div>
        </div>
      </section>

      {/* まとめ・ランキング */}
      <section className="py-8 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-end justify-between gap-4 mb-4 flex-wrap">
            <h2 className="text-2xl md:text-3xl font-bold">まとめ・ランキングから探す</h2>
            <Link href="/guide" className="text-blue-600 hover:underline text-sm">
              まとめをすべて見る →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {GUIDE_LINKS.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="block p-5 border border-slate-200 rounded-lg bg-white hover:shadow-lg transition"
              >
                <span className="font-bold text-slate-900">{g.title}</span>
                <span className="block text-sm text-slate-600 mt-1 leading-relaxed">
                  {g.summary}
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            職種別:{" "}
            {JOB_GUIDES.map((j, i) => (
              <span key={j.slug}>
                {i > 0 && "・"}
                <Link
                  href={`/guide/shokushu/${j.slug}`}
                  className="text-blue-600 hover:underline"
                >
                  {j.label}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* 注目スキル */}
      <section className="py-16 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-baseline justify-between mb-8">
            <h2 className="text-3xl font-bold">注目のスキル</h2>
            <Link
              href="/directory"
              className="text-sm text-blue-600 hover:underline"
            >
              全{stats.totalSkills.toLocaleString()}件を見る →
            </Link>
          </div>
          {featured.length === 0 ? (
            <p className="text-slate-500">データを準備中です。</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featured.map((skill) => (
                <SkillCard key={skill.id} skill={skill} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ベンダー別 */}
      <section className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-baseline justify-between mb-8 gap-4 flex-wrap">
            <h2 className="text-3xl font-bold">対応エージェント</h2>
            <p className="text-sm text-slate-500">
              合計 <strong>{stats.totalSkills.toLocaleString()}</strong> 件
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {["claude", "openai", "gemini", "opencode", "generic"]
              .sort((a, b) => (stats.byVendor[b] ?? 0) - (stats.byVendor[a] ?? 0))
              .map((v) => (
              <Link
                key={v}
                href={`/directory?vendor=${v}`}
                className="block p-6 border border-slate-200 rounded-lg hover:shadow-md transition"
              >
                <div className="text-sm text-slate-500">
                  {VENDOR_LABELS[v] ?? v}
                </div>
                <div className="text-3xl font-bold mt-2">
                  {(stats.byVendor[v] ?? 0).toLocaleString()}
                </div>
                <div className="text-sm text-slate-500">件のスキル</div>
              </Link>
              ))}
          </div>
          <p className="text-xs text-slate-500 mt-4">
            ※「汎用」は対応エージェントが SKILL.md 内で明示されていない、または複数エージェントで利用できるスキルです。
          </p>
        </div>
      </section>

      {/* About */}
      <section className="py-16 px-6 bg-slate-50">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">Agent Skills by ALSEL について</h2>
          <p className="text-slate-600 leading-relaxed">
            Agent Skills は Anthropic・OpenAI・Google・Vercel などが事実上の標準として採用する、AI エージェントの能力モジュール仕様です。本サイトは世界中の SKILL.md 形式のスキルを収集し、日本語で検索・比較できる専門データベースです。
          </p>
          <div className="mt-8 flex gap-4 justify-center flex-wrap">
            <Link
              href="/about"
              className="px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-700"
            >
              詳しく見る
            </Link>
            <Link
              href="/directory"
              className="px-6 py-3 border border-slate-300 rounded-lg hover:bg-slate-100"
            >
              ディレクトリ
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
