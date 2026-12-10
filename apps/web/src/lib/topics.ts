// 「用途・ツール別」のページ（/topic）の定義。
//
// 選び方は機械的: terms のどれかが「スキル名」か「日本語の説明文」に入っているスキルを集める。
// 語の決め方（2026-12-10、収録データで件数を数えて決めた）:
// - 別の意味でも使われる語は入れない。例: 「採用」（〜を採用する）、「株」（株式会社）、
//   「学習」（機械学習）、「調査」「レビュー」「ワークフロー」「認証」（広すぎる）。
// - 英数字だけの語は、前後が英数字でないときだけ一致とする（meilisearch.ts の matchesTerm）。

export type TopicGroupId = "work" | "marketing" | "creative" | "dev" | "tech";

export type Topic = {
  slug: string;
  /** ページの題・リンクに出す名前 */
  label: string;
  group: TopicGroupId;
  /** これらの語のどれかが、スキル名か日本語の説明文に入っているものを集める */
  terms: string[];
  /** アイコンの名前（components/TopicIcon.tsx の対応表にあるもの） */
  icon: string;
};

export const TOPIC_GROUPS: { id: TopicGroupId; label: string; lead: string }[] = [
  { id: "work", label: "仕事の用途", lead: "資料づくり、調べもの、事務の仕事など" },
  { id: "marketing", label: "マーケティング・EC", lead: "集客、広告、ネットショップの運営" },
  { id: "creative", label: "デザイン・制作", lead: "デザイン、画像、動画、音声" },
  { id: "dev", label: "開発の作業", lead: "レビュー、テスト、デバッグ、AI開発" },
  { id: "tech", label: "言語・ツール・サービス", lead: "使っている技術やサービスの名前から" },
];

export const TOPICS: Topic[] = [
  // --- 仕事の用途 ---
  { slug: "slides", label: "スライド・プレゼン資料", group: "work", icon: "presentation", terms: ["PowerPoint", "pptx", "スライド", "プレゼン", "Keynote", "Google Slides", "Slidev", "Marp"] },
  { slug: "excel", label: "Excel・スプレッドシート", group: "work", icon: "table", terms: ["Excel", "xlsx", "スプレッドシート", "Google Sheets", "表計算"] },
  { slug: "pdf", label: "PDF", group: "work", icon: "file-text", terms: ["PDF"] },
  { slug: "word", label: "Word・文書作成", group: "work", icon: "file-pen", terms: ["docx", "Word文書", "Wordファイル", "Microsoft Word", "文書作成", "報告書"] },
  { slug: "minutes", label: "議事録・会議", group: "work", icon: "mic", terms: ["議事録", "会議", "ミーティング", "文字起こし"] },
  { slug: "writing", label: "文章・ライティング", group: "work", icon: "pencil", terms: ["ライティング", "文章", "記事", "ブログ", "校正", "コピーライティング"] },
  { slug: "translation", label: "翻訳・多言語対応", group: "work", icon: "languages", terms: ["翻訳", "多言語", "ローカライズ", "i18n", "国際化"] },
  { slug: "research", label: "リサーチ・調査", group: "work", icon: "search", terms: ["リサーチ", "論文", "文献", "市場調査", "競合調査", "調査レポート"] },
  { slug: "email", label: "メール", group: "work", icon: "mail", terms: ["メール", "Gmail", "Outlook"] },
  { slug: "automation", label: "業務の自動化", group: "work", icon: "workflow", terms: ["自動化", "n8n", "Zapier", "RPA"] },
  { slug: "data-analysis", label: "データ分析・可視化", group: "work", icon: "chart", terms: ["データ分析", "可視化", "ダッシュボード", "pandas", "統計", "データサイエンス"] },
  { slug: "pm", label: "プロジェクト管理・PM", group: "work", icon: "kanban", terms: ["プロジェクト管理", "プロダクトマネジメント", "PRD", "ロードマップ", "スプリント", "バックログ", "ユーザーストーリー", "要件定義"] },
  { slug: "sales", label: "営業・提案", group: "work", icon: "handshake", terms: ["営業", "商談", "提案書", "見積書", "CRM", "リード獲得", "セールス"] },
  { slug: "customer-support", label: "カスタマーサポート", group: "work", icon: "headset", terms: ["カスタマーサポート", "顧客対応", "ヘルプデスク", "レビュー返信", "問い合わせ対応", "カスタマーサクセス"] },
  { slug: "accounting", label: "経理・会計", group: "work", icon: "calculator", terms: ["経理", "会計", "請求書", "簿記", "経費", "財務", "決算"] },
  { slug: "hr", label: "人事・採用", group: "work", icon: "users", terms: ["人事", "採用活動", "採用面接", "面接", "求人", "履歴書", "職務経歴書"] },
  { slug: "legal", label: "法務・契約", group: "work", icon: "scale", terms: ["契約書", "法務", "利用規約", "コンプライアンス", "GDPR", "特定商取引法", "景品表示法", "薬機法"] },
  { slug: "learning", label: "学習・教育", group: "work", icon: "graduation", terms: ["教育", "教材", "クイズ", "授業", "試験対策", "勉強", "語学"] },

  // --- マーケティング・EC ---
  { slug: "seo", label: "SEO", group: "marketing", icon: "trending", terms: ["SEO", "検索エンジン最適化", "キーワード調査"] },
  { slug: "sns", label: "SNS運用", group: "marketing", icon: "share", terms: ["SNS", "Twitter", "Instagram", "TikTok", "LinkedIn", "YouTube"] },
  { slug: "ads", label: "広告運用", group: "marketing", icon: "megaphone", terms: ["広告", "Google Ads", "Meta広告", "リスティング", "RPP"] },
  { slug: "ec", label: "EC・ネットショップ", group: "marketing", icon: "cart", terms: ["楽天", "Amazon", "Shopify", "Yahoo!ショッピング", "ECサイト", "商品ページ", "ネットショップ"] },
  { slug: "rakuten", label: "楽天市場", group: "marketing", icon: "store", terms: ["楽天", "RMS"] },
  { slug: "amazon", label: "Amazon", group: "marketing", icon: "package", terms: ["Amazon", "セラーセントラル"] },
  { slug: "shopify", label: "Shopify", group: "marketing", icon: "bag", terms: ["Shopify"] },
  { slug: "content-marketing", label: "コンテンツマーケティング", group: "marketing", icon: "layout", terms: ["コンテンツマーケティング", "コンテンツ戦略", "ランディングページ", "LP", "メルマガ", "ニュースレター"] },

  // --- デザイン・制作 ---
  { slug: "ui-design", label: "UI・Webデザイン", group: "creative", icon: "pen-tool", terms: ["UI", "UX", "デザインシステム", "Figma", "ワイヤーフレーム", "Tailwind"] },
  { slug: "image-generation", label: "画像生成・画像編集", group: "creative", icon: "image", terms: ["画像生成", "画像編集", "Stable Diffusion", "Midjourney", "DALL-E", "Imagen", "イラスト"] },
  { slug: "video", label: "動画制作", group: "creative", icon: "clapperboard", terms: ["動画", "映像", "ffmpeg", "Remotion", "字幕", "ショート動画"] },
  { slug: "diagram", label: "図・ダイアグラム", group: "creative", icon: "network", terms: ["ダイアグラム", "Mermaid", "draw.io", "drawio", "Excalidraw", "フローチャート", "アーキテクチャ図", "構成図"] },
  { slug: "audio", label: "音声・音楽", group: "creative", icon: "music", terms: ["音声", "音楽", "ポッドキャスト", "TTS", "音声合成", "読み上げ"] },
  { slug: "game", label: "ゲーム開発", group: "creative", icon: "gamepad", terms: ["ゲーム開発", "Unity", "Godot", "Unreal", "ゲームデザイン"] },

  // --- 開発の作業 ---
  { slug: "code-review", label: "コードレビュー", group: "dev", icon: "git-pull-request", terms: ["コードレビュー", "code review", "プルリクエスト", "PRレビュー"] },
  { slug: "testing", label: "テスト", group: "dev", icon: "flask", terms: ["テスト", "pytest", "Jest", "Vitest", "E2E", "TDD"] },
  { slug: "debugging", label: "デバッグ", group: "dev", icon: "bug", terms: ["デバッグ", "バグ", "エラー調査", "トラブルシューティング"] },
  { slug: "refactoring", label: "リファクタリング", group: "dev", icon: "wrench", terms: ["リファクタリング", "コード品質", "技術的負債"] },
  { slug: "git", label: "Git・GitHub", group: "dev", icon: "git-branch", terms: ["Git", "GitHub", "コミット", "ブランチ"] },
  { slug: "documentation", label: "ドキュメント作成", group: "dev", icon: "book", terms: ["README", "ドキュメント作成", "ドキュメント生成", "ドキュメントを作成", "ドキュメントを生成", "API仕様", "仕様書", "技術文書", "設計書"] },
  { slug: "security", label: "セキュリティ診断", group: "dev", icon: "shield", terms: ["脆弱性", "セキュリティ", "OWASP", "ペネトレーション"] },
  { slug: "browser-automation", label: "ブラウザ操作・スクレイピング", group: "dev", icon: "globe", terms: ["ブラウザ", "Playwright", "Puppeteer", "スクレイピング", "Selenium", "クローラ"] },
  { slug: "api", label: "API設計・連携", group: "dev", icon: "plug", terms: ["API設計", "REST API", "GraphQL", "OpenAPI", "Webhook", "gRPC"] },
  { slug: "database", label: "データベース・SQL", group: "dev", icon: "database", terms: ["SQL", "データベース", "PostgreSQL", "MySQL", "Supabase", "Prisma", "MongoDB"] },
  { slug: "devops", label: "CI/CD・インフラ", group: "dev", icon: "server", terms: ["CI/CD", "GitHub Actions", "Docker", "Kubernetes", "Terraform", "デプロイ"] },
  { slug: "mcp", label: "MCP", group: "dev", icon: "blocks", terms: ["MCP", "Model Context Protocol"] },
  { slug: "ai-agent", label: "AIエージェント開発", group: "dev", icon: "bot", terms: ["サブエージェント", "マルチエージェント", "LangChain", "LangGraph", "エージェント開発", "Agent SDK"] },
  { slug: "prompt", label: "プロンプト設計", group: "dev", icon: "message", terms: ["プロンプト"] },
  { slug: "skill-creation", label: "スキルの作成・管理", group: "dev", icon: "sparkles", terms: ["スキルを作成", "スキル作成", "スキルの作成", "skill-creator", "SKILL.md"] },
  { slug: "rag", label: "RAG・ナレッジ検索", group: "dev", icon: "file-search", terms: ["RAG", "ベクトル検索", "埋め込み", "ナレッジベース"] },

  // --- 言語・ツール・サービス ---
  { slug: "react", label: "React・Next.js", group: "tech", icon: "atom", terms: ["React", "Next.js", "Nextjs"] },
  { slug: "vue", label: "Vue・Nuxt", group: "tech", icon: "code", terms: ["Vue", "Nuxt"] },
  { slug: "typescript", label: "TypeScript・JavaScript", group: "tech", icon: "braces", terms: ["TypeScript", "JavaScript", "Node.js"] },
  { slug: "python", label: "Python", group: "tech", icon: "code", terms: ["Python", "Django", "FastAPI", "Flask"] },
  { slug: "rust", label: "Rust", group: "tech", icon: "cpu", terms: ["Rust"] },
  { slug: "go", label: "Go", group: "tech", icon: "code", terms: ["Go言語", "Golang", "Go"] },
  { slug: "java", label: "Java・Kotlin", group: "tech", icon: "coffee", terms: ["Java", "Kotlin", "Spring"] },
  { slug: "swift", label: "Swift・iOS", group: "tech", icon: "smartphone", terms: ["Swift", "SwiftUI", "iOS", "Xcode"] },
  { slug: "android", label: "Android", group: "tech", icon: "smartphone", terms: ["Android", "Jetpack Compose"] },
  { slug: "flutter", label: "Flutter・React Native", group: "tech", icon: "layers", terms: ["Flutter", "React Native", "Expo"] },
  { slug: "php", label: "PHP・Laravel・WordPress", group: "tech", icon: "code", terms: ["PHP", "Laravel", "WordPress"] },
  { slug: "ruby", label: "Ruby・Rails", group: "tech", icon: "gem", terms: ["Ruby", "Rails"] },
  { slug: "dotnet", label: "C#・.NET", group: "tech", icon: "hash", terms: ["C#", ".NET", "ASP.NET"] },
  { slug: "aws", label: "AWS", group: "tech", icon: "cloud", terms: ["AWS", "Amazon Web Services", "Lambda", "S3"] },
  { slug: "azure", label: "Azure", group: "tech", icon: "cloud", terms: ["Azure"] },
  { slug: "gcp", label: "Google Cloud", group: "tech", icon: "cloud", terms: ["Google Cloud", "GCP", "BigQuery", "Firebase"] },
  { slug: "cloudflare", label: "Cloudflare・Vercel", group: "tech", icon: "zap", terms: ["Cloudflare", "Vercel"] },
  { slug: "notion", label: "Notion", group: "tech", icon: "notebook", terms: ["Notion"] },
  { slug: "slack", label: "Slack", group: "tech", icon: "message", terms: ["Slack"] },
  { slug: "obsidian", label: "Obsidian", group: "tech", icon: "notebook", terms: ["Obsidian"] },
  { slug: "google-workspace", label: "Google Workspace", group: "tech", icon: "calendar", terms: ["Google Workspace", "Googleドキュメント", "Google Docs", "Googleカレンダー", "Google Drive", "Gmail"] },
  { slug: "stripe", label: "Stripe・決済", group: "tech", icon: "credit-card", terms: ["Stripe", "決済"] },
  { slug: "web3", label: "ブロックチェーン・Web3", group: "tech", icon: "link", terms: ["ブロックチェーン", "Web3", "スマートコントラクト", "Solidity", "暗号資産"] },
  { slug: "finance", label: "金融・投資", group: "tech", icon: "landmark", terms: ["株価", "株式投資", "銘柄", "投資", "金融", "トレード", "為替"] },
];

/** トップページの「やりたいことから探す」に出すもの（この順に並べる） */
export const HOME_TOPIC_SLUGS = [
  "slides",
  "excel",
  "pdf",
  "writing",
  "minutes",
  "research",
  "data-analysis",
  "automation",
  "seo",
  "ec",
  "ui-design",
  "image-generation",
  "video",
  "code-review",
  "testing",
  "mcp",
];

const BY_SLUG = new Map(TOPICS.map((t) => [t.slug, t]));

export function getTopic(slug: string): Topic | undefined {
  return BY_SLUG.get(slug);
}

export function topicsInGroup(group: TopicGroupId): Topic[] {
  return TOPICS.filter((t) => t.group === group);
}

/**
 * 語が文字列に入っているかを見る。
 * 英数字だけの語（EC、SEO、UI など）は、前後が英数字でないときだけ一致とする
 * （"EC" が "ECS" や "Ecto" に当たらないように）。
 */
export function matchesTerm(term: string, text: string): boolean {
  if (/^[A-Za-z0-9 .+#&/-]+$/.test(term)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
    return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i").test(text);
  }
  return text.includes(term);
}

/** スキル名・説明文に、そのトピックの語が入っているか */
export function topicMatches(
  topic: Topic,
  skill: { name?: string | null; description_ja?: string | null },
): boolean {
  const text = `${skill.name ?? ""} ${skill.description_ja ?? ""}`;
  return topic.terms.some((t) => matchesTerm(t, text));
}

/** スキル名に、そのトピックの語が入っているか（並べるときに先に出す） */
export function topicMatchesName(
  topic: Topic,
  skill: { name?: string | null },
): boolean {
  const name = skill.name ?? "";
  return topic.terms.some((t) => matchesTerm(t, name));
}

/** そのスキルに当てはまるトピック（スキルのページの「関連する用途・ツール」用） */
export function topicsForSkill(
  skill: { name?: string | null; description_ja?: string | null },
  limit = 6,
): Topic[] {
  const byName: Topic[] = [];
  const byDesc: Topic[] = [];
  for (const t of TOPICS) {
    if (topicMatchesName(t, skill)) byName.push(t);
    else if (topicMatches(t, skill)) byDesc.push(t);
  }
  return [...byName, ...byDesc].slice(0, limit);
}
