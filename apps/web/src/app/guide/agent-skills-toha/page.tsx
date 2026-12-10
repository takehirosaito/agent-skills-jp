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
  SelectionCriteria,
} from "@/components/guide/GuideParts";
import { getRankedSkills, getStats } from "@/lib/meilisearch";
import {
  DOCS_CHECKED_LABEL,
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";
import { skillCountText } from "@/lib/site-copy";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/guide/agent-skills-toha";
const TITLE = "Agent Skills（Claude Skills）とは｜しくみ・SKILL.md・対応ツール";
const H1 = "Agent Skills とは";
const DESCRIPTION =
  "Agent Skills は、AIエージェントに仕事のやり方を足すための共通形式です。フォルダの中身、SKILL.md の決まり、読み込まれ方、対応しているツールと置き場所を、公式ドキュメントをもとに整理しました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 10;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "Agent Skills と Claude Skills は違うものですか？",
    a: "同じ形式を指しています。Agent Skills は、もとは Anthropic が Claude 向けに作り、いまはオープンな標準として公開されている形式の名前です。Claude で使うスキルを Claude Skills と呼ぶことがありますが、中身は同じ SKILL.md のフォルダです。",
  },
  {
    q: "スキルの中身は何ですか？",
    a: "SKILL.md というファイルが入ったフォルダです。SKILL.md には、スキルの名前（name）と説明（description）、AI に読ませる手順を書きます。必要に応じて、スクリプト、参考資料、テンプレートなどのファイルを足します。",
  },
  {
    q: "スキルをたくさん入れると、AI の動きは重くなりますか？",
    a: "スキルは段階的に読み込まれます。はじめに読まれるのは名前と説明だけで、本文は、頼まれた仕事がスキルの説明に合ったときに読まれます。使わないスキルの本文は読まれません。",
  },
  {
    q: "どのツールで使えますか？",
    a: "agentskills.io の対応ツール一覧には、Claude Code、Claude、ChatGPT・Codex、Gemini CLI、Cursor、GitHub Copilot、VS Code、OpenCode などが載っています。スキルを置くフォルダは、ツールごとに決まっています。",
  },
];

export default async function Page() {
  const [stats, ranked] = await Promise.all([
    getStats(),
    getRankedSkills({ limit: LIMIT }),
  ]);
  const listName = "品質スコアの高い Agent Skills";

  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(CRUMBS),
          itemListJsonLd({ path: PATH, name: listName, skills: ranked.skills }),
        ]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          Agent Skills は、AIエージェントに「特定の仕事のやり方」を足すための、軽い共通形式です。中身は、
          <code className="px-1.5 py-0.5 bg-slate-100 rounded text-[0.9em]">SKILL.md</code>{" "}
          というファイルが入ったフォルダ1つ。もとは Anthropic が作り、いまはオープンな標準として公開されています。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_CHECKED_LABEL}</p>
      </GuideHeader>

      <GuideSection title="フォルダの中身">
        <Prose>
          <p>スキルは、次のようなフォルダです。必ず要るのは SKILL.md だけで、ほかの3つは必要なときに足します。</p>
          <ul>
            <li>
              <code>SKILL.md</code> … スキルの名前・説明と、AI に読ませる手順を書く（必須）
            </li>
            <li>
              <code>scripts/</code> … AI が実行するコード
            </li>
            <li>
              <code>references/</code> … 必要なときに読む参考資料
            </li>
            <li>
              <code>assets/</code> … テンプレートなどの素材
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="SKILL.md の決まり">
        <Prose>
          <p>
            SKILL.md の先頭には、<code>name</code> と <code>description</code> を書きます。仕様では、この2つが必須です。
          </p>
          <ul>
            <li>
              <code>name</code> … 64字まで。英小文字・数字・ハイフンだけ。先頭と末尾にハイフンは使えず、ハイフンを続けて書くこともできません。フォルダ名と同じにします。
            </li>
            <li>
              <code>description</code> … 1,024字まで。空にはできません。何をするスキルか、どんなときに使うかを書きます。AI はこの文を見て、スキルを使うかどうかを決めます。
            </li>
          </ul>
          <p>
            ほかに、<code>license</code>（ライセンス）、<code>compatibility</code>（動かすのに必要な環境。500字まで）、
            <code>metadata</code>（任意の付加情報）、<code>allowed-tools</code>（あらかじめ許可するツール。実験的な項目）を書けます。
          </p>
          <p>
            ツールによっては、決まりがこれよりゆるいことがあります。たとえば Claude Code では、項目はどれも省略でき、
            <code>description</code> だけが推奨とされています。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="読み込まれ方">
        <Prose>
          <p>スキルは、必要な分だけ段階的に読み込まれます。たくさん入れておいても、使わないスキルの本文は読まれません。</p>
          <ol>
            <li>はじめに読まれるのは、名前と説明だけ（1つあたり約100トークン）。</li>
            <li>頼まれた仕事がスキルの説明に合うと、SKILL.md の本文が読まれる（5,000トークン未満が推奨）。</li>
            <li>scripts や references のファイルは、必要になったときだけ読まれる。</li>
          </ol>
          <p>
            このため仕様では、SKILL.md を500行未満に収めることを勧めています。細かい資料は references/ などの別ファイルに分けておくと、必要なときだけ読まれます。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="対応しているツールと置き場所">
        <Prose>
          <p>
            agentskills.io の対応ツール一覧には、確認した時点で 46 のツールが載っています。Claude Code、Claude、ChatGPT・Codex、Gemini CLI、Cursor、GitHub Copilot、VS Code、OpenCode などです。
          </p>
          <p>個人用のスキルを置くフォルダは、ツールごとに決まっています。</p>
        </Prose>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm border border-slate-200">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="p-3 border-b border-slate-200">ツール</th>
                <th className="p-3 border-b border-slate-200">個人用</th>
                <th className="p-3 border-b border-slate-200">プロジェクト用</th>
              </tr>
            </thead>
            <tbody className="[&_td]:p-3 [&_td]:border-b [&_td]:border-slate-200 [&_td]:align-top [&_code]:text-[0.9em]">
              <tr>
                <td>Claude Code</td>
                <td><code>~/.claude/skills/</code></td>
                <td><code>.claude/skills/</code></td>
              </tr>
              <tr>
                <td>Codex</td>
                <td><code>~/.agents/skills/</code></td>
                <td><code>.agents/skills/</code></td>
              </tr>
              <tr>
                <td>Gemini CLI</td>
                <td>
                  <code>~/.gemini/skills/</code> または <code>~/.agents/skills/</code>
                </td>
                <td>
                  <code>.gemini/skills/</code> または <code>.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <td>GitHub Copilot</td>
                <td>
                  <code>~/.copilot/skills</code> または <code>~/.agents/skills</code>
                </td>
                <td>
                  <code>.github/skills</code>、<code>.claude/skills</code>、<code>.agents/skills</code> のどれか
                </td>
              </tr>
              <tr>
                <td>Claude（アプリ）</td>
                <td colSpan={2}>フォルダには置かず、アプリの画面からスキルの ZIP をアップロードする</td>
              </tr>
            </tbody>
          </table>
        </div>
        <Prose>
          <p className="mt-4">
            くわしい手順は、
            <Link href="/guide/claude-skills-tsukaikata">Claude Skills の使い方</Link>、
            <Link href="/guide/claude-code-skills">Claude Code Skills 一覧・使い方</Link>、
            <Link href="/guide/codex-skills">Codex Skills 一覧・使い方</Link>、
            <Link href="/guide/github-copilot-skills">GitHub Copilot の Agent Skills</Link>、
            <Link href="/guide/gemini-cli-skills">Gemini CLI の Agent Skills</Link>
            に分けて書いています。作り方は <Link href="/guide/claude-skills-tsukurikata">Claude Skills の作り方</Link>、MCP などとの違いは{" "}
            <Link href="/guide/skills-mcp-chigai">Agent Skills と MCP の違い</Link> へ。
          </p>
          <p>
            Gemini CLI の公式サイトには、無料枠と Google One の利用者向けには 2026年6月18日に Antigravity CLI に置き換わった、という案内が出ています。Gemini CLI を使う場合は、自分の契約で使えるかを公式サイトで確認してください。
          </p>
        </Prose>
        <OfficialSources
          keys={["spec", "specDetail", "claudeCode", "codex", "gemini", "copilotConcept", "claudeHelpUse"]}
        />
        <p className="mt-2 text-sm text-slate-500">
          GitHub Copilot の行と、Claude（アプリ）の行は、{DOCS_RECHECKED.label}に確認した内容です。
        </p>
      </GuideSection>

      <GuideSection title="このサイトでできること">
        <Prose>
          <p>
            このサイトは、公開されている Agent Skills を集めて、日本語の説明をつけたデータベースです。いま {skillCountText(stats.totalSkills)}
            を収録しています。
          </p>
          <ul>
            <li>
              <Link href="/directory">全スキル一覧</Link> と <Link href="/category">カテゴリ一覧</Link> から、日本語で探す
            </li>
            <li>各スキルのページで、説明・ライセンス・原本のリポジトリを確認する</li>
            <li>寛容なライセンスのスキルは、SKILL.md や ZIP をダウンロードして、上の表のフォルダに置く</li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection id="ranking" title={`品質スコアの高いスキル ${ranked.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          どんなスキルがあるかを見る入口として、収録スキル全体から品質スコアの高い順に並べました。
        </p>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={["このサイトに収録している全カテゴリ・全ツール向けのスキルが対象。"]}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
          />
        </div>
        <p className="mt-4 text-sm">
          <Link href="/ranking" className="text-blue-700 underline">
            カテゴリ別のランキングを見る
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
