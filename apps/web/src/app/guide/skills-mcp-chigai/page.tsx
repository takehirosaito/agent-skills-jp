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

const PATH = "/guide/skills-mcp-chigai";
const TITLE = "Agent Skills と MCP の違い｜サブエージェント・プロンプトとの使い分け";
const H1 = "Agent Skills と MCP の違い";
const DESCRIPTION =
  "Agent Skills（Claude Skills）と MCP の違いを、Anthropic の公式の説明をもとに整理。サブエージェント、カスタムコマンド、プロジェクト、プロンプト、CLAUDE.md との違いと使い分けもまとめました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 8;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "MCP と Agent Skills の違いは何ですか？",
    a: "MCP は、AI を外部のサービスやデータにつなぐしくみです。スキルは、特定の仕事や手順のやり方を AI に教えるものです。Anthropic は「MCP は Claude をデータにつなぎ、スキルはそのデータで何をするかを教える」と説明しています。",
  },
  {
    q: "MCP とスキルは、どちらか片方を選ぶものですか？",
    a: "いいえ。Anthropic の説明では、両方を一緒に使うことが勧められています。MCP で道具やデータにつなぎ、スキルでその道具の上手な使い方や仕事の手順を教える、という組み合わせです。",
  },
  {
    q: "Agent Skills とプロンプトの違いは何ですか？",
    a: "プロンプトはその会話の中だけで使う指示です。スキルは、何度も使う手順をフォルダにまとめておき、必要なときだけ読み込ませるものです。Anthropic は、同じプロンプトを何度も打っていることに気づいたら、スキルにする合図だと説明しています。",
  },
  {
    q: "スキルとサブエージェントはどう使い分けますか？",
    a: "スキルは、どのエージェントにも読み込ませられる手順や知識です。サブエージェントは、メインの会話とは別に動く作業役です。Anthropic は、専門の知識を教えたいときはスキル、使えるツールや文脈を分けて独立に仕事をさせたいときはサブエージェント、と説明しています。サブエージェントがスキルを使うこともできます。",
  },
];

const ROWS: { name: string; what: string; when: string }[] = [
  {
    name: "スキル（Agent Skills）",
    what: "仕事の手順ややり方を、フォルダ（SKILL.md）にまとめたもの。必要なときだけ読み込まれる。",
    when: "同じ手順を何度も使う。決まった形で成果物を作らせたい。",
  },
  {
    name: "MCP",
    what: "AI を外部のサービスやデータにつなぐしくみ。",
    when: "社内のデータベースや外部のサービスを AI から使いたい。",
  },
  {
    name: "サブエージェント",
    what: "メインの会話とは別に動く作業役。使えるツールや文脈を分けられる。",
    when: "独立した作業を任せたい。メインの会話を汚したくない。",
  },
  {
    name: "プロジェクト（Projects）",
    what: "そのプロジェクトのチャットで常に読み込まれる、背景の知識。",
    when: "特定の仕事の資料や前提を、いつも踏まえてほしい。",
  },
  {
    name: "プロンプト",
    what: "その会話の中で出す指示。",
    when: "1回きりの頼みごと。",
  },
  {
    name: "カスタム指示・CLAUDE.md",
    what: "すべての会話（CLAUDE.md は、そのプロジェクトの作業）で常に効く指示。",
    when: "いつも守ってほしい決まりや好みを伝えたい。",
  },
];

export default async function Page() {
  const topic = getTopic("mcp");
  const related = topic
    ? await getTopicSkills(topic, { limit: LIMIT, perRepo: 1 })
    : { skills: [], originals: [], total: 0 };
  const listName = "MCP に関係するスキル";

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
          ひとことで言うと、<strong>MCP は AI を外部のデータやサービスに「つなぐ」しくみ</strong>、
          <strong>スキルは仕事の「やり方」を教えるもの</strong>です。役割が違うので、どちらかを選ぶのではなく、組み合わせて使えます。このページでは、MCP のほか、サブエージェント、コマンド、プロジェクト、プロンプトとの違いを、Anthropic の公式の説明をもとにまとめます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_RECHECKED.label}</p>
      </GuideHeader>

      <GuideSection title="早見表">
        {/* スマホ: 1つずつ積む */}
        <dl className="space-y-3 md:hidden">
          {ROWS.map((r) => (
            <div key={r.name} className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="font-bold text-slate-900">{r.name}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-slate-700">{r.what}</dd>
              <dd className="mt-2 text-sm leading-relaxed text-slate-600">
                <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                  向いている場面
                </span>
                {r.when}
              </dd>
            </div>
          ))}
        </dl>
        {/* PC: 表 */}
        <div className="hidden md:block">
          <table className="w-full text-sm border border-slate-200">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="p-3 border-b border-slate-200 whitespace-nowrap">しくみ</th>
                <th className="p-3 border-b border-slate-200">何をするものか</th>
                <th className="p-3 border-b border-slate-200">向いている場面</th>
              </tr>
            </thead>
            <tbody className="[&_td]:p-3 [&_td]:border-b [&_td]:border-slate-200 [&_td]:align-top">
              {ROWS.map((r) => (
                <tr key={r.name}>
                  <td className="font-bold text-slate-900 whitespace-nowrap">{r.name}</td>
                  <td>{r.what}</td>
                  <td>{r.when}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          「向いている場面」は、下の公式の説明をもとに、このサイトでまとめた目安です。
        </p>
      </GuideSection>

      <GuideSection title="MCP との違い">
        <Prose>
          <p>
            Anthropic の解説記事は、「MCP は Claude をデータにつなぎ、スキルはそのデータで何をするかを教える」と説明しています。Claude のヘルプでも、MCP は外部のサービスやデータソースにつなぐもの、スキルは特定の仕事や作業の流れを進めるための手順の知識、と書き分けられています。
          </p>
          <p>
            たとえば、社内のデータベースや Excel のファイルに Claude からアクセスできるようにするのは MCP の役目です。そのデータを使って「毎月の報告書をこの形で作る」という手順を教えるのがスキルです。
          </p>
          <p>
            両方を一緒に使うこともできます。Anthropic は、つなぐのは MCP、手順の知識はスキル、という組み合わせを勧めています。MCP でつないだ道具の「上手な使い方」をスキルで教える形です。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="サブエージェントとの違い">
        <Prose>
          <p>
            Claude Code のドキュメントでは、スキルは「どの文脈にも読み込める、使い回しのきく内容」、サブエージェントは「メインの会話とは別に動く、切り離された作業役」と説明されています。
          </p>
          <p>
            Anthropic の解説記事は、専門の知識をどのエージェントにも使わせたいならスキル、使えるツールや文脈を分けて独立に仕事をさせたいならサブエージェント、と使い分けを書いています。Claude Code と Agent SDK では、サブエージェントもメインのエージェントと同じようにスキルを使えます。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="カスタムコマンド（スラッシュコマンド）との違い">
        <Prose>
          <p>
            Claude Code では、カスタムコマンドはスキルに統合されています。以前の <code>.claude/commands/</code> のファイルはそのまま動き、スキルは <code>/スキル名</code> で呼び出せます。新しく作るなら、スキルとして作る形になります。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="プロジェクト（Projects）との違い">
        <Prose>
          <p>
            Anthropic の解説記事は、「プロジェクトは『知っておくべきこと』、スキルは『やり方』」と説明しています。Claude のヘルプでは、プロジェクトはその中のチャットで常に読み込まれる背景の知識、スキルは必要なときに動く手順で、Claude のどこでも使える、と書かれています。
          </p>
          <p>同じ指示をいくつものプロジェクトに書き写しているなら、スキルにする合図だとも説明されています。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="プロンプト・カスタム指示・CLAUDE.md との違い">
        <Prose>
          <ul>
            <li>
              <strong>プロンプト</strong> … その場かぎりの指示です。同じプロンプトを何度も打っているなら、スキルにする合図だと Anthropic は説明しています。
            </li>
            <li>
              <strong>カスタム指示</strong> … すべての会話に広く効きます。スキルは仕事ごとのもので、関係するときだけ読み込まれます（Claude のヘルプ）。
            </li>
            <li>
              <strong>CLAUDE.md</strong>（Claude Code） … 常に読み込まれます。スキルの本文は、使うときだけ読み込まれます。Claude Code のドキュメントは、Claude にいつも知っていてほしいことは CLAUDE.md に、ときどき必要な資料や、自分で呼び出す作業の流れはスキルに、と書いています。
            </li>
          </ul>
        </Prose>
        <OfficialSources
          keys={["claudeSkillsExplained", "claudeHelpWhat", "claudeCode", "claudeCodeFeatures"]}
          checked={DOCS_RECHECKED}
        />
      </GuideSection>

      <GuideSection id="ranking" title={`MCP に関係するスキル ${related.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          MCP とスキルを組み合わせる例として、スキル名か説明文に「MCP」が入っているスキルを、品質スコアの高い順に並べました（スキル名に語が入っているものを先に。同じリポジトリからは1件まで）。
        </p>
        <RankedSkillList skills={related.skills} />
        <p className="mt-4 text-sm">
          <Link href="/topic/mcp" className="text-blue-700 underline">
            MCP のスキルをもっと見る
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
