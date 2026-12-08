import path from "node:path";
import type { NextConfig } from "next";

// 正規のホスト。検索エンジンに載せるのはここだけ。
const CANONICAL_HOST = "agent-skills.jp";
// has / missing の host は正規表現として解釈されるので、"." をエスケープする
const CANONICAL_HOST_PATTERN = "agent-skills\\.jp";
// Vercel の本番デプロイのときだけ "production"（プレビューは "preview"、ローカルは未設定）
const IS_PRODUCTION_DEPLOY = process.env.VERCEL_ENV === "production";

const nextConfig: NextConfig = {
  // 正規のホスト以外（*.vercel.app、プレビュー、ローカル）で開かれたページは、検索エンジンに載せない。
  async headers() {
    return [
      {
        source: "/:path*",
        missing: [{ type: "host", value: CANONICAL_HOST_PATTERN }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  // 本番デプロイに正規のホスト以外（agent-skills-jp.vercel.app など）で来たものは、正規のホストへ 301。
  // プレビューのデプロイには付けない（プレビューの URL でそのまま確認できるようにするため）。
  async redirects() {
    if (!IS_PRODUCTION_DEPLOY) return [];
    return [
      {
        source: "/:path*",
        missing: [{ type: "host", value: CANONICAL_HOST_PATTERN }],
        destination: `https://${CANONICAL_HOST}/:path*`,
        statusCode: 301,
      },
    ];
  },
  // リポジトリ直下の skills/（ALSEL独自スキルの SKILL.md と references/）を、
  // ダウンロード用の API ルートが読めるように関数へ同梱する。
  // apps/web の外にあるファイルなので、トレースの起点をリポジトリのルートにする。
  outputFileTracingRoot: path.join(__dirname, "..", ".."),
  outputFileTracingIncludes: {
    "/api/skill/\\[slug\\]/zip": ["../../skills/**/*"],
    "/api/skill/\\[slug\\]/download": ["../../skills/**/SKILL.md"],
  },
};

export default nextConfig;
