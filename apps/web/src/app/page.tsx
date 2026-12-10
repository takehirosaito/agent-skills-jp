import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { SkillCard } from "@/components/SkillCard";
import { TrackedLink } from "@/components/TrackedLink";
import { CategoryIcon, TopicIcon } from "@/components/TopicIcon";
import { Faq, type FaqItem } from "@/components/Faq";
import {
  getStats,
  getRankedSkills,
  getCategories,
  getAlselEcSkills,
  getNewSkills,
  getTopicCounts,
  VENDOR_GROUP_LABEL,
  VENDOR_LABELS,
  VENDOR_NOTE,
} from "@/lib/meilisearch";
import {
  ALSEL_EC_CATEGORIES,
  categorizeAlselEcSlug,
  type AlselEcCategoryId,
} from "@/lib/alsel-ec-categories";
import { SITE_DEFAULT_TITLE, SITE_NAME, canonical } from "@/lib/seo";
import { skillCountText } from "@/lib/site-copy";
import { GUIDE_LINKS, JOB_GUIDES } from "@/lib/guide";
import { HOME_TOPIC_SLUGS, TOPICS, getTopic } from "@/lib/topics";

export const revalidate = 300;

/** 検索窓の下に出す、検索の例 */
const SEARCH_EXAMPLES = ["PDF", "Excel", "議事録", "スライド", "楽天", "SEO", "コードレビュー", "MCP"];

/** 「使っているAIツールから探す」に出す案内（それぞれの解説ページへ） */
const TOOL_GUIDES = [
  { href: "/guide/claude-code-skills", name: "Claude Code", note: "置き場所・使い方と開発向けの一覧" },
  { href: "/guide/claude-skills-osusume", name: "Claude（アプリ）", note: "設定のしかたとおすすめの一覧" },
  { href: "/guide/codex-skills", name: "Codex", note: "置き場所・呼び出し方と一覧" },
  { href: "/guide/github-copilot-skills", name: "GitHub Copilot・VS Code", note: "対応している場所と置き場所" },
  { href: "/guide/gemini-cli-skills", name: "Gemini CLI", note: "置き場所と管理のコマンド" },
];

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getStats();
  const countText = skillCountText(stats.totalSkills);
  const description = `Agent Skills（Claude Skills・Claude Code Skills・Codex Skills など）${countText}を、日本語で検索できる一覧サイト。用途・カテゴリ・想定ツールから探せて、日本語の説明と入れ方を確認できます。`;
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

function SectionHead({
  title,
  lead,
  href,
  linkLabel,
}: {
  title: string;
  lead?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
        {lead && <p className="mt-1 text-sm text-slate-600">{lead}</p>}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
        >
          {linkLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [stats, popular, categories, alselEc, newOriginals, topicCounts] =
    await Promise.all([
      getStats(),
      getRankedSkills({ limit: 9, perRepo: 1 }),
      getCategories(),
      getAlselEcSkills(),
      getNewSkills({ scope: "original", limit: 6 }),
      getTopicCounts(),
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

  const homeTopics = HOME_TOPIC_SLUGS.map((slug) => getTopic(slug)).filter(
    (t): t is NonNullable<typeof t> => !!t,
  );
  const sortedCategories = [...categories].sort((a, b) => b.count - a.count);
  const total = stats.totalSkills;
  const countText = skillCountText(total);

  const faq: FaqItem[] = [
    {
      q: "Agent Skills とは何ですか？",
      a: "AIエージェントに「特定の仕事のやり方」を足すための共通形式です。中身は SKILL.md というファイルが入ったフォルダ1つで、スキルの名前・説明と、AI に読ませる手順が書いてあります。Claude や Claude Code、Codex など、この形式に対応したツールで使えます。",
      more: (
        <Link href="/guide/agent-skills-toha" className="text-blue-700 underline">
          Agent Skills とは（しくみ・SKILL.md・対応ツール）
        </Link>
      ),
    },
    {
      q: "このサイトでは何ができますか？",
      a: `公開されている Agent Skills ${countText}を、日本語で検索できます。それぞれのスキルに日本語の説明を付けていて、用途・カテゴリ・想定ツールから絞り込めます。ライセンスが MIT・Apache-2.0 などのスキルは、本文の日本語訳をこのサイトで読めて、ダウンロードもできます。`,
    },
    {
      q: "スキルはどうやって入れますか？",
      a: "各スキルのページに、入れ方を載せています。ライセンスが MIT・Apache-2.0 などのスキルは、ZIP をダウンロードするか、表示されるコマンドをコピーして、使っているツールのスキル用フォルダに置きます。それ以外のライセンスのスキルは、配布元の GitHub リポジトリへの案内を出しています。",
      more: (
        <Link href="/guide/claude-skills-tsukaikata" className="text-blue-700 underline">
          Claude のスキルの使い方（設定・入れ方・呼び出し方）
        </Link>
      ),
    },
    {
      q: "Agent Skills と MCP は何が違いますか？",
      a: "MCP は、AI を外部のサービスやデータにつなぐしくみです。スキルは、仕事の手順ややり方を AI に教えるものです。Anthropic の説明でも、MCP はつなぐ役、スキルは手順を教える役とされていて、両方を組み合わせて使えます。",
      more: (
        <Link href="/guide/skills-mcp-chigai" className="text-blue-700 underline">
          スキルと MCP・サブエージェント・プロジェクトの違い
        </Link>
      ),
    },
    {
      q: "並び順の「品質スコア」とは何ですか？",
      a: "公開されている情報から自動で計算した点数（100点満点）です。内訳は、リポジトリのスター数、最終更新の新しさ、説明文の長さ、スキル名の形式、ライセンスの明示、本文の量です。スキルの中身を動かして確かめた評価ではありません。",
    },
  ];

  return (
    <main>
      {/* 冒頭: 何のサイトか + 検索 */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/70 via-white to-white px-4 pb-10 pt-12 md:px-6 md:pt-16">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-sm font-medium tracking-wide text-blue-700">
            Agent Skills・Claude Skills の日本語データベース
          </p>
          <h1 className="mb-5 text-3xl font-bold leading-tight tracking-tight md:text-5xl">
            世界中の <span className="text-blue-600">Agent Skills</span> を、
            <span className="md:block">日本語で探す。</span>
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-600 md:text-lg">
            Claude・Claude Code・Codex などで使えるスキル{" "}
            <strong className="text-slate-900">{countText}</strong>
            を収録。日本語の説明つきで、用途・カテゴリ・想定ツールから探せます。
          </p>
          <SearchBar />
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-slate-500">検索の例:</span>
            {SEARCH_EXAMPLES.map((w) => (
              <Link
                key={w}
                href={`/search?q=${encodeURIComponent(w)}`}
                rel="nofollow"
                className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-blue-400 hover:text-blue-700"
              >
                {w}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EC事業者向けの案内（細い帯）。くわしい枠は下にある */}
      <section
        className="border-b px-4 py-3 md:px-6"
        style={{ backgroundColor: "#FFFCF4", borderColor: "#E8D9A8" }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
            style={{ backgroundColor: "#0f172a" }}
          >
            EC事業者の方へ
          </span>
          <span className="text-slate-700">
            19年・5,000社のEC支援ノウハウを{" "}
            <strong className="text-slate-900">{alselEc.length}本のAIスキル</strong>
            にまとめています。
          </span>
          <Link href="/alsel-ec-skills" className="font-bold text-amber-800 hover:underline">
            EC実務スキルを見る →
          </Link>
          <a
            href="https://alsel.co.jp/pages/alsel-ecai-lp"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-amber-800 hover:underline"
          >
            ALSEL EC AI ↗
          </a>
        </div>
      </section>

      {/* やりたいことから探す */}
      <section className="px-4 py-10 md:px-6">
        <div className="mx-auto max-w-6xl">
          <SectionHead
            title="やりたいことから探す"
            lead="資料づくり、調べもの、集客、開発の作業など、用途ごとにスキルをまとめています。"
            href="/topic"
            linkLabel={`用途・ツール別をすべて見る（${TOPICS.length}）`}
          />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {homeTopics.map((t) => (
              <Link
                key={t.slug}
                href={`/topic/${t.slug}`}
                className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center md:h-11 md:w-11 justify-center rounded-lg bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white">
                  <TopicIcon name={t.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block break-keep text-[13px] font-bold leading-snug text-slate-900 [overflow-wrap:anywhere] md:text-base">
                    {t.label}
                  </span>
                  {topicCounts[t.slug] ? (
                    <span className="block text-xs text-slate-500">
                      {topicCounts[t.slug].toLocaleString()} 件
                    </span>
                  ) : null}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* カテゴリ */}
      <section className="bg-slate-50 px-4 py-10 md:px-6">
        <div className="mx-auto max-w-6xl">
          <SectionHead
            title="カテゴリから探す"
            lead={`収録している ${countText}を、${sortedCategories.length} のカテゴリに分けています。`}
            href="/category"
            linkLabel="カテゴリ一覧"
          />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {sortedCategories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 transition md:gap-3 md:p-4 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center md:h-11 md:w-11 justify-center rounded-lg bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white">
                  <CategoryIcon slug={cat.slug} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block break-keep text-[13px] font-bold leading-snug text-slate-900 [overflow-wrap:anywhere] md:text-base">
                    {cat.name}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {cat.count.toLocaleString()} 件
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 使っているAIツールから探す */}
      <section className="px-4 py-10 md:px-6">
        <div className="mx-auto max-w-6xl">
          <SectionHead
            title="使っているAIツールから探す"
            lead="ツールごとの置き場所・使い方と、そのツール向けのスキルの一覧です。"
            href="/guide"
            linkLabel="ガイドをすべて見る"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TOOL_GUIDES.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="block font-bold text-slate-900">{g.name}</span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-600">{g.note}</span>
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">{VENDOR_GROUP_LABEL}で絞り込む:</span>
            {["claude", "openai", "gemini", "opencode", "generic"]
              .sort((a, b) => (stats.byVendor[b] ?? 0) - (stats.byVendor[a] ?? 0))
              .map((v) => (
                <Link
                  key={v}
                  href={`/search?vendor=${v}`}
                  rel="nofollow"
                  className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-blue-400 hover:text-blue-700"
                >
                  {VENDOR_LABELS[v] ?? v}
                  <span className="ml-1 text-xs text-slate-500">
                    {(stats.byVendor[v] ?? 0).toLocaleString()}
                  </span>
                </Link>
              ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            ※ {VENDOR_NOTE}
          </p>
        </div>
      </section>

      {/* 品質スコアの高いスキル */}
      <section className="bg-slate-50 px-4 py-10 md:px-6">
        <div className="mx-auto max-w-6xl">
          <SectionHead
            title="品質スコアの高いスキル"
            lead="品質スコア（自動で計算した点数）の高い順。同じリポジトリからは1件だけ載せています。"
            href="/ranking"
            linkLabel="カテゴリ別ランキング"
          />
          {popular.skills.length === 0 ? (
            <p className="text-slate-500">データを準備中です。</p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {popular.skills.map((skill) => (
                <SkillCard key={skill.id} skill={skill} />
              ))}
            </div>
          )}
          <p className="mt-6 text-center">
            <Link
              href="/directory"
              className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
            >
              全 {total.toLocaleString()} 件を見る
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </p>
        </div>
      </section>

      {/* ガイド・ランキング */}
      <section className="px-4 py-10 md:px-6">
        <div className="mx-auto max-w-6xl">
          <SectionHead
            title="ガイド・ランキング"
            lead="しくみ・作り方・使い方の解説と、品質スコア順の一覧です。"
            href="/guide"
            linkLabel="すべて見る"
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {GUIDE_LINKS.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-md"
              >
                <span className="font-bold text-slate-900">{g.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-slate-600">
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
                  className="text-blue-700 hover:underline"
                >
                  {j.label}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* ALSEL EC AI の案内（大きい枠）。探すための枠を先に出すので、冒頭には細い帯だけを置き、この枠は下に置く */}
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
                <h2 className="text-2xl md:text-3xl font-bold">ALSEL独自スキルの新着</h2>
                <p className="text-sm text-slate-500 mt-1">
                  株式会社ALSEL が作ったスキルを、更新日の新しい順に表示しています。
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {newOriginals.map((skill) => (
                <SkillCard key={skill.id} skill={skill} showDate />
              ))}
            </div>
          </div>
        </section>
      )}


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
                ZIP を直接ダウンロード
              </TrackedLink>
            </div>
          </div>
        </div>
      </section>


      {/* よくある質問 */}
      <section className="px-4 py-12 md:px-6">
        <div className="mx-auto max-w-3xl">
          <Faq items={faq} />
        </div>
      </section>

      {/* About */}
      <section className="bg-slate-50 px-4 py-14 md:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="mb-4 text-2xl font-bold md:text-3xl">Agent Skills by ALSEL について</h2>
          <p className="leading-relaxed text-slate-600">
            Agent Skills は Anthropic・OpenAI・Google・Vercel などが事実上の標準として採用する、AI エージェントの能力モジュール仕様です。本サイトは世界中の SKILL.md 形式のスキルを収集し、日本語で検索・比較できる専門データベースです。
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/about"
              className="rounded-lg bg-slate-900 px-6 py-3 text-white hover:bg-slate-700"
            >
              詳しく見る
            </Link>
            <Link
              href="/directory"
              className="rounded-lg border border-slate-300 bg-white px-6 py-3 hover:bg-slate-100"
            >
              全スキル一覧
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
