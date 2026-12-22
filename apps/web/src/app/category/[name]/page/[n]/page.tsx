import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CategoryListing, categoryMetadata } from "@/components/CategoryListing";

// 2ページ目以降。最初に開かれたときに作り、そのあとは1時間おきに作り直す
export const revalidate = 3600;

type Params = Promise<{ name: string; n: string }>;

export function generateStaticParams() {
  return [];
}

function parsePage(n: string): number | null {
  if (!/^[1-9][0-9]{0,3}$/.test(n)) return null;
  return parseInt(n, 10);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { name, n } = await params;
  const page = parsePage(n);
  if (!page || page < 2) return {};
  return categoryMetadata(name, page);
}

export default async function CategoryPagedPage({ params }: { params: Params }) {
  const { name, n } = await params;
  const page = parsePage(n);
  if (!page) notFound();
  // 1ページ目は /category/<名前> にそろえる
  if (page === 1) permanentRedirect(`/category/${name}`);
  return <CategoryListing name={name} page={page} />;
}
