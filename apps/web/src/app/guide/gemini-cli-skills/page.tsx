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
import { getRankedSkills, getStats } from "@/lib/meilisearch";
import {
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/guide/gemini-cli-skills";
const TITLE = "Gemini CLI の Agent Skills｜置き場所・使い方とスキル一覧";
const H1 = "Gemini CLI の Agent Skills";
const DESCRIPTION =
  "Gemini CLI で Agent Skills を使う方法を、公式ドキュメントをもとに整理。スキルの置き場所と優先順位、使われるときの流れ、管理のコマンド、入れ方をまとめ、Gemini 向けのスキルを品質スコア順に並べました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 15;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "Gemini CLI のスキルはどこに置きますか？",
    a: "個人用は ~/.gemini/skills/ か ~/.agents/skills/、プロジェクト用は .gemini/skills/ か .agents/skills/ です。同じ名前のスキルがあるときは、プロジェクト用が個人用より優先され、同じ階層の中では .agents/skills/ のほうが優先されます。",
  },
  {
    q: "スキルは自動で使われますか？",
    a: "Gemini CLI は、頼まれた仕事がスキルの説明に合うと判断すると、そのスキルを有効にしようとします。このとき、スキルの名前・目的・アクセスするフォルダを示した確認が画面に出て、承認すると SKILL.md の本文が読み込まれます。",
  },
  {
    q: "入れたスキルが一覧に出ないときは？",
    a: "/skills list で確かめます。公式の手引きでは、プロジェクトの .gemini/skills/ にあるスキルは、そのフォルダが「信頼済み」のときだけ読み込まれると説明されています。/trust を実行して、必要ならセッションを開き直します。起動中に足したスキルは /skills reload で読み込み直せます。",
  },
  {
    q: "Claude Code や Codex と同じスキルを使い回せますか？",
    a: "Agent Skills は共通の形式です。Gemini CLI のドキュメントは、.agents/skills/ を、ほかの AI ツールとも互換性のある置き場所として説明しています。ただし、特定のツールの機能を前提にしたスキルは、そのままでは動かないことがあります。",
  },
];

export default async function Page() {
  const [stats, ranked] = await Promise.all([
    getStats(),
    getRankedSkills({ vendor: "gemini", limit: LIMIT }),
  ]);
  const geminiTotal = stats.byVendor.gemini ?? 0;
  const listName = "Gemini 向けスキル（品質スコア順）";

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
          Gemini CLI は、決まった場所に置いた Agent Skills（SKILL.md を入れたフォルダ）を読み込みます。このページでは、置き場所、使われるときの流れ、管理のコマンドを公式ドキュメントをもとにまとめ、あわせて Gemini 向けのスキルを品質スコア順に並べます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_RECHECKED.label}</p>
      </GuideHeader>

      <GuideSection title="はじめに確認すること">
        <Prose>
          <p>
            確認した時点で、Gemini CLI の公式サイトには「無料枠と Google One の利用者向けには、2026年6月18日に Gemini CLI は Antigravity CLI に置き換わった」という案内が出ています。Gemini CLI を使えるかどうかは、自分の契約にあわせて公式サイトで確かめてください。このページの内容は、Gemini CLI のドキュメントに書かれているものです。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="置き場所と優先順位">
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
                <td className="md:whitespace-nowrap">個人用（ユーザー）</td>
                <td>
                  <code>~/.gemini/skills/</code> または <code>~/.agents/skills/</code>
                </td>
              </tr>
              <tr>
                <td className="md:whitespace-nowrap">プロジェクト用（ワークスペース）</td>
                <td>
                  <code>.gemini/skills/</code> または <code>.agents/skills/</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Prose>
          <p className="mt-4">
            ほかに、Gemini CLI に最初から入っているスキルと、拡張機能に入っているスキルがあります。同じ名前のスキルが複数あるときは、最初から入っているもの、拡張機能のもの、個人用、プロジェクト用の順に、あとのものが優先されます。同じ階層の中では、<code>.agents/skills/</code> が <code>.gemini/skills/</code> より優先されます。
          </p>
          <p>
            プロジェクト用のスキルは、リポジトリに入れておくとチームで共有できます。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="使われるときの流れ">
        <Prose>
          <ol>
            <li>セッションの最初に、有効なスキルすべての名前と説明だけが読み込まれます。</li>
            <li>頼まれた仕事がスキルの説明に合うと、Gemini がそのスキルを有効にしようとします。</li>
            <li>スキルの名前・目的・アクセスするフォルダを示した確認が、画面に出ます。</li>
            <li>承認すると、SKILL.md の本文とフォルダの構成が会話に加わり、そのフォルダのファイルを読めるようになります。</li>
          </ol>
          <p>本文は、スキルが有効になったときだけ読み込まれます。たくさん入れておいても、使わないスキルの本文は読まれません。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="管理のコマンド">
        <Prose>
          <p>対話の画面では、<code>/skills</code> で管理します。</p>
          <ul>
            <li>
              <code>/skills list</code> … 見つかったスキルの一覧
            </li>
            <li>
              <code>/skills disable 名前</code> ／ <code>/skills enable 名前</code> … スキルを無効・有効にする
            </li>
            <li>
              <code>/skills reload</code> … スキルの一覧を読み込み直す
            </li>
            <li>
              <code>/skills link パス</code> … 手元のフォルダにあるスキルをつなぐ
            </li>
          </ul>
          <p>ターミナルからは、<code>gemini skills</code> で管理します。</p>
        </Prose>
        <pre className="mt-4 bg-slate-900 text-slate-100 rounded-lg p-4 text-sm overflow-x-auto">
          <code>{`gemini skills list --all
gemini skills install https://github.com/user/repo.git
gemini skills uninstall my-skill --scope workspace`}</code>
        </pre>
        <Prose>
          <p className="mt-4">
            <code>--scope</code> は <code>user</code>（個人用。指定しないときはこちら）か <code>workspace</code>（プロジェクト用）です。上のリポジトリの URL は、公式ドキュメントに載っている書き方の例です。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="このサイトのスキルを入れる">
        <Prose>
          <ol>
            <li>
              下の一覧や <Link href="/search?vendor=gemini">Gemini 向けのスキル一覧</Link> から、スキルのページを開く。
            </li>
            <li>説明・ライセンス・原本のリポジトリを確認する。</li>
            <li>
              SKILL.md か ZIP をダウンロードして、<code>~/.gemini/skills/スキル名/</code> か <code>~/.agents/skills/スキル名/</code> に置く。
            </li>
            <li>
              <code>/skills list</code> で、読み込まれたことを確かめる。
            </li>
          </ol>
          <p>
            ダウンロードできるのは、ライセンスが MIT・Apache-2.0 などのスキルです。スキルは AI に手順やコードを実行させるものなので、入れる前に SKILL.md と同梱のスクリプトの中身を読んでおくことを勧めます。
          </p>
        </Prose>
        <OfficialSources keys={["gemini", "geminiTutorial", "spec"]} checked={DOCS_RECHECKED} />
      </GuideSection>

      <GuideSection id="ranking" title={`Gemini 向けスキル 品質スコア順の ${ranked.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          対応AIが「Google Gemini」として収録されているスキル
          {geminiTotal > 0 ? `（${geminiTotal.toLocaleString()} 件）` : ""}
          から、品質スコア（公開情報から自動で計算した点数）の高い順に並べました。ライセンスが MIT・Apache-2.0 などで、日本語の説明があるものが対象です。同じリポジトリからは2件まで。
        </p>
        <RankedSkillList skills={ranked.skills} />
        <p className="mt-4 text-sm flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/search?vendor=gemini" className="text-blue-700 underline">
            Gemini 向けのスキルをすべて見る
          </Link>
          <Link href="/guide/agent-skills-toha" className="text-blue-700 underline">
            Agent Skills とは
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
