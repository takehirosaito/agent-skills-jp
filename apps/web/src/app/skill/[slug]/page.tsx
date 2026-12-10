import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getSkillBySlug,
  getRelatedSkills,
  CATEGORY_LABELS,
  VENDOR_GROUP_LABEL,
  VENDOR_LABELS,
  VENDOR_NOTE,
} from "@/lib/meilisearch";
import { classifyLicense } from "@/lib/license";
import { SkillCard } from "@/components/SkillCard";
import { SkillInstall } from "@/components/SkillInstall";
import { TrackedLink } from "@/components/TrackedLink";
import {
  TranslationNotice,
  shouldHideTranslation,
} from "@/components/TranslationNotice";
import { BodyToggle } from "@/components/BodyToggle";
import {
  skillHeadline,
  skillMetaDescription,
  skillPageTitle,
  stripCredit,
} from "@/lib/text";
import { SITE_NAME, SITE_URL, canonical } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/guide/GuideParts";
import { TopicIcon } from "@/components/TopicIcon";
import { breadcrumbJsonLd as buildBreadcrumbJsonLd } from "@/lib/guide";
import { topicsForSkill } from "@/lib/topics";
import { Star } from "lucide-react";

export const revalidate = 86400;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) {
    // layout の template が " | Agent Skills by ALSEL" を付ける
    return { title: "Not Found" };
  }
  // どのツール向けに公開されたスキルかを description の冒頭に付ける。
  // 動作を確かめたわけではないので「対応」とは書かない。区分が無いものは形式の名前だけにする。
  const vendorPrefix: Record<string, string> = {
    claude: "Claude 向けの Agent Skill。",
    openai: "Codex 向けの Agent Skill。",
    gemini: "Gemini CLI 向けの Agent Skill。",
    opencode: "OpenCode 向けの Agent Skill。",
  };
  const prefix = vendorPrefix[skill.vendor] ?? "Agent Skills 形式のスキル。";
  const rawDesc = skill.description_ja || skill.description_original || "";
  // 文の途中で切れないよう、句点の位置で 120 字以内に収める
  const description = skillMetaDescription(
    prefix,
    rawDesc,
    `${skill.name} の内容と使い方を日本語で確認できます。`,
    120,
  );
  const url = canonical(`/skill/${skill.slug}`);
  // 英語のスキル名に、説明文の最初の一文から作った日本語の一言説明を足す。
  // layout の template が " | Agent Skills by ALSEL" を付ける。
  const pageTitle = skillPageTitle(skill.name, skill.description_ja, skill.title_ja);
  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
    // 日本語訳が壊れているページは検索エンジンに載せない（ページ自体は残す）
    ...(skill.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${pageTitle} | ${SITE_NAME}`,
      description,
      url,
      siteName: SITE_NAME,
      type: "article",
      locale: "ja_JP",
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} | ${SITE_NAME}`,
      description,
    },
  };
}

export default async function SkillPage({ params }: { params: Params }) {
  const { slug } = await params;
  const skill = await getSkillBySlug(slug);
  if (!skill) notFound();
  const { related, sameCategory } = await getRelatedSkills(skill, 6);
  // ALSEL 独自スキルは GitHub に原本リポジトリを持たないので、
  // 「外部リポジトリへのリンク」系 UI は一律に出さない
  const isOriginal = !!skill.is_original;
  const licenseHref = !isOriginal && skill.license
    ? `${skill.repo_url}/blob/main/LICENSE`
    : null;

  const categoryLabel = CATEGORY_LABELS[skill.category] ?? skill.category;
  const vendorLabel = VENDOR_LABELS[skill.vendor] ?? skill.vendor;
  const licensePolicy = classifyLicense(skill.license);
  const url = canonical(`/skill/${skill.slug}`);
  const skillDescription = stripCredit(
    skill.description_ja || skill.description_original || "",
  );
  // 日本語訳版と英語原本の2種類があるのは、原文が日本語ではないスキルだけ
  // 原文と対応していない訳・訳されていない訳は出さない（原文を出す）
  const hideJa = shouldHideTranslation(skill.translation_issue);
  const hasTranslation =
    skill.language_original !== "ja" &&
    !hideJa &&
    !!skill.content_full_ja?.trim();

  const crumbs = [
    { name: "カテゴリ一覧", path: "/category" },
    { name: categoryLabel, path: `/category/${skill.category}` },
    { name: skill.name, path: `/skill/${skill.slug}` },
  ];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(crumbs);
  // スキル名（英語が多い）の下に出す、日本語の一言説明
  const { headline } = skillHeadline(skill);
  // このスキルに当てはまる用途・ツール別のページ
  const topics = topicsForSkill(skill, 6);

  const softwareJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${url}#software`,
    name: skill.name,
    description: skillDescription,
    url,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    inLanguage: "ja",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    author: {
      "@type": "Organization",
      name: skill.author,
      ...(skill.repo_url && !isOriginal ? { url: skill.repo_url } : {}),
    },
    ...(skill.license ? { license: skill.license } : {}),
    ...(skill.last_updated ? { dateModified: skill.last_updated } : {}),
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 md:px-6">
      <JsonLd data={[breadcrumbJsonLd, softwareJsonLd]} />
      <Breadcrumbs crumbs={crumbs} />

      {/* タイトル */}
      <header className="mb-8 mt-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {skill.is_original && (
            <span
              className="rounded-full px-2.5 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: "#C9A84C" }}
              title="株式会社ALSEL のオリジナルスキル"
            >
              ALSEL独自
            </span>
          )}
          <Link
            href={`/category/${skill.category}`}
            className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
          >
            {categoryLabel}
          </Link>
          <span
            className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
            title={VENDOR_NOTE}
          >
            {VENDOR_GROUP_LABEL}: {vendorLabel}
          </span>
          {!skill.is_original && (
            <span
              className="inline-flex items-center gap-1 text-xs text-slate-500"
              title="このスキルが属する GitHub リポジトリ全体の Star 数。スキル単体の評価ではありません"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              リポ {(skill.github_stars ?? 0).toLocaleString()}
            </span>
          )}
          {!skill.is_original && (
            <span className="text-xs text-slate-500">
              品質スコア {skill.quality_score}/100
            </span>
          )}
        </div>
        <h1 className="mb-4">
          <span className="block break-words text-3xl font-bold leading-tight md:text-4xl">
            {skill.name}
          </span>
          {headline && (
            <span className="mt-2 block text-lg font-bold leading-snug text-slate-700 md:text-xl">
              {headline}
            </span>
          )}
        </h1>
        <p className="text-base leading-relaxed text-slate-700 whitespace-pre-wrap md:text-lg">
          {skill.description_ja || skill.description_original}
        </p>
        {topics.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">関連する用途・ツール:</span>
            {topics.map((t) => (
              <Link
                key={t.slug}
                href={`/topic/${t.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-blue-400 hover:text-blue-700"
              >
                <TopicIcon name={t.icon} className="h-3.5 w-3.5" />
                {t.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <TranslationNotice
        issues={skill.translation_issue}
        repoUrl={isOriginal ? undefined : skill.repo_url}
      />

      {/* インストール手順とダウンロード（全スキルページに出す） */}
      <SkillInstall
        slug={skill.slug}
        canDistribute={isOriginal || licensePolicy.canShowFull}
        hasTranslation={hasTranslation}
        originalIsJapanese={skill.language_original === "ja"}
        licenseLabel={licensePolicy.label}
        isOriginal={isOriginal}
        repoUrl={skill.repo_url}
        repoName={skill.repo_name}
      />

      {/* 元のdescription(英語) */}
      {skill.language_original !== "ja" && skill.description_original && (
        <section className="mb-8">
          <details className="border border-slate-200 rounded-lg p-4">
            <summary className="cursor-pointer font-medium">
              description の原文を見る
            </summary>
            <p className="mt-3 text-slate-600 whitespace-pre-wrap">
              {skill.description_original}
            </p>
          </details>
        </section>
      )}

      {/* SKILL.md 本文(翻訳または原文 + ライセンス分岐) */}
      {skill.content_full && (
        <BodyToggle
          slug={skill.slug}
          contentEn={skill.content_full}
          contentJa={hideJa ? null : (skill.content_full_ja ?? null)}
          canShowFull={licensePolicy.canShowFull}
          needsCaution={licensePolicy.needsCaution}
          licenseLabel={licensePolicy.label}
          repoUrl={skill.repo_url}
          rawUrl={skill.raw_url}
          hideExternalLinks={isOriginal}
          languageOriginal={skill.language_original}
        />
      )}

      {/* メタ情報 */}
      <section className="mb-8 border-t border-slate-200 pt-6">
        <h2 className="text-xl font-bold mb-3">詳細情報</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">作者</dt>
            <dd className="font-medium">{skill.author}</dd>
          </div>
          {!isOriginal && (
            <div>
              <dt className="text-slate-500">リポジトリ</dt>
              <dd>
                <TrackedLink
                  href={skill.repo_url}
                  target="_blank"
                  rel="noopener"
                  event="github_click"
                  eventParams={{ slug: skill.slug, location: "detail_repo" }}
                  className="text-blue-600 hover:underline break-all"
                >
                  {skill.repo_name}
                </TrackedLink>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">ライセンス</dt>
            <dd>
              {licenseHref ? (
                <TrackedLink
                  href={licenseHref}
                  target="_blank"
                  rel="noopener"
                  event="github_click"
                  eventParams={{ slug: skill.slug, location: "detail_license" }}
                  className="text-blue-600 hover:underline"
                  title="GitHub の LICENSE ファイルを開く"
                >
                  {skill.license}
                </TrackedLink>
              ) : (
                skill.license ?? "不明"
              )}
            </dd>
          </div>
          {skill.source_url && /^https?:\/\//.test(skill.source_url) && (
            <div>
              <dt className="text-slate-500">参考元</dt>
              <dd>
                <a
                  href={skill.source_url}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="text-blue-600 hover:underline break-all"
                >
                  {skill.source_url}
                </a>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">最終更新</dt>
            <dd>
              {skill.last_updated
                ? new Date(skill.last_updated).toLocaleDateString("ja-JP")
                : "不明"}
            </dd>
          </div>
        </dl>
        <div className="mt-6 flex gap-3 flex-wrap">
          {!isOriginal && (
            <TrackedLink
              href={skill.repo_url}
              target="_blank"
              rel="noopener"
              event="github_click"
              eventParams={{ slug: skill.slug, location: "detail_button" }}
              className="inline-block px-5 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700"
            >
              GitHubで原本を見る →
            </TrackedLink>
          )}
          <a
            href={`mailto:info@alsel.co.jp?subject=${encodeURIComponent(
              `[フィードバック] ${skill.name}`,
            )}&body=${encodeURIComponent(`スキル: ${skill.name}\nURL: https://agent-skills.jp/skill/${skill.slug}\n\nご意見:\n`)}`}
            className="inline-block px-5 py-2 border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
          >
            フィードバックを送る
          </a>
        </div>
        {!isOriginal && (
          <p className="text-xs text-slate-400 mt-4">
            Source: {skill.repo_url} / ライセンス: {skill.license ?? "未指定"}
          </p>
        )}
      </section>

      {/* 関連スキル: スキル名の語が近いもの（同じカテゴリを優先） */}
      {related.length > 0 && (
        <section className="border-t border-slate-200 pt-8 mt-8">
          <h2 className="text-2xl font-bold mb-2">関連スキル</h2>
          <p className="text-sm text-slate-500 mb-6">
            スキル名の語が近いものを、同じカテゴリを優先して並べています。
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {related.map((s) => (
              <SkillCard key={s.id} skill={s} />
            ))}
          </div>
        </section>
      )}

      {/* 語の近いものが少ないときは、同じカテゴリの品質スコア上位を別枠で出す */}
      {sameCategory.length > 0 && (
        <section className="border-t border-slate-200 pt-8 mt-8">
          <h2 className="text-2xl font-bold mb-2">
            同じカテゴリ（{categoryLabel}）のスキル
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            品質スコアの高い順です。{" "}
            <Link
              href={`/category/${skill.category}`}
              className="text-blue-600 hover:underline"
            >
              {categoryLabel}のスキルをすべて見る →
            </Link>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sameCategory.map((s) => (
              <SkillCard key={s.id} skill={s} />
            ))}
          </div>
        </section>
      )}

      {/* ランキング・まとめへの案内 */}
      <nav
        aria-label="ランキングとまとめ"
        className="border-t border-slate-200 pt-6 mt-8 text-sm flex flex-wrap gap-x-5 gap-y-2"
      >
        {CATEGORY_LABELS[skill.category] && (
          <Link
            href={`/ranking/${skill.category}`}
            className="text-blue-600 hover:underline"
          >
            {categoryLabel}のランキング →
          </Link>
        )}
        <Link
          href={`/category/${skill.category}`}
          className="text-blue-600 hover:underline"
        >
          {categoryLabel}のスキル一覧 →
        </Link>
        {topics.slice(0, 3).map((t) => (
          <Link
            key={t.slug}
            href={`/topic/${t.slug}`}
            className="text-blue-600 hover:underline"
          >
            {t.label}のスキル一覧 →
          </Link>
        ))}
        <Link href="/topic" className="text-blue-600 hover:underline">
          用途・ツール別に探す →
        </Link>
        <Link href="/guide/agent-skills-toha" className="text-blue-600 hover:underline">
          Agent Skills とは →
        </Link>
        <Link href="/guide" className="text-blue-600 hover:underline">
          まとめ・ガイド →
        </Link>
      </nav>

      {/* アトリビューション・削除依頼 */}
      <footer className="border-t border-slate-200 mt-12 pt-6 text-xs text-slate-500 leading-relaxed">
        {isOriginal ? (
          <>
            このスキルは株式会社ALSELが制作したオリジナルスキルです。掲載内容について問題がある場合は{" "}
            <a
              href="mailto:info@alsel.co.jp"
              className="text-blue-600 hover:underline"
            >
              info@alsel.co.jp
            </a>{" "}
            までご連絡ください。<br />
            制作: <strong>{skill.author}</strong> · ライセンス: {licensePolicy.label}
          </>
        ) : (
          <>
            本サイトは GitHub 上で公開されているオープンソースの SKILL.md ファイルをクロール・インデックス化したものです。
            各スキルの著作権は原作者に帰属します。掲載に問題がある場合は{" "}
            <a
              href="mailto:info@alsel.co.jp?subject=%5B%E5%89%8A%E9%99%A4%E4%BE%9D%E9%A0%BC%5D%20agent-skills.jp"
              className="text-blue-600 hover:underline"
            >
              info@alsel.co.jp
            </a>{" "}
            または{" "}
            <Link href="/takedown" className="text-blue-600 hover:underline">
              /takedown
            </Link>{" "}
            フォームよりご連絡ください。<br />
            原作者: <strong>{skill.author}</strong> ·{" "}
            <TrackedLink
              href={skill.repo_url}
              target="_blank"
              rel="noopener"
              event="github_click"
              eventParams={{ slug: skill.slug, location: "footer" }}
              className="text-blue-600 hover:underline"
            >
              {skill.repo_name}
            </TrackedLink>{" "}
            · ライセンス: {licensePolicy.label}
          </>
        )}
      </footer>
    </main>
  );
}
