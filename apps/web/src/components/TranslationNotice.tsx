// 日本語訳の機械点検（packages/pipeline/translation_check.py）で問題が見つかったページに出す注意書き。

const TRUNCATED = new Set(["short", "truncated_headings", "unclosed_code", "repeated"]);

/** 訳を出さずに原文を出すべきか（原文と対応していない・訳されていない） */
export function shouldHideTranslation(issues: string[] | undefined): boolean {
  return !!issues?.some((r) => r === "source_mismatch" || r === "untranslated");
}

export function TranslationNotice({
  issues,
  repoUrl,
}: {
  issues: string[] | undefined;
  repoUrl?: string;
}) {
  if (!issues || issues.length === 0) return null;

  let message: string;
  if (issues.includes("source_mismatch")) {
    message =
      "このスキルの原本は、別のファイルを指す参照だけになっています。このページの日本語の説明は、原本の内容と対応していない可能性があります。内容は原本のリポジトリでご確認ください。";
  } else if (issues.includes("untranslated")) {
    message =
      "このスキルの本文は、まだ日本語に訳せていません。原文のまま表示しています。";
  } else if (issues.some((r) => TRUNCATED.has(r))) {
    message =
      "このスキルの日本語訳は、途中までしか入っていません。続きは「英語原文」に切り替えてご覧ください。";
  } else if (issues.includes("foreign_left")) {
    message =
      "このスキルの日本語訳には、まだ訳せていない部分（中国語のままの文）が残っています。";
  } else {
    return null;
  }

  return (
    <div
      className="mb-8 p-4 border border-amber-300 bg-amber-50 rounded-lg text-sm text-amber-900 leading-relaxed"
      role="note"
    >
      {message}
      {repoUrl && issues.includes("source_mismatch") && (
        <>
          {" "}
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener"
            className="underline hover:no-underline"
          >
            原本のリポジトリを開く
          </a>
        </>
      )}
    </div>
  );
}
