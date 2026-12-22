import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { getAlselEcCount, getStats } from "@/lib/meilisearch";
import { alselEcTitle, skillCountText } from "@/lib/site-copy";
import {
  SITE_URL,
  SITE_NAME,
  SITE_DEFAULT_TITLE,
  ORG_NAME,
  ORG_LEGAL_NAME,
  ORG_URL,
  ORG_LOGO_URL,
} from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Search } from "lucide-react";

const HEADER_NAV = [
  { href: "/category", label: "カテゴリ" },
  { href: "/topic", label: "用途・ツール別" },
  { href: "/ranking", label: "ランキング" },
  { href: "/new", label: "新着" },
  { href: "/guide", label: "ガイド" },
  { href: "/directory", label: "全スキル" },
];

// プレビューのデプロイでは計測タグを読み込まない（確認中の操作が本番の集計に混ざるため）
const GA_ID = process.env.VERCEL_ENV === "preview" ? undefined : process.env.NEXT_PUBLIC_GA_ID;
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;

// ここの値は全ページの上限になる（ページ側で 86400 と書いても、短いほうが使われる）。
// 300 秒だと、巡回が続くあいだ全ページが 5 分おきに作り直され、ISR の書き込みに課金される。
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getStats();
  const countText = skillCountText(stats.totalSkills);
  const description = `世界中から収集した Agent Skills ${countText}を日本語で検索・比較。Claude・Codex・Gemini CLI などで使う Agent Skills を、用途・カテゴリから探せる専門データベースです。`;
  const ogDescription = `世界中から収集した Agent Skills ${countText}を日本語で検索・比較できる専門データベース。`;

  return {
    title: {
      default: SITE_DEFAULT_TITLE,
      // 子ルートセグメントの `title` (文字列) にサフィックスを 1 回だけ付与する。
      // 子ページ側では「ページ固有名のみ」を返すこと (例: skill.name, "カテゴリ一覧" など)。
      template: `%s | ${SITE_NAME}`,
    },
    description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: "/",
      types: {
        "application/rss+xml": [
          { url: "/feed.xml", title: "ALSEL独自スキルの新着" },
        ],
      },
    },
    openGraph: {
      title: SITE_DEFAULT_TITLE,
      description: ogDescription,
      url: SITE_URL,
      siteName: SITE_NAME,
      type: "website",
      locale: "ja_JP",
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_DEFAULT_TITLE,
      description: ogDescription,
    },
    icons: {
      icon: "/favicon.ico",
      apple: "/apple-touch-icon.png",
    },
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [stats, alselEcCount] = await Promise.all([
    getStats(),
    getAlselEcCount(),
  ]);
  const count = stats.totalSkills.toLocaleString();

  // 全ページに乗せるサイト共通の構造化データ:
  // - WebSite (potentialAction.SearchAction でサイト内検索を Google に伝える)
  // - Organization (ALSEL Inc.)
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: ["agent-skills.jp", "Agent Skills"],
    url: SITE_URL,
    inLanguage: "ja",
    description: "世界中の Agent Skills を日本語で検索・比較できる専門データベース。",
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: ORG_NAME,
    legalName: ORG_LEGAL_NAME,
    url: ORG_URL,
    logo: ORG_LOGO_URL,
    sameAs: [SITE_URL],
  };

  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        <JsonLd data={[websiteJsonLd, organizationJsonLd]} />
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="flex items-center gap-3 py-2 lg:gap-6">
              <Link
                href="/"
                className="flex shrink-0 items-center hover:opacity-80"
                aria-label="Agent Skills by ALSEL — ホームへ"
              >
                <Image
                  src="/logo.svg"
                  alt="Agent Skills by ALSEL"
                  width={1672}
                  height={500}
                  priority
                  className="h-9 w-auto sm:h-11"
                />
              </Link>
              {/* どのページからでも検索できるように、ヘッダーに検索窓を置く（JavaScript なしで動く普通のフォーム） */}
              <form
                action="/search"
                method="get"
                role="search"
                className="relative ml-auto min-w-0 flex-1 sm:max-w-sm lg:ml-0 lg:max-w-md"
              >
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  name="q"
                  aria-label="スキルを検索"
                  placeholder="スキルを検索（例: PDF、楽天、レビュー）"
                  className="w-full rounded-full border border-slate-300 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </form>
              <nav
                aria-label="メインメニュー"
                className="ml-auto hidden items-center gap-5 whitespace-nowrap text-sm text-slate-600 lg:flex"
              >
                {HEADER_NAV.map((n) => (
                  <Link key={n.href} href={n.href} className="hover:text-slate-900">
                    {n.label}
                  </Link>
                ))}
              </nav>
            </div>
            {/* 狭い画面では、メニューを2段目に横並び（はみ出す分は横にスクロール） */}
            <nav
              aria-label="メインメニュー"
              className="-mx-4 flex gap-5 overflow-x-auto whitespace-nowrap px-4 pb-2 text-sm text-slate-600 lg:hidden"
            >
              {HEADER_NAV.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-slate-900">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t border-slate-200 mt-12">
          <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 text-sm text-slate-600">
            <div>
              <div className="font-bold text-slate-900 text-base">
                Agent Skills by ALSEL
              </div>
              <div className="mt-1 text-slate-500">AI時代のスキル大全。</div>
              {stats.totalSkills > 0 && (
                <div className="mt-1 text-slate-500">
                  現在 <strong>{count}</strong> 件を収録
                </div>
              )}
              <div className="mt-3 text-xs text-slate-500">
                運営：株式会社ALSEL（19年・5,000社のEC支援実績）
              </div>
              <div className="mt-1 text-xs">© 2026 株式会社ALSEL</div>
            </div>

            <div>
              <div className="font-bold text-slate-900 mb-3">サイト内</div>
              <div className="flex flex-col gap-2">
                <Link href="/" className="hover:text-slate-900">トップ</Link>
                <Link href="/alsel-ec-skills" className="hover:text-slate-900">
                  {alselEcTitle(alselEcCount)}
                </Link>
                <Link href="/find-skills" className="hover:text-slate-900">
                  find-skills（AIエージェント向け）
                </Link>
                <Link href="/directory" className="hover:text-slate-900">
                  全スキル一覧
                </Link>
                <Link href="/category" className="hover:text-slate-900">
                  カテゴリ一覧
                </Link>
                <Link href="/topic" className="hover:text-slate-900">
                  用途・ツール別に探す
                </Link>
                <Link href="/new" className="hover:text-slate-900">
                  新着スキル
                </Link>
                <Link href="/guide" className="hover:text-slate-900">
                  まとめ・ガイド
                </Link>
                <Link href="/ranking" className="hover:text-slate-900">
                  カテゴリ別ランキング
                </Link>
                <Link href="/why" className="hover:text-slate-900">
                  Agent Skills by ALSEL を選ぶ理由
                </Link>
                <Link href="/about" className="hover:text-slate-900">About</Link>
                <Link href="/terms" className="hover:text-slate-900">利用規約</Link>
                <Link href="/privacy" className="hover:text-slate-900">プライバシー</Link>
                <Link href="/takedown" className="hover:text-slate-900">削除依頼</Link>
              </div>
            </div>

            <div>
              <div className="font-bold text-slate-900 mb-3">
                ALSEL運営の他メディア
              </div>
              <div className="flex flex-col gap-2">
                <a
                  href="https://uruchikara.jp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900"
                >
                  うるチカラ（EC×AIメディア） ↗
                </a>
                <a
                  href="https://nomanaichikara.jp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900"
                >
                  飲まないチカラ（ノンアル・節酒メディア） ↗
                </a>
              </div>
            </div>

            <div>
              <div className="font-bold text-slate-900 mb-3">株式会社ALSEL</div>
              <div className="flex flex-col gap-2">
                <a
                  href="https://alsel.co.jp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900"
                >
                  ALSEL コーポレートサイト ↗
                </a>
                <a
                  href="https://alsel.co.jp/pages/alsel-ecai-lp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900"
                >
                  ALSEL EC AI（EC × AI コンサル） ↗
                </a>
                <a
                  href="https://alsel.co.jp/pages/contact"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900"
                >
                  ALSELへのお問い合わせ ↗
                </a>
                <a
                  href="mailto:info@alsel.co.jp"
                  className="hover:text-slate-900 text-slate-500 text-xs mt-1"
                >
                  サイトに関する問い合わせ：info@alsel.co.jp
                </a>
              </div>
            </div>
          </div>
        </footer>
        <SpeedInsights />
        <Analytics />
      </body>
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
      {CLARITY_ID && (
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${CLARITY_ID}");`}
        </Script>
      )}
    </html>
  );
}
