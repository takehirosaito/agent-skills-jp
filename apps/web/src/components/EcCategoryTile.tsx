import Link from "next/link";
import type { CSSProperties } from "react";

/**
 * ALSEL独自・EC特集のカテゴリの札（トップページと特集ページで共通）。
 * 色はアイコンの四角だけに使う。枠は四辺とも同じ細い線にして、片側だけ色を付けない。
 * スマホの2列でも名前が1文字だけ折り返さないよう、小さい画面では余白と文字を少し詰め、
 * 折り返すときは「・」「!」の後ろだけで折り返す（語の途中では切らない）。
 */
export function EcCategoryTile({
  href,
  label,
  mark,
  color,
  bg,
  count,
}: {
  href: string;
  label: string;
  mark: string;
  color: string;
  bg: string;
  count: number;
}) {
  // 「Yahoo!ショッピング」→「Yahoo!」「ショッピング」、「顧客対応・メール」→「顧客対応・」「メール」
  const phrases = label.split(/(?<=[・!！])/);
  return (
    <Link
      href={href}
      className="group flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-[color:var(--tile-color)] hover:shadow-md md:p-5"
      style={{ "--tile-color": color } as CSSProperties}
    >
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg text-lg font-bold md:h-12 md:w-12 md:text-xl"
        style={{ backgroundColor: bg, color }}
        aria-hidden="true"
      >
        {mark}
      </div>
      <div className="text-[15px] font-bold leading-snug text-slate-900 md:text-base">
        {phrases.map((p, i) => (
          <span key={i} className="inline-block">
            {p}
          </span>
        ))}
      </div>
      <div className="mt-1 text-sm text-slate-500">{count} スキル</div>
    </Link>
  );
}
