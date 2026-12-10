// まとめページ（/guide, /ranking）で共通に使う部品。すべてサーバー側で描画する。

import Link from "next/link";
import type { ReactNode } from "react";
import type { Skill } from "@/lib/meilisearch";
import { CATEGORY_LABELS } from "@/lib/meilisearch";
import { officialLabel } from "@/lib/official";
import { formatDateJa, isoDateJst } from "@/lib/format";
import { clipAtSentence } from "@/lib/text";
import {
  DOCS_CHECKED_DATE,
  DOCS_CHECKED_LABEL,
  GUIDE_LINKS,
  OFFICIAL_DOCS,
  PER_REPO_LIMIT,
  type Crumb,
} from "@/lib/guide";

/** パンくず（画面に出すもの。構造化データは breadcrumbJsonLd で別に出す） */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const all = [{ name: "ホーム", path: "/" }, ...crumbs];
  return (
    <nav aria-label="パンくず" className="text-sm text-slate-500">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={c.path} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last ? (
                <span aria-current="page" className="text-slate-700">
                  {c.name}
                </span>
              ) : (
                <Link href={c.path} className="hover:underline">
                  {c.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function GuideHeader({
  crumbs,
  title,
  children,
}: {
  crumbs: Crumb[];
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8">
      <Breadcrumbs crumbs={crumbs} />
      <h1 className="text-3xl md:text-4xl font-bold mt-4 mb-4 leading-tight">
        {title}
      </h1>
      {children && (
        <div className="text-slate-700 leading-relaxed space-y-3">{children}</div>
      )}
    </header>
  );
}

export function GuideSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-20">
      <h2 className="text-2xl font-bold mb-4">{title}</h2>
      {children}
    </section>
  );
}

/** 文章のかたまり（解説の本文） */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="text-slate-700 leading-relaxed space-y-3 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:bg-slate-100 [&_code]:rounded [&_code]:text-[0.9em] [&_a]:text-blue-700 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1">
      {children}
    </div>
  );
}

/** 順位つきのスキル一覧 */
export function RankedSkillList({
  skills,
  ranked = true,
}: {
  skills: Skill[];
  /** 順位の番号を出すか（独自スキルの枠では出さない） */
  ranked?: boolean;
}) {
  if (skills.length === 0) {
    return (
      <p className="text-slate-500">
        条件に合うスキルを取得できませんでした。時間をおいて開き直してください。
      </p>
    );
  }
  return (
    <ol className="space-y-3">
      {skills.map((s, i) => {
        const date = formatDateJa(s.last_updated);
        return (
          <li
            key={s.id}
            className={`flex gap-4 p-5 border rounded-lg bg-white ${
              s.is_original ? "border-[#C9A84C]" : "border-slate-200"
            }`}
          >
            {ranked && (
              <div
                className="shrink-0 w-9 h-9 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-sm"
                aria-label={`${i + 1}位`}
              >
                {i + 1}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-lg leading-snug">
                <Link href={`/skill/${s.slug}`} className="hover:underline">
                  {s.name}
                </Link>
              </h3>
              <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                {clipAtSentence(s.description_ja || s.description_original || "", 140)}
              </p>
              <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                {s.is_original ? (
                  <div className="flex gap-1">
                    <dt className="sr-only">種別</dt>
                    <dd className="font-bold" style={{ color: "#9A7B1F" }}>
                      ALSEL独自
                    </dd>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-1">
                      <dt>品質スコア</dt>
                      <dd className="font-semibold text-slate-700">{s.quality_score}</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt>リポジトリのスター</dt>
                      <dd className="font-semibold text-slate-700">
                        {(s.github_stars ?? 0).toLocaleString()}
                      </dd>
                    </div>
                  </>
                )}
                {s.license && (
                  <div className="flex gap-1">
                    <dt>ライセンス</dt>
                    <dd className="font-semibold text-slate-700">{s.license}</dd>
                  </div>
                )}
                {date && (
                  <div className="flex gap-1">
                    <dt>更新</dt>
                    <dd>
                      <time dateTime={isoDateJst(s.last_updated) ?? undefined}>{date}</time>
                    </dd>
                  </div>
                )}
                <div className="flex gap-1">
                  <dt className="shrink-0">分類</dt>
                  <dd>
                    {CATEGORY_LABELS[s.category] ?? s.category}
                    {!s.is_original && officialLabel(s.repo_name)
                      ? `・${officialLabel(s.repo_name)}`
                      : ""}
                  </dd>
                </div>
                {!s.is_original && s.repo_name && (
                  <div className="flex gap-1 min-w-0">
                    <dt className="sr-only">リポジトリ</dt>
                    <dd className="truncate">{s.repo_name}</dd>
                  </div>
                )}
              </dl>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** 選び方の説明。ページごとの条件（conditions）に、共通の条件と品質スコアの中身を足して出す。 */
export function SelectionCriteria({
  conditions,
  candidates,
  shown,
  dataDate,
  note,
  perRepo = PER_REPO_LIMIT,
}: {
  /** このページだけの条件（先頭に出す） */
  conditions: ReactNode[];
  /** 条件に合った候補の件数 */
  candidates: number;
  /** 載せた件数 */
  shown: number;
  /** 収録データの最新の更新日（ISO） */
  dataDate: string | null;
  /** 補足（語で選ぶページの注意など） */
  note?: ReactNode;
  /** 同じリポジトリから載せる上限。null は絞っていない（理由は conditions に書く） */
  perRepo?: number | null;
}) {
  const dataDateLabel = formatDateJa(dataDate);
  return (
    <div className="border border-slate-200 rounded-lg bg-slate-50 p-5 text-sm text-slate-700 leading-relaxed">
      <p className="font-bold text-slate-900 mb-2">選び方（機械的に選んでいます）</p>
      <ul className="list-disc pl-5 space-y-1">
        {conditions.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
        <li>
          ライセンスが MIT・Apache-2.0 などの寛容なもの（このサイトで本文を読めて、ダウンロードできるもの）だけ。
        </li>
        <li>日本語の説明文があり、日本語訳に機械点検で問題が見つかっていないものだけ。</li>
        <li>
          並び順は、品質スコアの高い順。同点なら、リポジトリのスター数が多い順、更新日が新しい順。
        </li>
        {perRepo != null && <li>同じリポジトリのスキルは {perRepo} 件まで。</li>}
        <li>
          ALSEL独自スキルは、品質スコアを計算していないので、この順位には入れていません。
        </li>
      </ul>
      <p className="mt-3">
        品質スコア（100点満点）は、公開されている情報から自動で計算した点数です。内訳は、リポジトリのスター数（最大30点）、最終更新の新しさ（最大20点）、説明文の長さ（最大20点）、スキル名の形式（10点）、ライセンスの明示（10点）、本文の量（最大10点）。スキルの中身を動かして確かめた評価ではありません。
      </p>
      <p className="mt-2">
        条件に合った {candidates.toLocaleString()} 件のうち、上位 {shown} 件を載せています。スター数と更新日は、収集した時点の値です
        {dataDateLabel ? `（収録データの最新の更新日: ${dataDateLabel}）` : ""}。
      </p>
      {note && <p className="mt-2">{note}</p>}
    </div>
  );
}

/** 確認した公式ドキュメントの一覧（確認日つき） */
export function OfficialSources({
  keys,
  checked,
}: {
  keys: (keyof typeof OFFICIAL_DOCS)[];
  /** 確認した日。省くと DOCS_CHECKED_DATE */
  checked?: { date: string; label: string };
}) {
  const date = checked?.date ?? DOCS_CHECKED_DATE;
  const label = checked?.label ?? DOCS_CHECKED_LABEL;
  return (
    <div className="mt-4 text-sm text-slate-600 border-l-4 border-slate-200 pl-4">
      <p>
        この解説は、下の公式ドキュメントを{" "}
        <time dateTime={date}>{label}</time>{" "}
        に確認して書いています。仕様は変わることがあるので、導入の前に公式の最新の内容を確認してください。
      </p>
      <ul className="mt-2 space-y-1">
        {keys.map((k) => (
          <li key={k}>
            <a
              href={OFFICIAL_DOCS[k].url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 underline"
            >
              {OFFICIAL_DOCS[k].label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** ページ下の「ほかのまとめ」 */
export function OtherGuides({ current }: { current: string }) {
  const links = GUIDE_LINKS.filter((g) => g.href !== current);
  return (
    <section className="mt-16 pt-8 border-t border-slate-200">
      <h2 className="text-xl font-bold mb-4">ほかのまとめ</h2>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {links.map((g) => (
          <li key={g.href}>
            <Link
              href={g.href}
              className="block p-4 border border-slate-200 rounded-lg bg-white hover:shadow transition"
            >
              <span className="font-bold text-slate-900">{g.title}</span>
              <span className="block text-sm text-slate-600 mt-1">{g.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-slate-600">
        語で探すときは{" "}
        <Link href="/directory" className="text-blue-700 underline">
          全スキル一覧
        </Link>
        、分野から探すときは{" "}
        <Link href="/category" className="text-blue-700 underline">
          カテゴリ一覧
        </Link>{" "}
        も使えます。
      </p>
    </section>
  );
}
