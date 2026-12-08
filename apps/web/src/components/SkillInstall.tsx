"use client";

import { useState } from "react";
import {
  INSTALL_TARGETS,
  INSTALL_TARGET_ORDER,
  type InstallTarget,
  downloadPath,
  zipInstallCommand,
} from "@/lib/install";
import { trackEvent } from "@/lib/analytics";

type Props = {
  slug: string;
  /** 本サイトから配布してよいか（寛容ライセンス。ALSEL独自スキルを含む） */
  canDistribute: boolean;
  /** 日本語訳版と英語原本の2種類があるか（原文が日本語のスキルは1種類） */
  hasTranslation: boolean;
  /** 原文が日本語か。SKILL.md が1種類のとき、計測の「日本語版／英語版」の別に使う */
  originalIsJapanese: boolean;
  licenseLabel: string;
  isOriginal: boolean;
  repoUrl: string;
  repoName: string;
};

function CopyCommand({
  command,
  onCopied,
}: {
  command: string;
  onCopied: () => void;
}) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // クリップボードが使えない環境では何もしない
    }
  }
  return (
    <div className="relative">
      <pre className="bg-slate-900 text-slate-100 p-4 pr-24 rounded-lg overflow-x-auto text-sm">
        <code>{command}</code>
      </pre>
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-2 right-2 px-3 py-1 text-xs bg-slate-700 hover:bg-slate-600 text-white rounded transition"
      >
        {copied ? "コピー済み" : "コピー"}
      </button>
    </div>
  );
}

function TargetTabs({
  target,
  onChange,
}: {
  target: InstallTarget;
  onChange: (t: InstallTarget) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 mb-3" role="tablist">
      {INSTALL_TARGET_ORDER.map((k) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={target === k}
          onClick={() => onChange(k)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
            target === k
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          {INSTALL_TARGETS[k].label}
        </button>
      ))}
    </div>
  );
}

/** スキルページの「インストール」。全スキルページに出す。 */
export function SkillInstall(props: Props) {
  const {
    slug,
    canDistribute,
    hasTranslation,
    originalIsJapanese,
    licenseLabel,
    isOriginal,
    repoUrl,
    repoName,
  } = props;
  const [target, setTarget] = useState<InstallTarget>("claude");
  const dir = INSTALL_TARGETS[target].dir;

  if (!canDistribute) {
    // 寛容ライセンスではないスキル: 本サイトからは配布しない。原本から入手する手順を案内する。
    return (
      <section className="mb-8" id="install">
        <h2 className="text-xl font-bold mb-3">インストール</h2>
        <div className="p-4 border border-amber-300 bg-amber-50 rounded-lg text-sm text-amber-900 mb-4">
          このスキルのライセンスは <strong>{licenseLabel}</strong>{" "}
          です。本サイトからはファイルを配布していません。原本のリポジトリから入手し、ライセンス条件を確認のうえご利用ください。
        </div>
        <TargetTabs target={target} onChange={setTarget} />
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-700 leading-relaxed">
          <li>
            下のボタンから GitHub の原本リポジトリ（{repoName}）を開く。
          </li>
          <li>
            このスキルのフォルダ（SKILL.md と、同じフォルダにある付属ファイル）を取得する。
          </li>
          <li>
            取得したフォルダを{" "}
            <code className="px-1 py-0.5 bg-slate-100 rounded">{dir}</code>{" "}
            の下に置く（{INSTALL_TARGETS[target].label} の個人用スキルフォルダ）。
          </li>
        </ol>
        <div className="mt-4 flex gap-3 flex-wrap">
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener"
            onClick={() =>
              trackEvent("github_click", { slug, location: "install" })
            }
            className="inline-block px-5 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 text-sm"
          >
            GitHub の原本リポジトリを開く →
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="mb-8" id="install">
      <h2 className="text-xl font-bold mb-3">インストール</h2>
      <p className="text-sm text-slate-600 mb-3 leading-relaxed">
        ターミナルで次のコマンドを実行すると、このスキルが{" "}
        <code className="px-1 py-0.5 bg-slate-100 rounded">{dir}</code>{" "}
        に入ります（{INSTALL_TARGETS[target].label} の個人用スキルフォルダ）。
      </p>
      <TargetTabs target={target} onChange={setTarget} />
      <CopyCommand
        command={zipInstallCommand(slug, target)}
        onCopied={() => trackEvent("install_copy", { slug, target })}
      />
      <div className="mt-4">
        <div className="text-sm font-medium text-slate-700 mb-2">
          ファイルをダウンロードして手で置く場合
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/skill/${encodeURIComponent(slug)}/zip`}
            download
            onClick={() =>
              trackEvent("skill_download", {
                slug,
                variant: "zip",
                location: "install",
              })
            }
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            📦 ZIP をダウンロード
          </a>
          {hasTranslation ? (
            <>
              <a
                href={downloadPath(slug, "ja")}
                download
                onClick={() =>
                  trackEvent("skill_download", {
                    slug,
                    variant: "ja",
                    location: "install",
                  })
                }
                className="px-3 py-1.5 text-sm border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                📥 SKILL.md（日本語訳版）
              </a>
              <a
                href={downloadPath(slug, "en")}
                download
                onClick={() =>
                  trackEvent("skill_download", {
                    slug,
                    variant: "en",
                    location: "install",
                  })
                }
                className="px-3 py-1.5 text-sm border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                📥 SKILL.md（英語原本）
              </a>
            </>
          ) : (
            <a
              href={downloadPath(slug, originalIsJapanese ? "ja" : "en")}
              download
              onClick={() =>
                trackEvent("skill_download", {
                  slug,
                  // 1種類しか無いとき: 原文が日本語なら日本語版、そうでなければ英語版（原本）
                  variant: originalIsJapanese ? "ja" : "en",
                  location: "install",
                })
              }
              className="px-3 py-1.5 text-sm border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
            >
              📥 SKILL.md をダウンロード
            </a>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500 leading-relaxed">
          ZIP は展開してできたフォルダを、そのままスキルフォルダに置きます。SKILL.md だけを取得した場合は、スキル名のフォルダを作ってその中に SKILL.md
          という名前で保存します。
          {!isOriginal && (
            <>
              {" "}
              ZIP に入るのは SKILL.md と README だけです。原本にスクリプトや参考資料が付いているスキルは、GitHub の原本もあわせて確認してください。
            </>
          )}
        </p>
      </div>
    </section>
  );
}
