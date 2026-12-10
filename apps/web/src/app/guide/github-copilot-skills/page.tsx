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
import { CATEGORY_LABELS, getRankedSkills } from "@/lib/meilisearch";
import {
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/guide/github-copilot-skills";
const TITLE = "GitHub Copilot の Agent Skills｜置き場所・使い方・VS Code";
const H1 = "GitHub Copilot の Agent Skills";
const DESCRIPTION =
  "GitHub Copilot で Agent Skills を使う方法を、GitHub と VS Code の公式ドキュメントをもとに整理。使える場所、スキルの置き場所、SKILL.md の決まり、VS Code と Copilot CLI での呼び出し方、gh skill での入れ方をまとめました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 10;
const CATEGORIES = ["development", "devops", "security", "ai-development"];

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "GitHub Copilot で Agent Skills は使えますか？",
    a: "使えます。GitHub のドキュメントでは、Copilot のクラウドエージェント、コードレビュー、GitHub Copilot CLI、GitHub Copilot アプリ、VS Code のエージェントモードなどで使えると案内されています。IDE での対応は、使っているバージョンによって変わります。",
  },
  {
    q: "Copilot のスキルはどこに置きますか？",
    a: "プロジェクト用は、リポジトリの .github/skills、.claude/skills、.agents/skills のどれかです。個人用は、ホームの ~/.copilot/skills か ~/.agents/skills です。使える場所は、Copilot を動かす場所によって変わると GitHub のドキュメントに書かれています。",
  },
  {
    q: "Claude 向けに作られたスキルは、Copilot でも使えますか？",
    a: "Agent Skills は共通の形式で、GitHub のドキュメントも、公開されているスキルの例として anthropics/skills リポジトリを挙げています。Copilot は .claude/skills に置いたプロジェクト用のスキルも読み込みます。ただし、特定のツールの機能を前提にしたスキルは、そのままでは動かないことがあります。",
  },
  {
    q: "VS Code ではどうやってスキルを呼び出しますか？",
    a: "VS Code のドキュメントでは、チャットの入力欄で / を入力すると、使えるスキルとプロンプトの一覧が出ると案内されています。頼んだ内容に合うスキルを、Copilot が自分で選んで使うこともあります。",
  },
];

export default async function Page() {
  const ranked = await getRankedSkills({ categories: CATEGORIES, limit: LIMIT });
  const listName = "開発向けの Agent Skills（品質スコア順）";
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
          GitHub Copilot は、Agent Skills（SKILL.md を入れたフォルダ）を読み込めます。このページでは、使える場所、スキルの置き場所、SKILL.md の決まり、VS Code と Copilot CLI での使い方を、GitHub と VS Code の公式ドキュメントをもとにまとめます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_RECHECKED.label}</p>
      </GuideHeader>

      <GuideSection title="使える場所">
        <Prose>
          <p>GitHub のドキュメントには、Agent Skills を使える場所として次のものが挙げられています。</p>
          <ul>
            <li>GitHub Copilot アプリ</li>
            <li>GitHub Copilot CLI</li>
            <li>GitHub.com 上の Copilot クラウドエージェントと Copilot コードレビュー</li>
            <li>VS Code、Visual Studio、JetBrains IDE のエージェントモード</li>
          </ul>
          <p>
            IDE での対応は、使っているバージョンによって変わります。くわしくは GitHub の機能対応表を見てください。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="置き場所">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-slate-200">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="p-3 border-b border-slate-200 whitespace-nowrap">種類</th>
                <th className="p-3 border-b border-slate-200">フォルダ</th>
              </tr>
            </thead>
            <tbody className="[&_td]:p-3 [&_td]:border-b [&_td]:border-slate-200 [&_td]:align-top [&_code]:text-[0.9em]">
              <tr>
                <td className="md:whitespace-nowrap">プロジェクト用（リポジトリの中）</td>
                <td>
                  <code>.github/skills</code>、<code>.claude/skills</code>、<code>.agents/skills</code> のどれか
                </td>
              </tr>
              <tr>
                <td className="md:whitespace-nowrap">個人用（ホームの中）</td>
                <td>
                  <code>~/.copilot/skills</code> か <code>~/.agents/skills</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Prose>
          <p className="mt-4">
            スキルごとにフォルダを作り、その中に SKILL.md を置きます（例: <code>.github/skills/webapp-testing/SKILL.md</code>）。
          </p>
          <p>
            GitHub のドキュメントは、使える置き場所は Copilot を動かす場所によって変わる、と注意しています。個人用のフォルダに置いたスキルが、クラウドで動くエージェントでも使えるとは限りません。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="SKILL.md の決まり">
        <Prose>
          <ul>
            <li>
              ファイル名は必ず <code>SKILL.md</code>。
            </li>
            <li>
              <code>name</code>（必須）… 英小文字で、空白の代わりにハイフンを使う。ふつうはフォルダ名と同じにする。
            </li>
            <li>
              <code>description</code>（必須）… 何をするスキルか、Copilot がどんなときに使うべきか。
            </li>
            <li>
              <code>license</code>（任意）… そのスキルのライセンス。
            </li>
          </ul>
          <p>
            スクリプトなどのファイルを同じフォルダに入れておくと、スキルが使われるときに Copilot がそれらを見つけて使えます。形式そのものは{" "}
            <Link href="/guide/agent-skills-toha">Agent Skills とは</Link>、書き方は{" "}
            <Link href="/guide/claude-skills-tsukurikata">Claude Skills の作り方</Link> にまとめました（形式は共通です）。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="使い方">
        <Prose>
          <ul>
            <li>
              <strong>自動</strong> … Copilot は、頼まれた内容とスキルの description をもとに、スキルを使うかどうかを自分で決めます。
            </li>
            <li>
              <strong>名前で指定する（Copilot CLI）</strong> … プロンプトの中に、スラッシュをつけてスキル名を書きます。GitHub のドキュメントの例は「Use the /frontend-design skill to …」です。
            </li>
            <li>
              <strong>VS Code</strong> … チャットの入力欄で <code>/</code> を入力すると、使えるスキルとプロンプトの一覧が出ます。スキルの作成や管理は、コマンドパレットの「Chat: Open Customizations」から開く画面でできます。
            </li>
          </ul>
          <p>Copilot CLI には、スキルを管理するコマンドがあります。</p>
          <ul>
            <li>
              <code>/skills list</code> … 使えるスキルの一覧
            </li>
            <li>
              <code>/skills</code> … スキルを選んで、有効・無効を切り替える
            </li>
            <li>
              <code>/skills reload</code> … 起動中に足したスキルを読み込み直す
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="gh skill で探す・入れる">
        <Prose>
          <p>
            GitHub CLI の <code>gh skill</code> で、GitHub のリポジトリからスキルを探して入れられます。確認した時点ではパブリックプレビューで、GitHub CLI 2.90.0 以降が必要です。
          </p>
        </Prose>
        <pre className="mt-4 bg-slate-900 text-slate-100 rounded-lg p-4 text-sm overflow-x-auto">
          <code>{`gh skill search TOPIC
gh skill preview OWNER/REPOSITORY SKILL
gh skill install OWNER/REPOSITORY SKILL`}</code>
        </pre>
        <Prose>
          <p className="mt-4">
            GitHub のドキュメントは、スキルは GitHub が検証したものではなく、悪意のある指示やスクリプトが入っていることがある、と注意しています。入れる前に <code>gh skill preview</code> で中身を確かめてください。
          </p>
          <p>
            このサイトのスキルを使うときは、各スキルのページから SKILL.md か ZIP をダウンロードして、上の表のフォルダに置きます（ダウンロードできるのは、ライセンスが MIT・Apache-2.0 などのスキルです）。
          </p>
        </Prose>
        <OfficialSources
          keys={["copilotConcept", "copilotAdd", "copilotCli", "vscode", "vscodeReference"]}
          checked={DOCS_RECHECKED}
        />
      </GuideSection>

      <GuideSection id="ranking" title={`開発向けの Agent Skills 品質スコア順の ${ranked.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          このサイトに収録しているスキルのうち、カテゴリが {categoryNames} のものを、品質スコア（公開情報から自動で計算した点数）の高い順に並べました。ライセンスが MIT・Apache-2.0 などで、日本語の説明があるものが対象です。同じリポジトリからは2件まで。Agent Skills 形式のスキルですが、Copilot で動かして確かめたものではありません。
        </p>
        <RankedSkillList skills={ranked.skills} />
        <p className="mt-4 text-sm flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/category/development" className="text-blue-700 underline">
            開発カテゴリのスキルをすべて見る
          </Link>
          <Link href="/topic" className="text-blue-700 underline">
            用途・ツール別に探す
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
