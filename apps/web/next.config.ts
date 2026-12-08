import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
