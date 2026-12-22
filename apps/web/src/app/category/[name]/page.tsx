import type { Metadata } from "next";
import { CategoryListing, categoryMetadata } from "@/components/CategoryListing";
import { CATEGORY_LABELS } from "@/lib/meilisearch";

export const revalidate = 3600;

type Params = Promise<{ name: string }>;

export function generateStaticParams() {
  return Object.keys(CATEGORY_LABELS).map((name) => ({ name }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { name } = await params;
  return categoryMetadata(name, 1);
}

export default async function CategoryPage({ params }: { params: Params }) {
  const { name } = await params;
  return <CategoryListing name={name} page={1} />;
}
