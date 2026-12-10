// ページ送り。検索エンジンがたどれるよう、すべて普通のリンクで出す。
import Link from "next/link";

/** 出すページ番号（1 … 4 5 [6] 7 8 … 77 のように、前後2つと両端） */
function pageWindow(page: number, totalPages: number): (number | "gap")[] {
  const keep = new Set<number>([1, totalPages]);
  for (let p = page - 2; p <= page + 2; p++) {
    if (p >= 1 && p <= totalPages) keep.add(p);
  }
  const sorted = Array.from(keep).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push("gap");
    out.push(sorted[i]);
  }
  return out;
}

export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  /** ページ番号から URL を作る */
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const cell =
    "min-w-10 h-10 px-3 inline-flex items-center justify-center rounded-lg border text-sm";
  return (
    <nav aria-label="ページ送り" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link
          href={hrefFor(page - 1)}
          rel="prev"
          className={`${cell} border-slate-300 bg-white hover:bg-slate-50`}
        >
          ← 前へ
        </Link>
      )}
      {pageWindow(page, totalPages).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-slate-400" aria-hidden="true">
            …
          </span>
        ) : p === page ? (
          <span
            key={p}
            aria-current="page"
            className={`${cell} border-blue-600 bg-blue-600 text-white font-bold`}
          >
            {p}
          </span>
        ) : (
          <Link
            key={p}
            href={hrefFor(p)}
            className={`${cell} border-slate-300 bg-white hover:bg-slate-50`}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages && (
        <Link
          href={hrefFor(page + 1)}
          rel="next"
          className={`${cell} border-slate-300 bg-white hover:bg-slate-50`}
        >
          次へ →
        </Link>
      )}
    </nav>
  );
}
