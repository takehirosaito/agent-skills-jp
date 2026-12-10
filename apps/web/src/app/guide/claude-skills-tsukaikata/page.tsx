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
import { getRankedSkills } from "@/lib/meilisearch";
import {
  DOCS_RECHECKED,
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

// 1日1回作り直す
export const revalidate = 86400;

const PATH = "/guide/claude-skills-tsukaikata";
const TITLE = "Claude Skills の使い方｜設定・入れ方・呼び出し方";
const H1 = "Claude Skills の使い方";
const DESCRIPTION =
  "Claude のスキル（Claude Skills）の使い方を、公式ドキュメントをもとに整理。アプリでの有効化、最初から入っているスキル、自分のスキルの入れ方、呼び出し方、Claude Code との関係をまとめました。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 10;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "Claude のスキルは、毎回呼び出す必要がありますか？",
    a: "ありません。Claude のヘルプでは、スキルは明示的に呼び出さなくてよく、頼んだ内容に合わせて Claude が必要なスキルを判断して使う、と説明されています。うまく使われないときは、「◯◯のスキルを使って」と名前を出して頼む方法が案内されています。",
  },
  {
    q: "最初から入っているスキルはありますか？",
    a: "あります。Claude のヘルプには、Anthropic が用意しているスキルとして、Excel・Word・PowerPoint・PDF の作成や編集が挙げられています。コードの実行とファイル作成の機能が有効なら、関係する依頼のときに自動で使われます。",
  },
  {
    q: "Claude アプリで有効にしたスキルは、Claude Code でも使えますか？",
    a: "Claude のヘルプと Claude Code のドキュメントによると、Claude の設定で有効にしたスキルは、同じ Claude アカウントでサインインした Claude Code（v2.1.273 以降）にも読み込まれます。読み込みは一方向で、API キーでサインインしているときや、Amazon Bedrock などのクラウド経由で動かしているときは同期されません。",
  },
  {
    q: "ほかの人が作ったスキルを入れても安全ですか？",
    a: "スキルは Claude に手順やコードを実行させるものです。Anthropic のドキュメントは、自分で作ったものか Anthropic から入手したものなど、信頼できる提供元のスキルだけを使うよう勧めています。入れる前に、SKILL.md と同梱のスクリプトの中身を読んで確かめてください。",
  },
];

export default async function Page() {
  const ranked = await getRankedSkills({ vendor: "claude", limit: LIMIT });
  const listName = "Claude 向けスキル（品質スコア順）";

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
          Claude のスキルは、設定で有効にしておけば、頼んだ内容に合わせて Claude が自分で使います。このページでは、Claude アプリでの設定、スキルの入れ方、呼び出し方、Claude Code との関係を、公式ドキュメントをもとにまとめます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_RECHECKED.label}</p>
      </GuideHeader>

      <GuideSection title="1. スキルを使えるようにする">
        <Prose>
          <p>Claude のヘルプに書かれている手順は、次のとおりです。</p>
          <ul>
            <li>
              <strong>個人のプラン（Free・Pro・Max・Ultra）</strong> … 「Settings」→「Capabilities」で、コードの実行とファイル作成（Code execution and file creation）を有効にします。そのうえで「Customize」→「Skills」を開き、使いたいスキルをオンにします。
            </li>
            <li>
              <strong>Team・Enterprise</strong> … 組織の設定（Organization settings）の「Plugins &amp; skills」→「Policy」で、コードの実行とスキルの両方が有効になっていることを確かめます。
            </li>
          </ul>
          <p>画面の名前や場所は変わることがあります。違っていたら、下の公式ページの最新の手順に従ってください。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="2. 最初から入っているスキルを使う">
        <Prose>
          <p>
            Anthropic が用意しているスキルとして、Excel・Word・PowerPoint・PDF の作成や編集があります。たとえば「第3四半期の結果をまとめた PowerPoint を作って」と頼むと、機能が有効なら PowerPoint のスキルが自動で使われる、とヘルプに例が載っています。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="3. 自分のスキルを入れる">
        <Prose>
          <ol>
            <li>スキルのフォルダ（SKILL.md が入ったフォルダ）を ZIP にします。ZIP のいちばん上にスキルのフォルダが来る形にします。</li>
            <li>
              Claude のサイドバーの「Plugins」から「Add」→「Upload plugin」を選び、ZIP をアップロードします。サイドバーに「Customize」が出ている画面では、「Customize」→「Skills」→「+」→「Create skill」→「Upload a skill」です（ヘルプには両方の書き方があります）。
            </li>
            <li>アップロードしたスキルは一覧に出ます。オフになっていたら、オンにします。</li>
          </ol>
          <p>
            自作のスキルをアップロードできるプランは、公式ページの間で書き方が違います（ヘルプは Free を含めて書き、開発者向けドキュメントは Pro 以上と書いています）。自分のプランで使えるかは、アプリの画面で確かめてください。
          </p>
          <p>
            このサイトの各スキルのページから、ZIP をダウンロードできます（ライセンスが MIT・Apache-2.0 などのスキル）。スキルの作り方は{" "}
            <Link href="/guide/claude-skills-tsukurikata">Claude Skills の作り方</Link> にまとめました。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="4. 呼び出し方">
        <Prose>
          <ul>
            <li>
              <strong>自動</strong> … 頼んだ内容がスキルの説明（description）に合うと、Claude が自分でそのスキルを使います。
            </li>
            <li>
              <strong>名前を出して頼む</strong> … 使われないときは、「ブランドガイドラインのスキルを使ってスライドを作って」のように、スキルの名前を入れて頼みます。
            </li>
            <li>
              <strong>Claude Code</strong> … 自動で使われるほか、<code>/スキル名</code> と入力して直接呼び出せます。くわしくは{" "}
              <Link href="/guide/claude-code-skills">Claude Code Skills 一覧・使い方</Link> へ。
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="5. Claude アプリと Claude Code の関係">
        <Prose>
          <p>
            Claude のヘルプと Claude Code のドキュメントによると、Claude の設定で有効にしたスキルは、同じ Claude アカウントでサインインした Claude Code にも読み込まれます。条件は次のとおりです。
          </p>
          <ul>
            <li>Claude Code v2.1.273 以降が必要。</li>
            <li>読み込みは一方向。Claude Code が Claude アカウントの内容を読むだけで、アカウント側を書き換えることはありません。</li>
            <li>API キーでサインインしているとき、Amazon Bedrock などのクラウド経由で動かしているときは、同期されません。</li>
          </ul>
          <p>
            同期は一方向なので、Claude Code のフォルダ（<code>~/.claude/skills/</code> など）に置いたスキルが、Claude アプリ側に入ることはありません。なお、開発者向けドキュメントの概要ページには「スキルは入口ごとに別々で、自動では共有されない」という趣旨の記述も残っています。うまく読み込まれないときは、使いたい入口ごとにスキルを入れてください。
          </p>
        </Prose>
        <OfficialSources
          keys={["claudeHelpUse", "claudeHelpCreate", "claudeCode", "claudePlatform"]}
          checked={DOCS_RECHECKED}
        />
      </GuideSection>

      <GuideSection id="ranking" title={`Claude 向けスキル 品質スコア順の ${ranked.skills.length} 件`}>
        <p className="text-slate-700 mb-4">
          このサイトに収録している Claude 向けスキルから、品質スコア（公開情報から自動で計算した点数）の高い順に並べました。ライセンスが MIT・Apache-2.0 などで、日本語の説明があるものが対象です。同じリポジトリからは2件まで。
        </p>
        <RankedSkillList skills={ranked.skills} />
        <p className="mt-4 text-sm flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/guide/claude-skills-osusume" className="text-blue-700 underline">
            Claude Skills おすすめ一覧（20件と選び方）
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
