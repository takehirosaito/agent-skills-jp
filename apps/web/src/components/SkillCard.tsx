import Link from "next/link";
import { Star } from "lucide-react";
import type { Skill } from "@/lib/meilisearch";
import { CATEGORY_LABELS } from "@/lib/meilisearch";
import { OFFICIAL_NOTE, officialLabel } from "@/lib/official";
import { formatDateJa, isoDateJst } from "@/lib/format";
import { PERMISSIVE_LICENSES } from "@/lib/license";
import { skillHeadline } from "@/lib/text";

export function SkillCard({
  skill,
  showDate = false,
}: {
  skill: Skill;
  /** 更新日を出す（新着一覧など） */
  showDate?: boolean;
}) {
  const dateLabel = showDate ? formatDateJa(skill.last_updated) : null;
  const { headline, body } = skillHeadline(skill);
  // このサイトで本文を読めて、ダウンロードできるもの（寛容ライセンス。ALSEL独自を含む）
  const open = !!skill.is_original || PERMISSIVE_LICENSES.has(skill.license ?? "");
  const official = skill.is_original ? null : officialLabel(skill.repo_name);
  return (
    <Link
      href={`/skill/${skill.slug}`}
      className={`group flex h-full flex-col rounded-xl border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg ${
        skill.is_original
          ? "border-[#C9A84C] ring-1 ring-[#C9A84C]/40"
          : "border-slate-200 hover:border-blue-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-mono text-[13px] font-semibold leading-snug text-blue-700 group-hover:underline">
          {skill.name}
        </h3>
        {skill.is_original ? (
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: "#C9A84C" }}
            title="株式会社ALSEL のオリジナルスキル"
          >
            ALSEL独自
          </span>
        ) : (
          <span
            className="flex shrink-0 items-center gap-1 text-xs text-slate-500"
            title="このスキルが属する GitHub リポジトリ全体の Star 数。スキル単体の評価ではありません"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span className="sr-only">リポジトリのスター数</span>
            {(skill.github_stars ?? 0).toLocaleString()}
          </span>
        )}
      </div>
      {headline && (
        <p className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug text-slate-900">
          {headline}
        </p>
      )}
      {body && (
        <p
          className={`mt-2 text-sm leading-relaxed text-slate-600 ${
            headline ? "line-clamp-2" : "line-clamp-3"
          }`}
        >
          {body}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-xs text-slate-500">
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
          {CATEGORY_LABELS[skill.category] ?? skill.category}
        </span>
        {official && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700" title={OFFICIAL_NOTE}>
            {official}
          </span>
        )}
        {open && (
          <span
            className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700"
            title="このサイトで本文を読めて、ダウンロードできます（MIT・Apache-2.0 などのライセンス）"
          >
            本文あり
          </span>
        )}
        {dateLabel ? (
          <time
            className="ml-auto"
            dateTime={isoDateJst(skill.last_updated) ?? undefined}
          >
            更新 {dateLabel}
          </time>
        ) : (
          <span className="ml-auto max-w-[45%] truncate">by {skill.author}</span>
        )}
      </div>
    </Link>
  );
}
