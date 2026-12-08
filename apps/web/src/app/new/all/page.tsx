import type { Metadata } from "next";
import { getNewSkills } from "@/lib/meilisearch";
import { NewSkillsView } from "@/components/NewSkillsView";
import { SITE_NAME, canonical } from "@/lib/seo";

export const revalidate = 300;

const TITLE = "新着スキル（全体）";
const DESCRIPTION =
  "Agent Skills by ALSEL に収録している全スキルを、更新日の新しい順に一覧表示。Claude、OpenAI Codex、Gemini CLI などに対応するスキルの新着を確認できます。";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: canonical("/new/all") },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: canonical("/new/all"),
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

export default async function NewAllPage() {
  const skills = await getNewSkills({ scope: "all", limit: 90 });
  return <NewSkillsView scope="all" skills={skills} />;
}
