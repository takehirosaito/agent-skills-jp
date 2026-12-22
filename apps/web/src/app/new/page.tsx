import type { Metadata } from "next";
import { getNewSkills } from "@/lib/meilisearch";
import { NewSkillsView } from "@/components/NewSkillsView";
import { SITE_NAME, canonical } from "@/lib/seo";

export const revalidate = 3600;

const TITLE = "新着スキル（ALSEL独自）";
const DESCRIPTION =
  "株式会社ALSELが作成した Agent Skills を、更新日の新しい順に一覧表示。楽天市場・Amazon・Shopify などEC実務向けのスキルの新着を確認できます。";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: canonical("/new"),
    types: {
      "application/rss+xml": [
        { url: canonical("/feed.xml"), title: "ALSEL独自スキルの新着" },
      ],
    },
  },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: canonical("/new"),
    siteName: SITE_NAME,
    type: "website",
    locale: "ja_JP",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
  },
};

export default async function NewPage() {
  const skills = await getNewSkills({ scope: "original", limit: 60 });
  return <NewSkillsView scope="original" skills={skills} />;
}
