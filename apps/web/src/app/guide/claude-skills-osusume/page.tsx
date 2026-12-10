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
import { getOriginalSkills, getRankedSkills, getStats } from "@/lib/meilisearch";
import {
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

export const revalidate = 86400;

const PATH = "/guide/claude-skills-osusume";
const TITLE = "Claude Skills おすすめ一覧｜品質スコア順と選び方";
const H1 = "Claude Skills おすすめ一覧";
const DESCRIPTION =
  "Claude 向けに公開されているスキル（Claude Skills）を、品質スコア・スター数・更新日で機械的に並べた、おすすめの一覧です。選び方の基準と、Claude Code・Claude アプリへの入れ方もあわせて載せています。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 20;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "この「おすすめ」は、どうやって選んでいますか？",
    a: "人が選んだものではありません。Claude 向けとして収録しているスキルを、品質スコア（公開情報から自動で計算した点数）、スター数、更新日の順で機械的に並べています。対象は、ライセンスが MIT・Apache-2.0 などで、日本語の説明があるスキルです。同じリポジトリからは2件までにしています。",
  },
  {
    q: "品質スコアが高いスキルは、安全ですか？",
    a: "品質スコアは、スター数や更新の新しさなどの公開情報から計算した点数で、中身を動かして確かめた評価ではありません。スキルは Claude に手順やコードを実行させるものなので、入れる前に SKILL.md と同梱のスクリプトを読んで確かめてください。",
  },
  {
    q: "仕事の内容に合うスキルを探すには？",
    a: "用途・ツール別のページ（議事録、Excel、PDF、SEO など）か、検索を使ってください。カテゴリ別のランキングと、職種別の一覧もあります。",
  },
];

export default async function Page() {
  const [stats, ranked, originals] = await Promise.all([
    getStats(),
    getRankedSkills({ vendor: "claude", limit: LIMIT }),
    getOriginalSkills({ limit: 6 }),
  ]);
  const claudeTotal = stats.byVendor.claude ?? 0;

  return (
    <main className="max-w-4xl mx-auto py-10 px-6">
      <JsonLd
        data={[
          breadcrumbJsonLd(CRUMBS),
          itemListJsonLd({ path: PATH, name: H1, skills: ranked.skills }),
        ]}
      />
      <GuideHeader crumbs={CRUMBS} title={H1}>
        <p>
          Claude 向けとして収録しているスキル
          {claudeTotal > 0 ? `（${claudeTotal.toLocaleString()} 件）` : ""}
          から、品質スコアの高い順に {ranked.skills.length} 件を並べました。数値で機械的に並べた一覧で、中身を動かして確かめた評価ではありません。入れる前に、各スキルのページで説明とライセンスを確認してください。
        </p>
      </GuideHeader>

      <GuideSection id="ranking" title={`品質スコア順の ${ranked.skills.length} 件`}>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={[
              "想定ツールが「Claude 向け」として収録されているスキルが対象（置き場所やリポジトリ名から判定したもので、動作を確かめたものではありません）。",
            ]}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
          />
        </div>
        <p className="mt-4 text-sm">
          <Link href="/directory?vendor=claude" className="text-blue-700 underline">
            Claude 向けのスキルをすべて見る
          </Link>
        </p>
      </GuideSection>

      {originals.skills.length > 0 && (
        <GuideSection title="ALSEL独自スキル（新しい順）">
          <p className="text-slate-700 mb-4">
            株式会社ALSELが作って公開しているスキルです。品質スコアを計算していないので、上の順位とは別に、更新日の新しい順で {originals.skills.length} 件を載せます。ライセンスはすべて MIT です。
          </p>
          <RankedSkillList skills={originals.skills} ranked={false} />
          <p className="mt-4 text-sm">
            <Link href="/new" className="text-blue-700 underline">
              ALSEL独自スキルの新着をすべて見る
            </Link>
          </p>
        </GuideSection>
      )}

      <GuideSection title="Claude にスキルを入れる方法">
        <Prose>
          <p>Claude でスキルを使う入口は、大きく2つあります（公式ドキュメントの確認日: {DOCS_RECHECKED.label}）。</p>
          <ul>
            <li>
              <strong>Claude Code</strong> … スキルのフォルダを <code>~/.claude/skills/</code>（個人用）か、プロジェクトの{" "}
              <code>.claude/skills/</code> に置きます。くわしくは{" "}
              <Link href="/guide/claude-code-skills">Claude Code のスキル</Link> へ。
            </li>
            <li>
              <strong>Claude（アプリ）</strong> … スキルのフォルダを ZIP にして、アプリの画面からアップロードします。ZIP は、スキルのフォルダがいちばん上に来る形にします。手順は{" "}
              <Link href="/guide/claude-skills-tsukaikata">Claude Skills の使い方</Link> にまとめました。
            </li>
          </ul>
          <p>
            Claude のヘルプと Claude Code のドキュメントによると、Claude の設定で有効にしたスキルは、同じ Claude アカウントでサインインした Claude Code（v2.1.273 以降）にも読み込まれます。読み込みは一方向で、Claude Code のフォルダに置いたスキルがアプリ側に入ることはありません。API キーでサインインしているときなどは同期されないので、その場合は使いたい入口ごとに入れます。
          </p>
          <p>
            自作のスキルをアップロードできるプランは、公式の案内で確認してください（公式ページの間で書き方に違いがあったため、ここでは書いていません）。
          </p>
          <p>
            このサイトの各スキルのページには、SKILL.md と ZIP のダウンロード、Claude Code に入れるコマンドを載せています（ダウンロードできるのは寛容なライセンスのスキルです）。
          </p>
        </Prose>
        <OfficialSources
          keys={["claudeCode", "claudePlatform", "claudeHelpUse", "claudeHelpCreate"]}
          checked={DOCS_RECHECKED}
        />
      </GuideSection>

      <div className="mt-12">
        <Faq items={FAQ} />
      </div>

      <OtherGuides current={PATH} />
    </main>
  );
}
