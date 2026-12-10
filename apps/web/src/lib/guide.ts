// まとめページ（/guide, /ranking）の定義と共通ヘルパ。
// 選び方はすべて機械的（品質スコア・スター数・ライセンス・更新日）。ページの「選び方」欄と同じ内容にしておく。

import type { Metadata } from "next";
import type { Skill } from "./meilisearch";
import { CATEGORY_LABELS } from "./meilisearch";
import { SITE_NAME, SITE_URL, canonical } from "./seo";

/** 公式ドキュメントを確認した日（冒頭の解説に出す） */
export const DOCS_CHECKED_DATE = "2026-12-08";
export const DOCS_CHECKED_LABEL = "2026年12月8日";

/** 2026-12-10 に書いたページ・直した記述で確認した日（そのとき原文を取り直して照合した文書だけに使う） */
export const DOCS_RECHECKED = { date: "2026-12-10", label: "2026年12月10日" } as const;

/** 同じリポジトリから載せる上限 */
export const PER_REPO_LIMIT = 2;

/** 確認した公式ドキュメント */
export const OFFICIAL_DOCS = {
  spec: { label: "Agent Skills（agentskills.io）", url: "https://agentskills.io/home" },
  specDetail: { label: "Agent Skills の仕様", url: "https://agentskills.io/specification" },
  claudeCode: { label: "Claude Code ドキュメント「Skills」", url: "https://code.claude.com/docs/en/skills" },
  claudeCodePlugins: { label: "Claude Code ドキュメント「Discover plugins」", url: "https://code.claude.com/docs/en/discover-plugins" },
  claudePlatform: { label: "Claude 開発者向けドキュメント「Agent Skills」", url: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview" },
  claudeHelpUse: { label: "Claude ヘルプ「Use Skills in Claude」", url: "https://support.claude.com/en/articles/12512180-use-skills-in-claude" },
  claudeHelpCreate: { label: "Claude ヘルプ「Creating custom Skills」", url: "https://support.claude.com/en/articles/12512198-creating-custom-skills" },
  codex: { label: "OpenAI「Build skills」", url: "https://learn.chatgpt.com/docs/build-skills" },
  gemini: { label: "Gemini CLI ドキュメント「Agent Skills」", url: "https://geminicli.com/docs/cli/skills/" },
  geminiTutorial: { label: "Gemini CLI ドキュメント「Get started with Agent Skills」", url: "https://geminicli.com/docs/cli/tutorials/skills-getting-started/" },
  claudeBestPractices: { label: "Claude 開発者向けドキュメント「Skill authoring best practices」", url: "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices" },
  claudeCodeFeatures: { label: "Claude Code ドキュメント「Extend Claude Code」", url: "https://code.claude.com/docs/en/features-overview" },
  claudeHelpWhat: { label: "Claude ヘルプ「What are Skills?」", url: "https://support.claude.com/en/articles/12512176-what-are-skills" },
  claudeSkillsExplained: { label: "Anthropic「Skills explained」", url: "https://claude.com/resources/articles/skills-explained" },
  copilotConcept: { label: "GitHub Docs「Agent skills」", url: "https://docs.github.com/en/copilot/concepts/customizations/agent-skills" },
  copilotAdd: { label: "GitHub Docs「Adding agent skills for GitHub Copilot」", url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills" },
  copilotCli: { label: "GitHub Docs「Adding agent skills for GitHub Copilot CLI」", url: "https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills" },
  vscode: { label: "VS Code ドキュメント「Use Agent Skills in VS Code」", url: "https://code.visualstudio.com/docs/agent-customization/agent-skills" },
  vscodeReference: { label: "VS Code ドキュメント「Agent Skills reference」", url: "https://code.visualstudio.com/docs/agents/reference/agent-skills-reference" },
} as const;

export type GuideLink = { href: string; title: string; summary: string };

/** 職種別ページの定義。terms のどれかがスキル名か説明文に入っているものを選ぶ。 */
export type JobGuide = {
  slug: string;
  /** 職種名（「営業」など） */
  label: string;
  /** ページの題に使う言い方（「営業の仕事」など） */
  lead: string;
  terms: string[];
  /** 絞り込むカテゴリ（空なら全カテゴリ） */
  categories: string[];
  /** ALSEL独自スキルの枠: all=EC・マーケティングの独自スキルを全部対象 / terms=同じ語が入っているもの */
  originals: "all" | "terms";
  /** カテゴリ別ランキングへの案内に使うカテゴリ */
  relatedCategories: string[];
};

export const JOB_GUIDES: JobGuide[] = [
  {
    slug: "eigyo",
    label: "営業",
    lead: "営業の仕事",
    terms: ["営業", "商談", "提案書", "見積書", "CRM", "リード獲得", "セールス", "見込み客", "Salesforce", "HubSpot"],
    categories: ["business", "ecommerce-marketing", "productivity", "documentation"],
    originals: "terms",
    relatedCategories: ["business", "productivity"],
  },
  {
    slug: "marketing",
    label: "マーケティング",
    lead: "マーケティングの仕事",
    terms: ["マーケティング", "SEO", "広告", "SNS", "コピーライティング", "ランディングページ", "コンテンツ戦略"],
    categories: ["ecommerce-marketing", "business", "media-audio"],
    originals: "terms",
    relatedCategories: ["ecommerce-marketing", "media-audio"],
  },
  {
    slug: "ec-unei",
    label: "EC運営",
    lead: "ネットショップ運営の仕事",
    // 「EC」だけの語は使わない（説明文に「EC事業では…」と一言添えただけの無関係なスキルに当たるため）
    terms: ["ECサイト", "Shopify", "WooCommerce", "Magento", "商品ページ"],
    categories: [],
    originals: "all",
    relatedCategories: ["ecommerce-marketing"],
  },
  {
    slug: "keiri-somu",
    label: "経理・総務",
    lead: "経理・総務の仕事",
    terms: ["経理", "会計", "簿記", "請求書", "財務", "経費", "人事", "給与", "契約書", "議事録"],
    categories: ["business", "productivity", "documentation", "data-analysis"],
    originals: "terms",
    relatedCategories: ["business", "documentation"],
  },
  {
    slug: "design",
    label: "デザイン",
    lead: "デザインの仕事",
    terms: ["デザイン", "UI", "Figma", "ロゴ", "配色", "スライド"],
    categories: ["design-creative"],
    originals: "terms",
    relatedCategories: ["design-creative", "media-audio"],
  },
  {
    slug: "kaihatsu",
    label: "開発",
    lead: "ソフトウェア開発の仕事",
    terms: ["コードレビュー", "テスト", "デバッグ", "リファクタリング", "Git", "API設計"],
    categories: ["development", "devops", "security"],
    originals: "terms",
    relatedCategories: ["development", "devops", "security", "ai-development"],
  },
];

export function getJobGuide(slug: string): JobGuide | undefined {
  return JOB_GUIDES.find((j) => j.slug === slug);
}

/** ガイド一覧（/guide と、各ページ下の「ほかのまとめ」に出す） */
export const GUIDE_LINKS: GuideLink[] = [
  {
    href: "/guide/agent-skills-toha",
    title: "Agent Skills とは",
    summary: "しくみ、SKILL.md の書き方の決まり、対応しているAIツールを公式ドキュメントをもとに整理。",
  },
  {
    href: "/guide/claude-skills-tsukaikata",
    title: "Claude Skills の使い方",
    summary: "Claude アプリでの設定、スキルの入れ方、呼び出し方、Claude Code との関係。",
  },
  {
    href: "/guide/claude-skills-tsukurikata",
    title: "Claude Skills の作り方",
    summary: "SKILL.md の書き方、name と description の決まり、アプリと Claude Code での作り方。",
  },
  {
    href: "/guide/skills-mcp-chigai",
    title: "Agent Skills と MCP の違い",
    summary: "MCP・サブエージェント・コマンド・プロジェクト・プロンプトとの違いと使い分け。",
  },
  {
    href: "/guide/claude-skills-osusume",
    title: "Claude Skills おすすめ一覧",
    summary: "Claude 向けに収録したスキルを、品質スコア順に並べた一覧。",
  },
  {
    href: "/guide/claude-code-skills",
    title: "Claude Code Skills 一覧・使い方",
    summary: "置き場所・呼び出し方と、開発向けスキルの品質スコア順の一覧。",
  },
  {
    href: "/guide/codex-skills",
    title: "Codex Skills 一覧・使い方",
    summary: "置き場所・呼び出し方と、OpenAI（Codex）向けスキルの品質スコア順の一覧。",
  },
  {
    href: "/guide/github-copilot-skills",
    title: "GitHub Copilot の Agent Skills",
    summary: "使える場所、置き場所、SKILL.md の決まり、VS Code と CLI での使い方。",
  },
  {
    href: "/guide/gemini-cli-skills",
    title: "Gemini CLI の Agent Skills",
    summary: "置き場所、使われ方、管理のコマンドと、Gemini 向けスキルの一覧。",
  },
  {
    href: "/guide/shokushu",
    title: "職種別のスキル",
    summary: "営業・マーケティング・EC運営・経理総務・デザイン・開発の6つ。",
  },
  {
    href: "/ranking",
    title: "カテゴリ別ランキング",
    summary: `${Object.keys(CATEGORY_LABELS).length}カテゴリそれぞれの品質スコア順。`,
  },
];

// ---------------------------------------------------------------------------
// 構造化データ
// ---------------------------------------------------------------------------

export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "ホーム", path: "/" }, ...crumbs].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: c.path === "/" ? SITE_URL : canonical(c.path),
    })),
  };
}

export function itemListJsonLd(opts: {
  path: string;
  name: string;
  skills: Pick<Skill, "slug" | "name">[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${canonical(opts.path)}#list`,
    name: opts.name,
    url: canonical(opts.path),
    numberOfItems: opts.skills.length,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: opts.skills.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: canonical(`/skill/${s.slug}`),
      name: s.name,
    })),
  };
}

/** リンクの一覧（/guide、/ranking など、スキルではなくページを並べる一覧）用 */
export function pageListJsonLd(opts: {
  path: string;
  name: string;
  pages: { href: string; title: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${canonical(opts.path)}#list`,
    name: opts.name,
    url: canonical(opts.path),
    numberOfItems: opts.pages.length,
    itemListElement: opts.pages.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: canonical(p.href),
      name: p.title,
    })),
  };
}

// ---------------------------------------------------------------------------
// metadata
// ---------------------------------------------------------------------------


export function guideMetadata(opts: {
  path: string;
  title: string;
  description: string;
}): Metadata {
  const url = canonical(opts.path);
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${opts.title} | ${SITE_NAME}`,
      description: opts.description,
      url,
      siteName: SITE_NAME,
      type: "article",
      locale: "ja_JP",
    },
    twitter: {
      card: "summary_large_image",
      title: `${opts.title} | ${SITE_NAME}`,
      description: opts.description,
    },
  };
}
