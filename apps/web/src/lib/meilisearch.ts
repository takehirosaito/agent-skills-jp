// Meilisearch クライアント & 検索ヘルパ

import { officialOf, type OfficialKey } from "./official";
import { Meilisearch } from "meilisearch";
import { unstable_cache } from "next/cache";
import { PERMISSIVE_LICENSES } from "./license";
import { normalizeQuery, queryLocales } from "./searchQuery";
import { engineQuery, relevanceScore, splitQueryParts } from "./searchRank";
import { stripCredit } from "./text";
import {
  TOPICS,
  matchesTerm,
  topicMatches,
  topicMatchesName,
  type Topic,
} from "./topics";

export { matchesTerm };

const host =
  process.env.NEXT_PUBLIC_MEILI_HOST ?? "http://127.0.0.1:7700";
const apiKey =
  process.env.NEXT_PUBLIC_MEILI_SEARCH_KEY ?? "";

const client = new Meilisearch({ host, apiKey });
const index = client.index("skills");

// サイトでデフォルト非表示にする属性群:
// - is_template: 量産テンプレ系 (Auto-activating skill for X. Triggers on: ... パターン)
// - is_internal: 特定組織の内部リポでしか使えないスキル (Claude 判定)
// - is_off_topic: 文芸/占い/ゲームfan/思想家フレームワーク等 AI/dev/業務に無関係 (Claude 判定)
// - is_duplicate: 同一スキルの fork コピー。canonical(最も star 多い等)1件のみ表示
// - is_chinese_leak: 日本語翻訳に中国語が混入(ひらがな 0)。再翻訳待ち
// Meilisearch の != は値が一致しないドキュメント (フィールド未定義含む) も返す。
const EXCLUDE_HIDDEN = [
  "is_template != true",
  "is_internal != true",
  "is_off_topic != true",
  "is_duplicate != true",
  "is_chinese_leak != true",
];

// 一覧・カードで使う項目。本文（content_full / content_full_ja）は1件で数十KBあるので、
// 一覧の問い合わせでは取らない。
const CARD_FIELDS = [
  "id",
  "slug",
  "name",
  "description_ja",
  "description_original",
  "category",
  "vendor",
  "author",
  "repo_name",
  "repo_url",
  "raw_url",
  "github_stars",
  "quality_score",
  "last_updated",
  "license",
  "language_original",
  "is_original",
  "is_featured",
  "title_ja",
];

export type Skill = {
  id: string;
  slug: string;
  name: string;
  description_ja: string;
  description_original: string;
  category: string;
  vendor: string;
  author: string;
  repo_name: string;
  repo_url: string;
  raw_url: string;
  github_stars: number;
  quality_score: number;
  last_updated: string | null;
  license: string | null;
  language_original: string;
  install_command?: string;
  content_full?: string;
  content_full_ja?: string | null;
  is_original?: boolean;
  is_featured?: boolean;
  /** ALSEL独自スキルの成り立ち。クレジット文の出し分けに使う（field だけ EC 支援の実績に触れる） */
  source_type?: "field" | "video" | "editorial";
  /** 参考元の URL（ALSEL独自スキルで、もとにした公開資料があるとき） */
  source_url?: string;
  /** 題に足す一言説明（全角換算で 30 字以内）。機械的な題が途中で切れるスキルにだけ入っている */
  title_ja?: string;
  /** 検索エンジンに載せない（日本語訳が壊れているページ）。sitemap からも外す */
  noindex?: boolean;
  /** 日本語訳の機械点検で当てはまった理由（packages/pipeline/translation_check.py） */
  translation_issue?: string[];
};

export const CATEGORY_LABELS: Record<string, string> = {
  "ai-development": "LLM・AI開発",
  development: "ソフトウェア開発",
  "data-analysis": "データ・分析",
  devops: "DevOps・インフラ",
  security: "セキュリティ",
  "ecommerce-marketing": "EC・マーケティング",
  "design-creative": "デザイン・クリエイティブ",
  "media-audio": "音声・動画・メディア",
  business: "ビジネス・経営",
  productivity: "個人生産性",
  documentation: "ドキュメント",
  education: "教育・学習",
  misc: "その他",
};

export const CATEGORY_ICONS: Record<string, string> = {
  "ai-development": "🤖",
  development: "💻",
  "data-analysis": "📊",
  devops: "⚙️",
  security: "🔒",
  "ecommerce-marketing": "🛒",
  "design-creative": "🎨",
  "media-audio": "🎬",
  business: "💼",
  productivity: "✅",
  documentation: "📝",
  education: "🎓",
  misc: "📦",
};

export type Stats = {
  totalSkills: number;
  byVendor: Record<string, number>;
  byCategory: Record<string, number>;
  byLicense: { permissive: number; restrictive: number; unknown: number };
  lastUpdated: string | null;
};

export async function getStats(): Promise<Stats> {
  try {
    // 検索キーには stats アクションが無いため、facet 検索で集計
    const [facets, latest] = await Promise.all([
      index.search("", {
        filter: EXCLUDE_HIDDEN,
        facets: ["vendor", "category", "license"],
        limit: 0,
      }),
      index
        .search("", {
          filter: EXCLUDE_HIDDEN,
          sort: ["last_updated:desc"],
          limit: 1,
          attributesToRetrieve: ["last_updated"],
        })
        .catch(() => null),
    ]);

    const byVendor = (facets.facetDistribution?.vendor ?? {}) as Record<
      string,
      number
    >;
    const byCategory = (facets.facetDistribution?.category ?? {}) as Record<
      string,
      number
    >;
    const licenseDist = (facets.facetDistribution?.license ?? {}) as Record<
      string,
      number
    >;

    const total =
      facets.estimatedTotalHits ??
      Object.values(byVendor).reduce((a, b) => a + b, 0);

    // ライセンスを 3 カテゴリに集約
    const byLicense = { permissive: 0, restrictive: 0, unknown: 0 };
    let licenseAccountedFor = 0;
    for (const [name, count] of Object.entries(licenseDist)) {
      licenseAccountedFor += count;
      if (PERMISSIVE_LICENSES.has(name)) byLicense.permissive += count;
      else if (name === "NOASSERTION") byLicense.unknown += count;
      else byLicense.restrictive += count;
    }
    // license 属性が無いドキュメント分は unknown へ加算
    const missingLicense = Math.max(0, total - licenseAccountedFor);
    byLicense.unknown += missingLicense;

    const lastUpdated =
      (latest?.hits?.[0] as { last_updated?: string } | undefined)?.last_updated ?? null;

    return {
      totalSkills: total,
      byVendor,
      byCategory,
      byLicense,
      lastUpdated,
    };
  } catch {
    return {
      totalSkills: 0,
      byVendor: {},
      byCategory: {},
      byLicense: { permissive: 0, restrictive: 0, unknown: 0 },
      lastUpdated: null,
    };
  }
}

export async function getFeaturedSkills(limit: number) {
  try {
    // ALSEL 独自スキルを最優先で取得し、足りない分は quality_score 順で埋める
    const [originals, rest] = await Promise.all([
      index.search("", {
        filter: ["is_original = true", ...EXCLUDE_HIDDEN],
        sort: ["quality_score:desc"],
        limit,
        attributesToRetrieve: CARD_FIELDS,
      }),
      index.search("", {
        filter: ["is_original != true", ...EXCLUDE_HIDDEN],
        sort: ["quality_score:desc"],
        limit,
        attributesToRetrieve: CARD_FIELDS,
      }),
    ]);
    const merged = [
      ...(originals.hits as unknown as Skill[]),
      ...(rest.hits as unknown as Skill[]),
    ];
    return merged.slice(0, limit);
  } catch {
    return [] as Skill[];
  }
}

/**
 * ALSEL独自スキルかつ category=ecommerce-marketing のスキル全件を取得。
 * /alsel-ec-skills 特集ページとトップページのEC特集セクションで使用。
 * 注: slug は Meilisearch の sortable に含まれていないため quality_score のみで並べる。
 */
const ALSEL_EC_FILTER = [
  "is_original = true",
  'category = "ecommerce-marketing"',
  ...EXCLUDE_HIDDEN,
];

/** ALSEL独自・EC実務スキルの件数（「◯選」の表記に使う）。取れなければ 0。 */
export async function getAlselEcCount(): Promise<number> {
  try {
    const result = await index.search("", {
      filter: ALSEL_EC_FILTER,
      limit: 0,
    });
    return result.estimatedTotalHits ?? 0;
  } catch {
    return 0;
  }
}

export async function getAlselEcSkills(): Promise<Skill[]> {
  try {
    const result = await index.search("", {
      filter: ALSEL_EC_FILTER,
      sort: ["quality_score:desc"],
      limit: 200,
      attributesToRetrieve: CARD_FIELDS,
    });
    return result.hits as unknown as Skill[];
  } catch {
    return [] as Skill[];
  }
}

/**
 * スキルページ用。無いときは null、検索エンジンに届かないときは例外のまま返す。
 * スキルページは CDN に 1 日おぼえさせるので、一時的な不調を「404」としておぼえてしまわないように、
 * 「無い」と「取れなかった」を分ける（例外は 500 になり、CDN はおぼえない）。
 */
export async function getSkillBySlugOrThrow(slug: string): Promise<Skill | null> {
  const res = await index.search("", {
    filter: [`slug = "${slug.replace(/"/g, '\\"')}"`, ...EXCLUDE_HIDDEN],
    limit: 1,
  });
  return (res.hits[0] as unknown as Skill) ?? null;
}

export async function getSkillBySlug(slug: string): Promise<Skill | null> {
  try {
    return await getSkillBySlugOrThrow(slug);
  } catch {
    return null;
  }
}

// 関連スキルを選ぶときに、語として弱い（どのスキルにも出てくる）ものは検索語から外す
const RELATED_STOP_WORDS = new Set([
  "skill", "skills", "agent", "agents", "ai", "the", "for", "and", "with",
  "to", "of", "a", "an", "in", "on", "by", "use", "using", "jp",
]);

/** slug から検索語を作る。末尾の衝突回避用ハッシュ（-a1b2c3）と数字だけの語は落とす。 */
export function relatedTermsFromSlug(slug: string): string[] {
  return slug
    .replace(/-[0-9a-f]{6}$/, "")
    .split(/[-_\s]+/)
    .filter((t) => t && !RELATED_STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

// 検索の一致度（Meilisearch の _rankingScore、0〜1）がこれ未満のものは「関連」に入れない。
// 実データで確かめた目安: 0.3 未満は語が1つかすった程度で、内容は無関係なことが多い。
const RELATED_MIN_SCORE_SAME_CATEGORY = 0.3;
// 別カテゴリから補うときは、より厳しくする（語のほとんどが一致するものだけ）。
const RELATED_MIN_SCORE_OTHER_CATEGORY = 0.6;

export type RelatedSkills = {
  /** 語の近さで選んだ関連スキル */
  related: Skill[];
  /** 関連が少ないときに並べる、同じカテゴリの品質スコア上位 */
  sameCategory: Skill[];
};

/**
 * 関連スキルを選ぶ。
 * 1. 同じカテゴリの中で、スキル名（slug）の語が近いもの（一致度の高い順）。
 * 2. 足りなければ、別カテゴリから語がよく一致するもので補う。
 * 3. それでも min 件に届かないときは、同じカテゴリの品質スコア上位を別枠（sameCategory）で返す。
 *    関連の枠に、語の近くないスキルを混ぜることはしない。
 */
export async function getRelatedSkills(
  skill: Pick<Skill, "id" | "slug" | "category">,
  limit: number,
  min = 3,
): Promise<RelatedSkills> {
  const terms = relatedTermsFromSlug(skill.slug);
  const notSelf = `id != "${skill.id}"`;
  const related: Skill[] = [];
  const seen = new Set<string>([skill.id]);

  type Scored = Skill & { _rankingScore?: number };
  const pick = (hits: Scored[], minScore: number) => {
    for (const h of hits) {
      if (related.length >= limit) break;
      if (seen.has(h.id) || (h._rankingScore ?? 0) < minScore) continue;
      seen.add(h.id);
      related.push(h);
    }
  };

  try {
    if (terms.length > 0) {
      const q = terms.join(" ");
      const base = {
        ...queryLocales(q),
        limit: limit * 2,
        matchingStrategy: "last" as const,
        showRankingScore: true,
        attributesToSearchOn: ["name", "description_ja", "description_original"],
        attributesToRetrieve: CARD_FIELDS,
      };
      const same = await index.search(q, {
        ...base,
        filter: [`category = "${skill.category}"`, notSelf, ...EXCLUDE_HIDDEN],
      });
      pick(same.hits as unknown as Scored[], RELATED_MIN_SCORE_SAME_CATEGORY);

      if (related.length < limit) {
        const other = await index.search(q, {
          ...base,
          filter: [`category != "${skill.category}"`, notSelf, ...EXCLUDE_HIDDEN],
        });
        pick(other.hits as unknown as Scored[], RELATED_MIN_SCORE_OTHER_CATEGORY);
      }
    }

    let sameCategory: Skill[] = [];
    if (related.length < min) {
      const res = await index.search("", {
        filter: [`category = "${skill.category}"`, notSelf, ...EXCLUDE_HIDDEN],
        sort: ["quality_score:desc", "github_stars:desc"],
        limit: limit + related.length,
        attributesToRetrieve: CARD_FIELDS,
      });
      sameCategory = (res.hits as unknown as Skill[])
        .filter((h) => !seen.has(h.id))
        .slice(0, limit - related.length);
    }
    return { related, sameCategory };
  } catch {
    return { related, sameCategory: [] };
  }
}

export async function getCategories() {
  try {
    const facets = await index.search("", {
      filter: EXCLUDE_HIDDEN,
      facets: ["category"],
      limit: 0,
    });
    const dist = (facets.facetDistribution?.category ?? {}) as Record<
      string,
      number
    >;
    // すべての既知カテゴリを表示(0件でも表示)
    const allKeys = new Set([
      ...Object.keys(CATEGORY_LABELS),
      ...Object.keys(dist),
    ]);
    return Array.from(allKeys).map((slug) => ({
      slug,
      name: CATEGORY_LABELS[slug] ?? slug,
      icon: CATEGORY_ICONS[slug] ?? "📦",
      count: dist[slug] ?? 0,
    }));
  } catch {
    return Object.keys(CATEGORY_LABELS).map((slug) => ({
      slug,
      name: CATEGORY_LABELS[slug],
      icon: CATEGORY_ICONS[slug],
      count: 0,
    }));
  }
}

// ---------------------------------------------------------------------------
// 語での検索: 検索エンジンの結果を候補にして、こちらで確かめて並べ直す
// （理由と決まりは searchRank.ts）
// ---------------------------------------------------------------------------

/** 候補として受け取る上限（検索エンジンの関連度の高い順にこの件数まで） */
const RANK_CANDIDATE_CAP = 1000;
/** 語が入っているものが 1 件も無いときに、検索エンジンの結果から出す上限 */
const RANK_FALLBACK_LIMIT = 100;

type RankedRow = {
  id: string;
  category: string;
  quality_score?: number;
  github_stars?: number;
  last_updated?: string | null;
  /** 語の当たり具合（searchRank.ts の relevanceScore）。検索エンジンの順のままのときは 0 */
  score: number;
};

const RANK_FIELDS = [
  "id",
  "slug",
  "name",
  "title_ja",
  "description_ja",
  "description_original",
  "author",
  "category",
  "quality_score",
  "github_stars",
  "last_updated",
];

/**
 * 語での検索。関連度の高い順に並べた行を返す。
 * 語が無いとき、どの段でも 1 件も残らないときは null（検索エンジンの順をそのまま使う。
 * 打ち間違いの「exel」で excel を出すのは、この最後の段）。
 */
async function rankedSearch(
  q: string,
  filter: string[],
): Promise<{ rows: RankedRow[]; capped: boolean } | null> {
  const parts = splitQueryParts(q);
  if (parts.length === 0) return null;
  const base = {
    ...queryLocales(q),
    matchingStrategy: "all" as const,
    filter,
    // こちらで確かめる欄だけを探させる。区分（vendor）やカテゴリの名前だけに当たったものが
    // 候補の上限を埋めて、語を含むスキルが候補から漏れるのを防ぐ（「claude」で数千件が区分だけに当たる）
    attributesToSearchOn: ["name", "description_ja", "description_original", "author"],
  };
  const engineQ = engineQuery(parts);
  const res = await index.search(engineQ, {
    ...base,
    limit: RANK_CANDIDATE_CAP,
    attributesToRetrieve: RANK_FIELDS,
  });
  type Candidate = Omit<RankedRow, "score"> & {
    slug?: string;
    name?: string;
    title_ja?: string;
    description_ja?: string;
    description_original?: string;
    author?: string;
  };
  const candidates = res.hits as unknown as Candidate[];
  const rows: RankedRow[] = [];
  for (const c of candidates) {
    const score = relevanceScore(parts, c);
    if (score > 0) {
      rows.push({
        id: c.id,
        category: c.category,
        quality_score: c.quality_score,
        github_stars: c.github_stars,
        last_updated: c.last_updated,
        score,
      });
    }
  }
  rows.sort(
    (a, b) =>
      b.score - a.score ||
      (b.quality_score ?? 0) - (a.quality_score ?? 0) ||
      (b.github_stars ?? 0) - (a.github_stars ?? 0),
  );
  const capped = (res.estimatedTotalHits ?? 0) > candidates.length;
  if (rows.length > 0) return { rows, capped };

  // 語がそのまま入っているものが無い。送り仮名の違いなど、検索エンジンの区切り方でだけ当たるものを、
  // 1〜2 文字違いで当たったものを除いて、検索エンジンの順のまま出す。
  const loose = await index.search(engineQ, {
    ...base,
    limit: RANK_FALLBACK_LIMIT,
    showRankingScoreDetails: true,
    attributesToRetrieve: ["id", "category", "quality_score", "github_stars", "last_updated"],
  });
  type Loose = Omit<RankedRow, "score"> & {
    _rankingScoreDetails?: { typo?: { typoCount?: number } };
  };
  const exact = (loose.hits as unknown as Loose[])
    .filter((h) => (h._rankingScoreDetails?.typo?.typoCount ?? 0) === 0)
    .map((h) => ({
      id: h.id,
      category: h.category,
      quality_score: h.quality_score,
      github_stars: h.github_stars,
      last_updated: h.last_updated,
      score: 0,
    }));
  return exact.length > 0 ? { rows: exact, capped: false } : null;
}

/** id の並びのとおりに、カード用の項目を取る */
async function skillsByIds(ids: string[]): Promise<Skill[]> {
  if (ids.length === 0) return [];
  const res = await index.search("", {
    filter: [`id IN [${ids.map((i) => `"${i.replace(/"/g, '\\"')}"`).join(", ")}]`],
    limit: ids.length,
    attributesToRetrieve: CARD_FIELDS,
  });
  const byId = new Map((res.hits as unknown as Skill[]).map((s) => [s.id, s]));
  return ids.map((i) => byId.get(i)).filter((s): s is Skill => !!s);
}

export async function searchSkills(
  query: string,
  opts: {
    vendor?: string;
    category?: string;
    limit?: number;
    offset?: number;
  } = {},
) {
  const filters: string[] = [...EXCLUDE_HIDDEN];
  if (opts.vendor) filters.push(`vendor = "${opts.vendor}"`);
  if (opts.category) filters.push(`category = "${opts.category}"`);
  const q = normalizeQuery(query);
  try {
    const ranked = await rankedSearch(q, filters);
    if (ranked) {
      const offset = opts.offset ?? 0;
      const ids = ranked.rows.slice(offset, offset + (opts.limit ?? 30)).map((r) => r.id);
      return { hits: await skillsByIds(ids), total: ranked.rows.length, facets: {} };
    }
    const res = await index.search(q, {
      ...queryLocales(q),
      filter: filters,
      facets: ["vendor", "category"],
      limit: opts.limit ?? 30,
      offset: opts.offset ?? 0,
      // 全クエリ語必須(lindera で 楽天 が [楽, 天] に分解されて
      // "last" だと「楽」だけで音楽系などにヒットしてしまうのを防ぐ)
      matchingStrategy: "all",
      attributesToRetrieve: CARD_FIELDS,
      attributesToHighlight: ["name", "description_ja"],
      highlightPreTag: "<mark>",
      highlightPostTag: "</mark>",
    });
    return {
      hits: res.hits as unknown as Skill[],
      total: res.estimatedTotalHits ?? 0,
      facets: res.facetDistribution ?? {},
    };
  } catch {
    return { hits: [] as Skill[], total: 0, facets: {} };
  }
}

export async function listSkills(opts: {
  vendor?: string;
  category?: string;
  limit?: number;
  offset?: number;
  sort?: string;
  /** ALSEL 独自スキルをトップに固定するか(品質スコア順の場合のみ有効) */
  pinOriginals?: boolean;
}) {
  const filters: string[] = [...EXCLUDE_HIDDEN];
  if (opts.vendor) filters.push(`vendor = "${opts.vendor}"`);
  if (opts.category) filters.push(`category = "${opts.category}"`);
  const sort = opts.sort ?? "quality_score:desc";

  // 独自スキルピン留め: 1 ページ目 (offset 0) では常に ALSEL 独自スキルを
  // 先頭に出す。ソート種別に依存しない (stars 順/更新日順でも上に固定)。
  // 2 ページ目以降は重複を避けるためピン留めしない。
  const shouldPin = opts.pinOriginals !== false && (opts.offset ?? 0) === 0;

  try {
    if (shouldPin) {
      const baseFilter = filters.length ? filters.join(" AND ") : "";
      const originalsFilter = baseFilter
        ? `(${baseFilter}) AND is_original = true`
        : "is_original = true";
      const restFilter = baseFilter
        ? `(${baseFilter}) AND is_original != true`
        : "is_original != true";
      const [originals, rest] = await Promise.all([
        // ALSEL独自スキルは全件（最大200件）先頭にピン留め
        index.search("", {
          filter: originalsFilter,
          sort: [sort],
          limit: 200,
          attributesToRetrieve: CARD_FIELDS,
        }),
        index.search("", {
          filter: restFilter,
          sort: [sort],
          limit: opts.limit ?? 50,
          attributesToRetrieve: CARD_FIELDS,
        }),
      ]);
      const merged = [
        ...(originals.hits as unknown as Skill[]),
        ...(rest.hits as unknown as Skill[]),
      ].slice(0, opts.limit ?? 50);
      return {
        hits: merged,
        total:
          (rest.estimatedTotalHits ?? 0) + (originals.estimatedTotalHits ?? 0),
      };
    }

    const res = await index.search("", {
      filter: filters.length ? filters : undefined,
      sort: [sort],
      limit: opts.limit ?? 50,
      offset: opts.offset ?? 0,
      attributesToRetrieve: CARD_FIELDS,
    });
    return {
      hits: res.hits as unknown as Skill[],
      total: res.estimatedTotalHits ?? 0,
    };
  } catch {
    return { hits: [] as Skill[], total: 0 };
  }
}

/**
 * 新着スキル。更新日（last_updated）の新しい順。
 * - scope "original": ALSEL独自スキルだけ（更新日はスキルを公開・改訂した日）
 * - scope "all": 全体（収集スキルの更新日は、原本リポジトリの最終更新日）
 * 更新日が入っていないスキルは Meilisearch の並べ替えで末尾に回るので、先頭の N 件には出ない。
 */
export async function getNewSkills(opts: {
  scope: "original" | "all";
  limit: number;
}): Promise<Skill[]> {
  try {
    const res = await index.search("", {
      filter:
        opts.scope === "original"
          ? ["is_original = true", ...EXCLUDE_HIDDEN]
          : EXCLUDE_HIDDEN,
      sort: ["last_updated:desc", "quality_score:desc"],
      limit: opts.limit,
      attributesToRetrieve: CARD_FIELDS,
    });
    return (res.hits as unknown as Skill[]).filter((s) => !!s.last_updated);
  } catch {
    return [] as Skill[];
  }
}

/** sitemap 用。表示対象の全スキルの slug と更新日だけを取る。 */
export async function listSkillUrls(): Promise<
  { slug: string; last_updated: string | null }[]
> {
  const PAGE = 1000;
  const HARD_CAP = 50000; // sitemap 1ファイルの上限。超えたら generateSitemaps で分割が要る
  type Hit = { slug: string; last_updated?: string | null };
  const page = async (offset: number) => {
    const res = await index.search("", {
      // noindex のページ（日本語訳が壊れているもの）は sitemap に載せない
      filter: [...EXCLUDE_HIDDEN, "noindex != true"],
      sort: ["quality_score:desc"],
      limit: PAGE,
      offset,
      attributesToRetrieve: ["slug", "last_updated"],
    });
    return {
      hits: res.hits as unknown as Hit[],
      total: res.estimatedTotalHits ?? 0,
    };
  };

  // 1 ページ目で全体の件数を知り、残りは同時に取る。
  // 順番に取ると、件数に比例して時間がかかる。
  const first = await page(0);
  const total = Math.min(first.total, HARD_CAP);
  const offsets: number[] = [];
  for (let offset = PAGE; offset < total; offset += PAGE) offsets.push(offset);
  const rest = await Promise.all(offsets.map((o) => page(o)));

  // 念のため、同じ slug が 2 回出ても 1 回だけ載せる
  const seen = new Set<string>();
  const out: { slug: string; last_updated: string | null }[] = [];
  for (const p of [first, ...rest]) {
    for (const h of p.hits) {
      if (seen.has(h.slug)) continue;
      seen.add(h.slug);
      out.push({ slug: h.slug, last_updated: h.last_updated ?? null });
    }
  }
  return out;
}

/** カテゴリごとの、いちばん新しい更新日（sitemap の lastModified 用）。無ければ null。 */
export async function getLatestUpdateByCategory(): Promise<
  Record<string, string | null>
> {
  const entries = await Promise.all(
    Object.keys(CATEGORY_LABELS).map(async (slug) => {
      try {
        const res = await index.search("", {
          filter: [`category = "${slug}"`, ...EXCLUDE_HIDDEN],
          sort: ["last_updated:desc"],
          limit: 1,
          attributesToRetrieve: ["last_updated"],
        });
        const v = (res.hits[0] as { last_updated?: string } | undefined)
          ?.last_updated;
        return [slug, v ?? null] as const;
      } catch {
        return [slug, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

// ---------------------------------------------------------------------------
// まとめページ（/guide, /ranking）用
// ---------------------------------------------------------------------------

// まとめページに載せる候補の条件（ページの「選び方」に同じ内容を書いている）:
// - サイトに表示していて、検索エンジン向けに公開しているもの（noindex でない）
// - 寛容ライセンス（本文をサイトで読める・ダウンロードできる）
// - ALSEL独自スキルは入れない（品質スコアを機械的に計算していないため。別枠で出す）
const GUIDE_BASE_FILTER = [
  ...EXCLUDE_HIDDEN,
  "noindex != true",
  "is_original != true",
  `license IN [${Array.from(PERMISSIVE_LICENSES)
    .map((l) => `"${l}"`)
    .join(", ")}]`,
];

/** 並び順: 品質スコア → スター数 → 更新日（いずれも大きい・新しい順） */
const GUIDE_SORT = ["quality_score:desc", "github_stars:desc", "last_updated:desc"];

function hasJapaneseDescription(s: Pick<Skill, "description_ja">): boolean {
  return /[぀-ヿ]/.test(s.description_ja ?? "");
}

/** 同じリポジトリから perRepo 件までに絞って、先頭 limit 件を返す */
function capPerRepo(skills: Skill[], limit: number, perRepo: number): Skill[] {
  const count = new Map<string, number>();
  const out: Skill[] = [];
  for (const s of skills) {
    const key = s.repo_name || s.repo_url || s.id;
    const n = count.get(key) ?? 0;
    if (n >= perRepo) continue;
    count.set(key, n + 1);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

function compareGuide(a: Skill, b: Skill): number {
  return (
    (b.quality_score ?? 0) - (a.quality_score ?? 0) ||
    (b.github_stars ?? 0) - (a.github_stars ?? 0) ||
    (b.last_updated ?? "").localeCompare(a.last_updated ?? "")
  );
}

export type RankedResult = {
  /** 選ばれたスキル（順位順） */
  skills: Skill[];
  /** 条件に合った候補の件数（選ぶ前） */
  candidates: number;
};

/**
 * 品質スコア順のランキング。カテゴリで絞れる。
 * 同じリポジトリのスキルは perRepo 件まで。
 */
export async function getRankedSkills(opts: {
  categories?: string[];
  vendor?: string;
  limit: number;
  perRepo?: number;
}): Promise<RankedResult> {
  const filter = [...GUIDE_BASE_FILTER];
  if (opts.categories?.length) {
    filter.push(
      `category IN [${opts.categories.map((c) => `"${c}"`).join(", ")}]`,
    );
  }
  if (opts.vendor) filter.push(`vendor = "${opts.vendor}"`);
  try {
    const res = await index.search("", {
      filter,
      sort: GUIDE_SORT,
      // 1リポジトリに偏っても limit 件を確保できるよう、多めに取る
      limit: Math.max(200, opts.limit * 10),
      attributesToRetrieve: CARD_FIELDS,
    });
    const hits = (res.hits as unknown as Skill[]).filter(hasJapaneseDescription);
    return {
      skills: capPerRepo(hits, opts.limit, opts.perRepo ?? 2),
      candidates: res.estimatedTotalHits ?? hits.length,
    };
  } catch {
    return { skills: [], candidates: 0 };
  }
}

// 表示していて検索エンジン向けに公開しているスキルを全件読む（語での絞り込み用）。
// 検索エンジン（Meilisearch）の日本語の分かち書きでは「営業」のような短い語を取りこぼすので、
// 全部読んで、こちらで文字の一致を見る。ページは1日1回しか作り直さないので負荷は小さい。
// まとめページ（職種別）と、用途・ツール別のページ（/topic）で共通に使う。
let allVisibleCache: { at: number; promise: Promise<Skill[]> } | null = null;
const ALL_VISIBLE_TTL_MS = 10 * 60 * 1000;

async function loadAllVisible(): Promise<Skill[]> {
  const PAGE = 1000;
  const out: Skill[] = [];
  for (let offset = 0; offset < 50000; offset += PAGE) {
    const res = await index.search("", {
      filter: [...EXCLUDE_HIDDEN, "noindex != true"],
      sort: GUIDE_SORT,
      limit: PAGE,
      offset,
      attributesToRetrieve: CARD_FIELDS,
    });
    const hits = res.hits as unknown as Skill[];
    out.push(...hits);
    if (hits.length < PAGE) break;
  }
  return out;
}

function getAllVisible(): Promise<Skill[]> {
  const now = Date.now();
  if (allVisibleCache && now - allVisibleCache.at < ALL_VISIBLE_TTL_MS) {
    return allVisibleCache.promise;
  }
  const promise = loadAllVisible().catch((e) => {
    allVisibleCache = null;
    throw e;
  });
  allVisibleCache = { at: now, promise };
  return promise;
}

/** まとめページの候補（GUIDE_BASE_FILTER と同じ条件）。並びは GUIDE_SORT のまま。 */
async function getGuideCandidates(): Promise<Skill[]> {
  const all = await getAllVisible();
  return all.filter(
    (s) =>
      !s.is_original &&
      PERMISSIVE_LICENSES.has(s.license ?? "") &&
      hasJapaneseDescription(s),
  );
}

/**
 * ツールを作っている会社自身のリポジトリのスキル（品質スコア順）。
 * 条件はまとめページの候補と同じ（寛容ライセンス・日本語の説明あり・検索エンジン向けに公開）。
 * anyLicense のときは、ライセンスを確認できていないものも入れる
 * （OpenAI の公式リポジトリは、このサイトでライセンスを確認できていないものがほとんどのため）。
 * 同じリポジトリからの件数は絞らない（公式のリポジトリは数が少ないため）。
 */
export async function getOfficialSkills(opts: {
  official: OfficialKey;
  limit: number;
  anyLicense?: boolean;
}): Promise<RankedResult> {
  try {
    const all = opts.anyLicense
      ? (await getAllVisible()).filter((s) => !s.is_original && hasJapaneseDescription(s))
      : await getGuideCandidates();
    const matched = all.filter((s) => officialOf(s.repo_name) === opts.official);
    matched.sort(compareGuide);
    return { skills: matched.slice(0, opts.limit), candidates: matched.length };
  } catch {
    return { skills: [], candidates: 0 };
  }
}

/**
 * 語で選ぶランキング（職種別ページ用）。
 * 指定の語のどれかがスキル名か説明文に入っているものを、品質スコア順に並べる。
 */
export async function getSkillsByTerms(opts: {
  terms: string[];
  categories?: string[];
  limit: number;
  perRepo?: number;
}): Promise<RankedResult> {
  try {
    const all = await getGuideCandidates();
    const cats = opts.categories?.length ? new Set(opts.categories) : null;
    const matched = all.filter((s) => {
      if (cats && !cats.has(s.category)) return false;
      const text = `${s.name ?? ""} ${s.description_ja ?? ""}`;
      return opts.terms.some((t) => matchesTerm(t, text));
    });
    matched.sort(compareGuide);
    return {
      skills: capPerRepo(matched, opts.limit, opts.perRepo ?? 2),
      candidates: matched.length,
    };
  } catch {
    return { skills: [], candidates: 0 };
  }
}

/**
 * ALSEL独自スキルを更新日の新しい順に。語を渡すと、その語が入っているものだけ。
 * （独自スキルは品質スコアを計算していないので、ランキングとは別枠で出す）
 */
export async function getOriginalSkills(opts: {
  limit: number;
  category?: string;
  terms?: string[];
}): Promise<RankedResult> {
  const filter = ["is_original = true", "noindex != true", ...EXCLUDE_HIDDEN];
  if (opts.category) filter.push(`category = "${opts.category}"`);
  try {
    const res = await index.search("", {
      filter,
      sort: ["last_updated:desc"],
      limit: 300,
      attributesToRetrieve: CARD_FIELDS,
    });
    let hits = res.hits as unknown as Skill[];
    if (opts.terms?.length) {
      hits = hits.filter((s) => {
        // 説明文の末尾に付くクレジット文に入っている語では選ばない
        const desc = stripCredit(s.description_ja ?? "");
        const text = `${s.name ?? ""} ${desc}`;
        return opts.terms!.some((t) => matchesTerm(t, text));
      });
    }
    return { skills: hits.slice(0, opts.limit), candidates: hits.length };
  } catch {
    return { skills: [], candidates: 0 };
  }
}

// ---------------------------------------------------------------------------
// 用途・ツール別のページ（/topic）用
// ---------------------------------------------------------------------------

export type TopicResult = {
  /** 収集スキル（スキル名に語が入っているものを先に、その中は品質スコア順） */
  skills: Skill[];
  /** ALSEL独自スキル（新しい順）。品質スコアを計算していないので別枠 */
  originals: Skill[];
  /** 語が当たった件数（独自スキルを含む。選ぶ前） */
  total: number;
};

/**
 * 用途・ツール別の一覧。topic.terms のどれかが、スキル名か日本語の説明文に入っているもの。
 * 並び順: スキル名に語が入っているもの → 説明文だけに入っているもの。それぞれの中は
 * 品質スコア → スター数 → 更新日。同じリポジトリのスキルは perRepo 件まで。
 */
export async function getTopicSkills(
  topic: Topic,
  opts: { limit: number; perRepo?: number; originalsLimit?: number },
): Promise<TopicResult> {
  try {
    return await topicSkillsCached(
      topic.slug,
      opts.limit,
      opts.perRepo ?? 3,
      opts.originalsLimit ?? 6,
    );
  } catch {
    return { skills: [], originals: [], total: 0 };
  }
}

async function computeTopicSkills(
  slug: string,
  limit: number,
  perRepo: number,
  originalsLimit: number,
): Promise<TopicResult> {
  const topic = TOPICS.find((t) => t.slug === slug);
  if (!topic) throw new Error(`unknown topic: ${slug}`);
  const all = await getAllVisible();
  // 0件は「取れなかった」とみなす（空の結果を1日おぼえてしまわないように）
  if (all.length === 0) throw new Error("no skills loaded");
  const matched = all.filter((s) => topicMatches(topic, s));
  const originals = matched
    .filter((s) => s.is_original)
    .sort((a, b) => (b.last_updated ?? "").localeCompare(a.last_updated ?? ""));
  const rest = matched.filter((s) => !s.is_original && hasJapaneseDescription(s));
  const inName = rest.filter((s) => topicMatchesName(topic, s)).sort(compareGuide);
  const inDesc = rest.filter((s) => !topicMatchesName(topic, s)).sort(compareGuide);
  return {
    skills: capPerRepo([...inName, ...inDesc], limit, perRepo),
    originals: originals.slice(0, originalsLimit),
    total: matched.length,
  };
}

// 全件を読んで選ぶので、結果を1日おぼえておく（ページは1時間おきに作り直されるため）。
// 引数（slug・件数）ごとに別々におぼえる。失敗は例外のまま返し、失敗した結果はおぼえない。
const topicSkillsCached = unstable_cache(computeTopicSkills, ["topic-skills-v1"], {
  revalidate: 86400,
});

async function countTopics(): Promise<Record<string, number>> {
  const all = await getAllVisible();
  if (all.length === 0) throw new Error("no skills loaded");
  const out: Record<string, number> = {};
  for (const t of TOPICS) out[t.slug] = 0;
  for (const s of all) {
    for (const t of TOPICS) {
      if (topicMatches(t, s)) out[t.slug]++;
    }
  }
  return out;
}

// 件数は全件を読んで数えるので、結果を1日おぼえておく（トップページは1時間おきに作り直すため）。
// 失敗したときは例外のまま返し、失敗した結果はおぼえない。
const countTopicsCached = unstable_cache(countTopics, ["topic-counts-v1"], {
  revalidate: 86400,
});

/** すべてのトピックの件数（slug → 件数）。取れなければ空。 */
export async function getTopicCounts(): Promise<Record<string, number>> {
  try {
    return await countTopicsCached();
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// ページ送りのある一覧（カテゴリ・全スキル一覧）用
// ---------------------------------------------------------------------------

export const SORT_OPTIONS = {
  quality: { label: "品質スコア順", sort: "quality_score:desc" },
  stars: { label: "スター数順", sort: "github_stars:desc" },
  new: { label: "新着順", sort: "last_updated:desc" },
} as const;

export type SortKey = keyof typeof SORT_OPTIONS;

export function isSortKey(v: string | undefined): v is SortKey {
  return !!v && v in SORT_OPTIONS;
}

/**
 * ページ送りのある一覧。ALSEL独自スキルを先頭に固定し、そのあとに残りを並べる。
 * どのページでも重複・抜けが出ないよう、独自スキルの件数ぶん残りの開始位置をずらす。
 */
export async function listSkillsPaged(opts: {
  category?: string;
  vendor?: string;
  sort?: SortKey;
  page: number;
  perPage: number;
}): Promise<{ hits: Skill[]; total: number; totalPages: number }> {
  const base: string[] = [...EXCLUDE_HIDDEN];
  if (opts.vendor) base.push(`vendor = "${opts.vendor}"`);
  if (opts.category) base.push(`category = "${opts.category}"`);
  const sort = [SORT_OPTIONS[opts.sort ?? "quality"].sort];
  const offset = (Math.max(1, opts.page) - 1) * opts.perPage;
  const origFilter = [...base, "is_original = true"];
  const restFilter = [...base, "is_original != true"];

  try {
    const origCount =
      (await index.search("", { filter: origFilter, limit: 0 })).estimatedTotalHits ?? 0;
    const origTake = Math.max(0, Math.min(opts.perPage, origCount - offset));
    const restOffset = Math.max(0, offset - origCount);
    const restTake = opts.perPage - origTake;
    const [orig, rest] = await Promise.all([
      origTake > 0
        ? index.search("", {
            filter: origFilter,
            sort,
            limit: origTake,
            offset,
            attributesToRetrieve: CARD_FIELDS,
          })
        : Promise.resolve(null),
      index.search("", {
        filter: restFilter,
        sort,
        limit: restTake,
        offset: restOffset,
        attributesToRetrieve: CARD_FIELDS,
      }),
    ]);
    const total = origCount + (rest.estimatedTotalHits ?? 0);
    return {
      hits: [
        ...((orig?.hits ?? []) as unknown as Skill[]),
        ...(rest.hits as unknown as Skill[]),
      ],
      total,
      totalPages: Math.max(1, Math.ceil(total / opts.perPage)),
    };
  } catch {
    return { hits: [], total: 0, totalPages: 1 };
  }
}

// ---------------------------------------------------------------------------
// 検索ページ（絞り込み・並べ替え・ページ送り）用
// ---------------------------------------------------------------------------

export type SearchSort = "relevance" | SortKey;

export type SearchFilters = {
  category?: string;
  vendor?: string;
  /** 本文をこのサイトで読める・ダウンロードできるもの（寛容ライセンス）だけ */
  openOnly?: boolean;
  /** ALSEL独自スキルだけ */
  originalOnly?: boolean;
};

const PERMISSIVE_FILTER = `license IN [${Array.from(PERMISSIVE_LICENSES)
  .map((l) => `"${l}"`)
  .join(", ")}]`;

function searchFilterList(f: SearchFilters, skip?: "category" | "vendor"): string[] {
  const out: string[] = [...EXCLUDE_HIDDEN];
  if (f.category && skip !== "category") out.push(`category = "${f.category}"`);
  if (f.vendor && skip !== "vendor") out.push(`vendor = "${f.vendor}"`);
  if (f.openOnly) out.push(PERMISSIVE_FILTER);
  if (f.originalOnly) out.push("is_original = true");
  return out;
}

/** 語で検索して並べ替えるときに、並べ替えの対象にする上限（関連度の高い順にこの件数まで） */
export const SEARCH_SORT_CAP = 1000;

/**
 * 検索ページ用の検索。
 * - 語なし: 条件に合う全件を、指定の順（既定は品質スコア順）で。
 * - 語あり・関連度順: 検索エンジンの順。
 * - 語あり・並べ替えあり: 関連度の高い順に SEARCH_SORT_CAP 件までを取り、その中で並べ替える。
 * カテゴリの件数は、カテゴリ自身の絞り込みを外して数える（選び直せるように）。
 */
export async function searchSkillsAdvanced(
  query: string,
  opts: SearchFilters & { sort?: SearchSort; page: number; perPage: number },
): Promise<{
  hits: Skill[];
  total: number;
  totalPages: number;
  facets: { category: Record<string, number> };
  /** 並べ替えの対象を上限で切ったか */
  capped: boolean;
}> {
  const q = normalizeQuery(query);
  const sort: SearchSort = opts.sort ?? (q ? "relevance" : "quality");
  const offset = (Math.max(1, opts.page) - 1) * opts.perPage;
  const filter = searchFilterList(opts);
  const common = { matchingStrategy: "all" as const, ...queryLocales(q) };
  const empty = {
    hits: [] as Skill[],
    total: 0,
    totalPages: 1,
    facets: { category: {} },
    capped: false,
  };

  try {
    const ranked = await rankedSearch(q, searchFilterList(opts, "category"));
    if (ranked) {
      // カテゴリの件数は、カテゴリ自身の絞り込みを掛ける前の行から数える
      const category: Record<string, number> = {};
      for (const r of ranked.rows) category[r.category] = (category[r.category] ?? 0) + 1;
      let rows = opts.category
        ? ranked.rows.filter((r) => r.category === opts.category)
        : ranked.rows;
      if (sort !== "relevance") {
        const key = (r: RankedRow): number | string =>
          sort === "stars"
            ? (r.github_stars ?? 0)
            : sort === "new"
              ? (r.last_updated ?? "")
              : (r.quality_score ?? 0);
        rows = [...rows].sort((a, b) => {
          const ka = key(a);
          const kb = key(b);
          return ka < kb ? 1 : ka > kb ? -1 : 0;
        });
      }
      const ids = rows.slice(offset, offset + opts.perPage).map((r) => r.id);
      return {
        hits: await skillsByIds(ids),
        total: rows.length,
        totalPages: Math.max(1, Math.ceil(rows.length / opts.perPage)),
        facets: { category },
        capped: ranked.capped,
      };
    }

    const facetCount = async (facet: "category" | "vendor") => {
      const res = await index.search(q, {
        ...common,
        filter: searchFilterList(opts, facet),
        facets: [facet],
        limit: 0,
      });
      return (res.facetDistribution?.[facet] ?? {}) as Record<string, number>;
    };

    const main = async (): Promise<{ hits: Skill[]; total: number; capped: boolean }> => {
      if (!q || sort === "relevance") {
        const res = await index.search(q, {
          ...common,
          filter,
          ...(q ? {} : { sort: [SORT_OPTIONS[sort === "relevance" ? "quality" : sort].sort] }),
          limit: opts.perPage,
          offset,
          attributesToRetrieve: CARD_FIELDS,
        });
        return {
          hits: res.hits as unknown as Skill[],
          total: res.estimatedTotalHits ?? 0,
          capped: false,
        };
      }
      // 語あり・並べ替えあり: まず並べ替えに使う値だけを取り、こちらで並べ替えてから、そのページの分だけ取り直す
      type Light = {
        id: string;
        quality_score?: number;
        github_stars?: number;
        last_updated?: string | null;
      };
      const light = await index.search(q, {
        ...common,
        filter,
        limit: SEARCH_SORT_CAP,
        attributesToRetrieve: ["id", "quality_score", "github_stars", "last_updated"],
      });
      const rows = light.hits as unknown as Light[];
      const key = (r: Light): number | string =>
        sort === "stars"
          ? (r.github_stars ?? 0)
          : sort === "new"
            ? (r.last_updated ?? "")
            : (r.quality_score ?? 0);
      rows.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        return ka < kb ? 1 : ka > kb ? -1 : 0;
      });
      const ids = rows.slice(offset, offset + opts.perPage).map((r) => r.id);
      const total = light.estimatedTotalHits ?? rows.length;
      if (ids.length === 0) return { hits: [], total, capped: total > rows.length };
      const page = await index.search("", {
        filter: [`id IN [${ids.map((i) => `"${i.replace(/"/g, '\\"')}"`).join(", ")}]`],
        limit: ids.length,
        attributesToRetrieve: CARD_FIELDS,
      });
      const byId = new Map((page.hits as unknown as Skill[]).map((s) => [s.id, s]));
      return {
        hits: ids.map((i) => byId.get(i)).filter((s): s is Skill => !!s),
        total: Math.min(total, rows.length),
        capped: total > rows.length,
      };
    };

    const [m, category] = await Promise.all([main(), facetCount("category")]);
    return {
      hits: m.hits,
      total: m.total,
      totalPages: Math.max(1, Math.ceil(m.total / opts.perPage)),
      facets: { category },
      capped: m.capped,
    };
  } catch {
    return empty;
  }
}
