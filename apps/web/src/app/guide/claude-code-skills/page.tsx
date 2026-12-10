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
import { CATEGORY_LABELS, getRankedSkills, getStats } from "@/lib/meilisearch";
import {
  DOCS_CHECKED_LABEL,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

export const revalidate = 86400;

const PATH = "/guide/claude-code-skills";
const TITLE = "Claude Code Skills 一覧・使い方｜置き場所と開発向けスキル";
const H1 = "Claude Code Skills 一覧・使い方";
const DESCRIPTION =
  "Claude Code のスキル（Claude Code Skills）の使い方を、公式ドキュメントをもとに整理。置き場所、SKILL.md の書き方、呼び出し方、プラグインでの入れ方と、開発向けのスキルを品質スコア順に並べた一覧です。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 15;
const CATEGORIES = ["development", "devops", "security", "ai-development"];

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "Claude Code のスキルはどこに置きますか？",
    a: "個人用は ~/.claude/skills/スキル名/SKILL.md、プロジェクト用は .claude/skills/スキル名/SKILL.md です。個人用はそのパソコンのすべてのプロジェクトで使え、プロジェクト用はリポジトリに入れておくとチームで共有できます。",
  },
  {
    q: "スキルはどうやって呼び出しますか？",
    a: "頼んだ仕事がスキルの説明に合うと、Claude が自分でそのスキルを使います。自分で指定するときは /スキル名 と入力します。",
  },
  {
    q: "カスタムコマンド（スラッシュコマンド）とスキルは別のものですか？",
    a: "Claude Code のドキュメントでは、カスタムコマンドはスキルに統合されたと説明されています。スキルは /スキル名 で呼び出せます。",
  },
  {
    q: "Claude アプリで使っているスキルは、Claude Code でも使えますか？",
    a: "Claude のヘルプと Claude Code のドキュメントによると、Claude の設定で有効にしたスキルは、同じ Claude アカウントでサインインした Claude Code（v2.1.273 以降）にも読み込まれます。API キーでサインインしているときなどは同期されません。",
  },
];

export default async function Page() {
  const [stats, ranked] = await Promise.all([
    getStats(),
    getRankedSkills({ vendor: "claude", categories: CATEGORIES, limit: LIMIT }),
  ]);
  const listName = "Claude Code 向けの開発スキル（品質スコア順）";
  const categoryNames = CATEGORIES.map((c) => CATEGORY_LABELS[c]).join("、");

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
          Claude Code は、決まった場所に置いたスキルのフォルダを読み込みます。このページでは、置き場所と呼び出し方を公式ドキュメントをもとにまとめ、あわせて開発向けのスキルを品質スコア順に並べます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_CHECKED_LABEL}</p>
      </GuideHeader>

      <GuideSection title="置き場所">
        <Prose>
          <ul>
            <li>
              <strong>個人用</strong> … <code>~/.claude/skills/スキル名/SKILL.md</code>。そのパソコンのすべてのプロジェクトで使えます。
            </li>
            <li>
              <strong>プロジェクト用</strong> … <code>.claude/skills/スキル名/SKILL.md</code>。リポジトリに入れておくと、チームの人も同じスキルを使えます。
            </li>
            <li>
              <strong>プラグイン</strong> … プラグインの中の <code>skills/スキル名/SKILL.md</code>。
            </li>
          </ul>
          <p>同じ名前のスキルが複数の場所にあるときは、組織で配っているもの、個人用、プロジェクト用の順に優先されます。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="SKILL.md の書き方">
        <Prose>
          <p>
            SKILL.md は、先頭の設定（名前や説明）と、その下の本文（Claude に読ませる手順）の2つでできています。Claude Code では設定の項目はどれも省略でき、
            <code>description</code> だけが推奨されています。<code>name</code> を省くと、フォルダ名がスキル名になります。
          </p>
          <p>
            Claude Code のスキルは、複数のツールで使える共通形式（Agent Skills）に沿っています。形式そのものは{" "}
            <Link href="/guide/agent-skills-toha">Agent Skills とは</Link> にまとめました。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="呼び出し方">
        <Prose>
          <ul>
            <li>頼んだ仕事がスキルの説明に合うと、Claude が自分でそのスキルを使います。</li>
            <li>
              自分で指定するときは <code>/スキル名</code> と入力します。
            </li>
            <li>
              設定に <code>disable-model-invocation: true</code> と書くと、自分で呼んだときだけ動くスキルになります。
            </li>
          </ul>
          <p>以前の「カスタムコマンド」は、スキルに統合されています。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="プラグインでまとめて入れる">
        <Prose>
          <p>
            プラグインを入れると、その中のスキルも一緒に入ります。プラグインの配布元（マーケットプレイス）を登録してから、プラグインを選んで入れます。
          </p>
          <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 text-sm overflow-x-auto">
            <code className="!bg-transparent !p-0">{`/plugin marketplace add anthropics/claude-plugins-official
/plugin install commit-commands@claude-plugins-official`}</code>
          </pre>
          <p>
            プラグインに入っているスキルは、<code>/プラグイン名:スキル名</code> の形で呼び出します。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="このサイトのスキルを入れる">
        <Prose>
          <ol>
            <li>下の一覧や <Link href="/directory?vendor=claude">Claude 向けのスキル一覧</Link> から、スキルのページを開く。</li>
            <li>説明・ライセンス・原本のリポジトリを確認する。</li>
            <li>
              ページの「インストール」欄のコマンドを実行するか、ZIP をダウンロードして <code>~/.claude/skills/</code> に展開する。
            </li>
          </ol>
          <p>
            ダウンロードできるのは、寛容なライセンスのスキルです。それ以外のスキルは、原本のリポジトリへのリンクから取得してください。スキルは Claude に手順やコードを実行させるものなので、入れる前に SKILL.md の中身を読んでおくことを勧めます。
          </p>
        </Prose>
        <OfficialSources keys={["claudeCode", "claudeCodePlugins", "spec"]} />
      </GuideSection>

      <GuideSection id="ranking" title={`開発向けスキル 品質スコア順の ${ranked.skills.length} 件`}>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={[
              "想定ツールが「Claude 向け」として収録されているスキルが対象（置き場所やリポジトリ名から判定したもので、動作を確かめたものではありません）。",
              `カテゴリが ${categoryNames} のもの。`,
            ]}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
          />
        </div>
        <p className="mt-4 text-sm flex flex-wrap gap-x-4 gap-y-1">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/ranking/${c}`} className="text-blue-700 underline">
              {CATEGORY_LABELS[c]}のランキング
            </Link>
          ))}
        </p>
      </GuideSection>

      <div className="mt-12">
        <Faq items={FAQ} />
      </div>

      <OtherGuides current={PATH} />
    </main>
  );
}
