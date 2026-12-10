import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Faq, type FaqItem } from "@/components/Faq";
import {
  GuideHeader,
  GuideSection,
  OfficialSources,
  OtherGuides,
  Prose,
  RankedSkillList,
} from "@/components/guide/GuideParts";
import { getTopicSkills } from "@/lib/meilisearch";
import {
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";
import { getTopic } from "@/lib/topics";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/guide/claude-skills-tsukurikata";
const TITLE = "Claude Skills の作り方｜SKILL.md の書き方と決まり";
const H1 = "Claude Skills の作り方";
const DESCRIPTION =
  "Claude のスキル（Agent Skills）の作り方を、公式ドキュメントをもとに整理。フォルダの構成、SKILL.md の書き方、name と description の決まり、Claude アプリと Claude Code での作り方、確かめ方をまとめました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 10;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const EXAMPLE = `---
name: meeting-minutes
description: 会議の文字起こしから議事録を作る。決定事項・宿題・担当者・期限を表にまとめる。ユーザーが議事録、会議メモ、ミーティングのまとめを頼んだときに使う。
---

# 議事録の作り方

1. 文字起こしを読み、議題ごとに区切る。
2. 議題ごとに「決まったこと」「宿題（担当者・期限）」を抜き出す。
3. 下の形で出力する。分からない担当者や期限は「未定」と書く。

## 出力の形
- 会議名・日付・参加者
- 決定事項（箇条書き）
- 宿題の表（内容／担当者／期限）`;

const FAQ: FaqItem[] = [
  {
    q: "スキルを作るのに、プログラミングは必要ですか？",
    a: "必須ではありません。スキルに最低限必要なのは SKILL.md という文章のファイル1つです。決まった処理をコードでやらせたいときだけ、scripts フォルダにスクリプトを足します。",
  },
  {
    q: "SKILL.md には何を書けばよいですか？",
    a: "先頭に name（スキルの名前）と description（何をするスキルか、どんなときに使うか）を書き、その下に AI に読ませる手順を書きます。Agent Skills の仕様では、本文は500行未満に収め、細かい資料は別のファイルに分けることが勧められています。",
  },
  {
    q: "description はどう書くと使われやすくなりますか？",
    a: "仕様では、何をするスキルかと、どんなときに使うかの両方を書き、AI が仕事を見分ける手がかりになる具体的な語を入れることが勧められています。AI はこの文を見て、スキルを使うかどうかを決めます。",
  },
  {
    q: "作ったスキルは、Claude 以外のツールでも使えますか？",
    a: "Agent Skills は共通の形式なので、同じ SKILL.md のフォルダを、この形式に対応したほかのツール（Claude Code、Codex、GitHub Copilot、Gemini CLI など）の決まったフォルダに置いて使えます。ただし、ツールごとに独自の設定項目や細かい決まりの違いがあります。",
  },
];

export default async function Page() {
  const topic = getTopic("skill-creation");
  const related = topic
    ? await getTopicSkills(topic, { limit: LIMIT, perRepo: 2 })
    : { skills: [], originals: [], total: 0 };
  const listName = "スキルの作成・管理に使えるスキル";

  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(CRUMBS),
          itemListJsonLd({ path: PATH, name: listName, skills: related.skills }),
        ]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          スキルは、<code className="px-1.5 py-0.5 bg-slate-100 rounded text-[0.9em]">SKILL.md</code>{" "}
          というファイルを入れたフォルダです。文章で手順を書くだけで作れます。このページでは、フォルダの構成、SKILL.md の書き方と決まり、Claude アプリと Claude Code での作り方を、公式ドキュメントをもとにまとめます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_RECHECKED.label}</p>
      </GuideHeader>

      <GuideSection title="1. フォルダを作る">
        <Prose>
          <p>
            スキルの名前でフォルダを作り、その中に SKILL.md を置きます。必ず要るのは SKILL.md だけです。仕様では、必要に応じて次のフォルダを足すことが勧められています。
          </p>
          <ul>
            <li>
              <code>scripts/</code> … AI が実行するコード
            </li>
            <li>
              <code>references/</code> … 必要なときに読む参考資料
            </li>
            <li>
              <code>assets/</code> … テンプレート、画像、データなどの素材
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="2. SKILL.md を書く">
        <Prose>
          <p>
            SKILL.md は、先頭の設定（<code>---</code> で囲んだ部分）と、その下の本文でできています。下は、このページ用に作った例です。
          </p>
        </Prose>
        <pre className="mt-4 bg-slate-900 text-slate-100 rounded-lg p-4 text-sm overflow-x-auto">
          <code>{EXAMPLE}</code>
        </pre>
      </GuideSection>

      <GuideSection title="3. name と description の決まり">
        <Prose>
          <p>Agent Skills の仕様（agentskills.io）では、次のように決められています。</p>
          <ul>
            <li>
              <code>name</code> … 64字まで。英小文字・数字・ハイフンだけ。先頭と末尾にハイフンは使えず、ハイフンを続けて書くこともできません。フォルダ名と同じにします。
            </li>
            <li>
              <code>description</code> … 1,024字まで。空にはできません。何をするスキルか、どんなときに使うかを書きます。
            </li>
          </ul>
          <p>使う場所によって、決まりが少し違います。確認できた違いは次のとおりです。</p>
          <ul>
            <li>
              Claude の開発者向けドキュメントでは、<code>name</code> に <code>anthropic</code> と <code>claude</code> という語は使えないとされています。
            </li>
            <li>
              Claude のヘルプ（アプリにアップロードするスキルの説明）では、<code>name</code> は人が読める名前（例: Brand Guidelines、64字まで）、<code>description</code> は200字まで、と書かれています。
            </li>
            <li>
              Claude Code では、項目はどれも省略でき、<code>description</code> だけが推奨とされています。スキルの一覧に出る説明は、1,536字で切られます。
            </li>
          </ul>
          <p>
            複数の場所で使うつもりなら、いちばん厳しい決まりに合わせておくと安心です（<code>name</code> は英小文字とハイフン、<code>description</code> は短めに）。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="4. description の書き方">
        <Prose>
          <p>
            AI は description を見て、そのスキルを使うかどうかを決めます。仕様では、「何をするか」と「どんなときに使うか」の両方を書き、仕事を見分ける手がかりになる具体的な語を入れることが勧められています。仕様に載っている良い例は、次のような文です。
          </p>
          <blockquote className="border-l-4 border-slate-300 pl-4 text-slate-600">
            Extracts text and tables from PDF files, fills PDF forms, and merges multiple PDFs. Use when working with PDF documents or when the user mentions PDFs, forms, or document extraction.
          </blockquote>
          <p>
            悪い例として挙げられているのは「Helps with PDFs.」のような、何をいつ使うのかが分からない短い文です。
          </p>
          <p>
            文の形については、公式の資料の間で勧め方が違います。Claude の開発者向けドキュメントは三人称で書くことを、agentskills.io の手引きは「〜のときにこのスキルを使う」という指示の形で書くことを勧めています。どちらの場合も、使う場面をはっきり書く点は同じです。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="5. 本文は短く、細かい資料は分ける">
        <Prose>
          <p>
            仕様では、SKILL.md を500行未満に収め、細かい参考資料は別のファイルに分けることが勧められています。スキルは、はじめに名前と説明だけが読まれ、使うと決まったときに本文が、必要になったときに別ファイルが読まれるしくみだからです。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="6. Claude アプリで作る・入れる">
        <Prose>
          <ul>
            <li>
              <strong>会話で作ってもらう</strong> … Anthropic の手引きでは、新しいチャットで「◯◯のスキルを作りたい」と頼むと、Claude が質問をしながらスキルを作る流れが紹介されています（このとき Claude は skill-creator というスキルを読み込みます）。
            </li>
            <li>
              <strong>自分で作って入れる</strong> … スキルのフォルダを ZIP にしてアップロードします。ZIP のいちばん上にスキルのフォルダが来る形にします（フォルダの中身だけを ZIP にしない）。
            </li>
          </ul>
          <p>
            アップロードの手順と、使えるようにする設定は{" "}
            <Link href="/guide/claude-skills-tsukaikata">Claude Skills の使い方</Link> にまとめました。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="7. Claude Code で作る">
        <Prose>
          <ol>
            <li>
              <code>~/.claude/skills/スキル名/SKILL.md</code>（個人用）か、プロジェクトの{" "}
              <code>.claude/skills/スキル名/SKILL.md</code> にファイルを作ります。
            </li>
            <li>
              試します。説明に合う頼み方をして Claude に自動で使わせるか、<code>/スキル名</code> と入力して直接呼び出します。
            </li>
          </ol>
          <p>Claude Code では、先頭の設定に次のような項目も書けます。</p>
          <ul>
            <li>
              <code>disable-model-invocation: true</code> … Claude が自動では使わず、<code>/スキル名</code> で呼んだときだけ動く
            </li>
            <li>
              <code>user-invocable: false</code> … 人は呼び出さず、Claude だけが使う
            </li>
            <li>
              <code>allowed-tools</code> … スキルを使っている間、確認なしで使えるツール
            </li>
          </ul>
          <p>
            くわしくは <Link href="/guide/claude-code-skills">Claude Code Skills 一覧・使い方</Link> へ。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="8. 確かめる・気をつける">
        <Prose>
          <ul>
            <li>
              仕様には、形式が合っているかを確かめる道具として <code>skills-ref validate ./my-skill</code> が紹介されています。Claude Code には、設定の部分が読めない SKILL.md を見つける <code>claude plugin validate</code> があります。
            </li>
            <li>
              API キーやパスワードを SKILL.md やスクリプトに直接書かないでください（Claude のヘルプの注意）。
            </li>
            <li>
              人が作ったスキルを手本にするときも、入れる前に中身を読んで確かめてください。
            </li>
          </ul>
        </Prose>
        <OfficialSources
          keys={[
            "specDetail",
            "claudeBestPractices",
            "claudePlatform",
            "claudeHelpCreate",
            "claudeCode",
          ]}
          checked={DOCS_RECHECKED}
        />
      </GuideSection>

      <GuideSection id="ranking" title={`スキルの作成・管理に使えるスキル ${related.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          スキル名か説明文に「スキル作成」「skill-creator」「SKILL.md」などの語が入っているスキルを、品質スコアの高い順に並べました（スキル名に語が入っているものを先に。同じリポジトリからは2件まで）。手本として中身を読むのにも使えます。
        </p>
        <RankedSkillList skills={related.skills} />
        <p className="mt-4 text-sm">
          <Link href="/topic/skill-creation" className="text-blue-700 underline">
            スキルの作成・管理のスキルをもっと見る
          </Link>
        </p>
      </GuideSection>

      <div className="mt-12">
        <Faq items={FAQ} />
      </div>

      <OtherGuides current={PATH} />
    </main>
  );
}
