// スキルの置き場所（エージェントごとの個人用スキルフォルダ）と、インストール用コマンドの組み立て。

import { SITE_URL } from "./seo";

export type InstallTarget = "claude" | "codex" | "gemini";

export const INSTALL_TARGETS: Record<
  InstallTarget,
  { label: string; dir: string }
> = {
  claude: { label: "Claude Code", dir: "~/.claude/skills/" },
  codex: { label: "Codex", dir: "~/.agents/skills/" },
  gemini: { label: "Gemini CLI", dir: "~/.gemini/skills/" },
};

export const INSTALL_TARGET_ORDER: InstallTarget[] = ["claude", "codex", "gemini"];

/** /tmp に置く ZIP のファイル名。slug に日本語などが入る場合は無難な名前にする。 */
function tmpZipName(slug: string): string {
  return /^[A-Za-z0-9._-]+$/.test(slug) ? `${slug}.zip` : "agent-skill.zip";
}

export function zipUrl(slug: string): string {
  return `${SITE_URL}/api/skill/${encodeURIComponent(slug)}/zip`;
}

export function downloadPath(slug: string, lang: "ja" | "en"): string {
  return `/api/skill/${encodeURIComponent(slug)}/download?lang=${lang}`;
}

/** ZIP を取得して、対象エージェントのスキルフォルダに展開するコマンド */
export function zipInstallCommand(slug: string, target: InstallTarget): string {
  const tmp = `/tmp/${tmpZipName(slug)}`;
  const dir = INSTALL_TARGETS[target].dir;
  return `mkdir -p ${dir} \\
  && curl -L "${zipUrl(slug)}" -o ${tmp} \\
  && unzip -o ${tmp} -d ${dir}`;
}
