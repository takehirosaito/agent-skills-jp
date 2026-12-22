// GET /api/skill/[slug]/zip
//
// SKILL.md + README.md(あれば)を ZIP で配布。
// 例: /api/skill/find-skills/zip → find-skills.zip
//
// Meilisearch のスキルにも対応: SKILL.md だけを ZIP に入れて返す。

import { NextResponse } from "next/server";
import path from "node:path";
import { promises as fs } from "node:fs";
import JSZip from "jszip";
import { track } from "@vercel/analytics/server";
import { getSkillBySlug } from "@/lib/meilisearch";
import { classifyLicense } from "@/lib/license";
import { shouldCountDownload } from "@/lib/downloadCount";

export const runtime = "nodejs";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function OPTIONS() {
  return new NextResponse(null, { headers: CORS });
}

// 同梱スキルのフォルダを、下位フォルダ（references/ など）も含めて読む。
// 返り値のキーはスキルフォルダからの相対パス（例: "references/examples.md"）。
const MAX_DEPTH = 3;
const MAX_FILES = 200;

async function readDirRecursive(
  dir: string,
  prefix: string,
  depth: number,
  files: Record<string, string>,
): Promise<void> {
  if (depth > MAX_DEPTH) return;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    if (Object.keys(files).length >= MAX_FILES) return;
    const abs = path.join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      await readDirRecursive(abs, rel, depth + 1, files);
    } else if (entry.isFile()) {
      files[rel] = await fs.readFile(abs, "utf-8");
    }
  }
}

async function loadLocalSkillDir(slug: string): Promise<Record<string, string> | null> {
  // slug をそのままパスに使うので、フォルダ名として安全な形だけ受け付ける
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) return null;
  const candidates = [
    path.resolve(process.cwd(), "..", "..", "skills", slug),
    path.resolve(process.cwd(), "skills", slug),
  ];
  for (const dir of candidates) {
    try {
      const files: Record<string, string> = {};
      await readDirRecursive(dir, "", 0, files);
      if (files["SKILL.md"]) return files;
    } catch {
      // continue
    }
  }
  return null;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const zip = new JSZip();
  const folder = zip.folder(slug);
  if (!folder) {
    return NextResponse.json({ error: "zip init failed" }, { status: 500, headers: CORS });
  }

  // 1) リポジトリ直下に同梱したスキル(find-skills 等)はディレクトリごと
  const localDir = await loadLocalSkillDir(slug);
  if (localDir) {
    for (const [name, content] of Object.entries(localDir)) {
      folder.file(name, content);
    }
  } else {
    // 2) Meilisearch のスキルは SKILL.md のみ
    const skill = await getSkillBySlug(slug);
    if (!skill || !skill.content_full) {
      return NextResponse.json({ error: "not found", slug }, { status: 404, headers: CORS });
    }
    // 寛容ライセンス以外は配布しない(UI の BodyToggle と同じ判定)
    const policy = classifyLicense(skill.license);
    if (!policy.canShowFull) {
      return NextResponse.json(
        {
          error: "license_restricted",
          message:
            "このスキルは寛容ライセンスではないため、本サイトからは配布していません。原本リポジトリで全文をご確認ください。",
          license: policy.label,
          repo_url: skill.repo_url ?? null,
          raw_url: skill.raw_url ?? null,
        },
        { status: 403, headers: CORS },
      );
    }
    folder.file("SKILL.md", skill.content_full);
    folder.file(
      "README.md",
      `# ${skill.name}\n\n${skill.description_ja ?? skill.description_original ?? ""}\n\nSource: ${skill.repo_url}\nLicense: ${skill.license ?? "(unspecified)"}\n`,
    );
  }

  const buffer = await zip.generateAsync({ type: "arraybuffer" });

  // ダウンロード計測（サーバーサイドVercel Analytics）。失敗してもDLは続行。
  try {
    if (shouldCountDownload(req.headers)) {
      await track("skill_download", {
        slug,
        type: "zip",
        source: localDir ? "local" : "meilisearch",
      });
    }
  } catch {
    // analytics失敗時はDLを止めない
  }

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`,
      ...CORS,
    },
  });
}
