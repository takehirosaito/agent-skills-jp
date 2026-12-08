import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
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
  DOCS_CHECKED_LABEL,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

export const revalidate = 86400;

const PATH = "/guide/claude-skills-osusume";
const TITLE = "Claude のスキル おすすめ一覧｜品質スコア順";
const H1 = "Claude のスキル おすすめ一覧";
const DESCRIPTION =
  "Claude 向けに公開されているスキルを、品質スコア・スター数・更新日で機械的に並べた一覧です。選び方の基準と、Claude Code・Claude アプリへの入れ方もあわせて載せています。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 20;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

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
              "対応AIが「Anthropic Claude」として収録されているスキルが対象。",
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
          <p>Claude でスキルを使う入口は、大きく2つあります（公式ドキュメントの確認日: {DOCS_CHECKED_LABEL}）。</p>
          <ul>
            <li>
              <strong>Claude Code</strong> … スキルのフォルダを <code>~/.claude/skills/</code>（個人用）か、プロジェクトの{" "}
              <code>.claude/skills/</code> に置きます。くわしくは{" "}
              <Link href="/guide/claude-code-skills">Claude Code のスキル</Link> へ。
            </li>
            <li>
              <strong>Claude（アプリ）</strong> … 「Customize」→「Skills」を開いて、スキルの ZIP をアップロードします。ZIP は、スキルのフォルダがいちばん上に来る形にします。
            </li>
          </ul>
          <p>
            アプリにアップロードしたスキルは、Claude Code などほかの入口には自動では共有されません。使いたい入口ごとに入れます。
          </p>
          <p>
            自作のスキルをアップロードできるプランは、公式の案内で確認してください（公式ページの間で書き方に違いがあったため、ここでは書いていません）。
          </p>
          <p>
            このサイトの各スキルのページには、SKILL.md と ZIP のダウンロード、Claude Code に入れるコマンドを載せています（ダウンロードできるのは寛容なライセンスのスキルです）。
          </p>
        </Prose>
        <OfficialSources keys={["claudeCode", "claudePlatform", "claudeHelpUse", "claudeHelpCreate"]} />
      </GuideSection>

      <OtherGuides current={PATH} />
    </main>
  );
}
