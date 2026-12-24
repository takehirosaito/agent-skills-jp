// 「公式」の札。
// Agent Skills は共通の形式で、対応するツールならどれでも読み込める。
// 「どのツール向けか」は確かめようがないので出さない。代わりに、確かに言えること
// ＝「ツールを作っている会社自身の GitHub アカウントが公開しているリポジトリのスキルか」だけを出す。
// 判定はリポジトリの持ち主（repo_name の "/" の前）だけで行う。

export type OfficialKey = "anthropic" | "openai" | "google" | "taskade";

const OWNERS: Record<OfficialKey, string[]> = {
  anthropic: ["anthropics", "anthropic-experimental"],
  taskade: ["taskade"],
  openai: ["openai"],
  google: ["google", "google-gemini", "google-deepmind", "googleapis", "google-labs-code"],
};

const OWNER_TO_KEY = new Map<string, OfficialKey>(
  (Object.entries(OWNERS) as [OfficialKey, string[]][]).flatMap(([key, owners]) =>
    owners.map((o) => [o, key] as const),
  ),
);

export const OFFICIAL_LABELS: Record<OfficialKey, string> = {
  anthropic: "Anthropic 公式",
  taskade: "Taskade 公式",
  openai: "OpenAI 公式",
  google: "Google 公式",
};

/** 札に添える説明（title 属性など） */
export const OFFICIAL_NOTE =
  "この会社自身の GitHub アカウントが公開しているリポジトリのスキルです。このサイトが動作を確かめたものではありません。";

/** リポジトリ名（owner/repo）から、公式の札を出す会社を返す。当てはまらなければ null。 */
export function officialOf(repoName: string | null | undefined): OfficialKey | null {
  const owner = (repoName ?? "").split("/")[0]?.toLowerCase();
  if (!owner) return null;
  return OWNER_TO_KEY.get(owner) ?? null;
}

/** 札の文言。当てはまらなければ null。 */
export function officialLabel(repoName: string | null | undefined): string | null {
  const key = officialOf(repoName);
  return key ? OFFICIAL_LABELS[key] : null;
}
