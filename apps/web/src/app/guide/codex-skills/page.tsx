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
  breadcrumbJsonLd,
  guideMetadata,
  itemListJsonLd,
} from "@/lib/guide";

export const revalidate = 86400;

const PATH = "/guide/codex-skills";
const TITLE = "Codex Skills 一覧・使い方｜置き場所・呼び出し方";
const H1 = "Codex Skills 一覧・使い方";
const DESCRIPTION =
  "OpenAI の Codex のスキル（Codex Skills）の使い方を、公式ドキュメントをもとに整理。置き場所、SKILL.md の決まり、呼び出し方、追加のしかたと、OpenAI（Codex）向けのスキルを品質スコア順に並べた一覧です。";
const CRUMBS = [
  { name: "まとめ", path: "/guide" },
  { name: H1, path: PATH },
];
const LIMIT = 15;

export const metadata = guideMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

const FAQ: FaqItem[] = [
  {
    q: "Codex のスキルはどこに置きますか？",
    a: "個人用は $HOME/.agents/skills、リポジトリ用は .agents/skills です。ほかに、管理者用の /etc/codex/skills と、OpenAI が Codex に同梱している標準のスキルがあります。",
  },
  {
    q: "Codex でスキルを呼び出すには？",
    a: "Codex の CLI と IDE 拡張では、/skills を実行するか、$ を入力してスキルを指定します。頼んだ仕事がスキルの説明に合うと、Codex が自分でスキルを選ぶこともあります。",
  },
  {
    q: "Claude 向けのスキルは、Codex でも使えますか？",
    a: "Codex のスキルは、複数のツールで使える共通形式（Agent Skills）をもとにしています。同じ形式のスキルなら、置き場所を変えて読み込めます。ただし、中身が特定のツールの機能を前提にしている場合は、そのままでは動かないことがあります。",
  },
];

export default async function Page() {
  const [stats, ranked] = await Promise.all([
    getStats(),
    // 「Codex 向け」と判定できるのは OpenAI 自身のリポジトリのものがほとんどなので、リポジトリごとの上限は掛けない
    getRankedSkills({ vendor: "openai", limit: LIMIT, perRepo: LIMIT }),
  ]);
  const openaiTotal = stats.byVendor.openai ?? 0;
  const listName = "OpenAI（Codex）向けのスキル（品質スコア順）";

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
          Codex は、決まった場所に置いたスキルのフォルダを読み込みます。このページでは、置き場所と呼び出し方を OpenAI の公式ドキュメントをもとにまとめ、あわせて OpenAI（Codex）向けのスキルを品質スコア順に並べます。
        </p>
        <p className="text-sm text-slate-500">公式ドキュメントの確認日: {DOCS_CHECKED_LABEL}</p>
      </GuideHeader>

      <GuideSection title="置き場所">
        <Prose>
          <ul>
            <li>
              <strong>個人用</strong> … <code>$HOME/.agents/skills</code>
            </li>
            <li>
              <strong>リポジトリ用</strong> … いまいるフォルダの <code>.agents/skills</code>。1つ上のフォルダと、リポジトリのいちばん上の <code>.agents/skills</code> も読まれます。
            </li>
            <li>
              <strong>管理者用</strong> … <code>/etc/codex/skills</code>
            </li>
            <li>
              <strong>標準のスキル</strong> … OpenAI が Codex に同梱しているもの。
            </li>
          </ul>
          <p>スキルのフォルダは、シンボリックリンク（別の場所への参照）でも読まれます。</p>
        </Prose>
      </GuideSection>

      <GuideSection title="SKILL.md の決まり">
        <Prose>
          <p>
            Codex では、SKILL.md に <code>name</code> と <code>description</code> の両方が必要です。Codex のスキルは、複数のツールで使える共通形式（Agent Skills）をもとにしています。形式そのものは{" "}
            <Link href="/guide/agent-skills-toha">Agent Skills とは</Link> にまとめました。
          </p>
        </Prose>
      </GuideSection>

      <GuideSection title="呼び出し方">
        <Prose>
          <ul>
            <li>
              Codex の CLI と IDE 拡張では、<code>/skills</code> を実行するか、<code>$</code> を入力してスキルを指定します。
            </li>
            <li>頼んだ仕事がスキルの説明に合うと、Codex が自分でそのスキルを選ぶこともあります。</li>
            <li>
              ChatGPT では、<code>@</code> を入力してスキルを選びます。
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="スキルを足す・止める">
        <Prose>
          <ul>
            <li>
              標準のもの以外のスキルを自分の Codex に足すには、<code>$skill-installer</code> を使います（例: <code>$skill-installer linear</code>）。
            </li>
            <li>
              スキルを自分で作るときは、<code>$skill-creator</code> が使えます。
            </li>
            <li>ほかの人に配る形にするなら、プラグインにまとめる方法が勧められています。</li>
            <li>
              使わないスキルは、<code>~/.codex/config.toml</code> の <code>[[skills.config]]</code> に <code>enabled = false</code> と書いて止められます。
            </li>
          </ul>
        </Prose>
      </GuideSection>

      <GuideSection title="このサイトのスキルを入れる">
        <Prose>
          <ol>
            <li>下の一覧や <Link href="/directory?vendor=openai">Codex 向けのスキル一覧</Link> から、スキルのページを開く。</li>
            <li>説明・ライセンス・原本のリポジトリを確認する。</li>
            <li>
              ページの「インストール」欄で Codex を選んでコマンドを実行するか、ZIP をダウンロードして <code>~/.agents/skills/</code> に展開する。
            </li>
          </ol>
          <p>
            ほかのツール向けに書かれたスキルも、同じ形式なら置き場所を変えて読み込めます。ただし、中身がそのツールだけの機能を前提にしている場合は、そのままでは動かないことがあります。ダウンロードできるのは、寛容なライセンスのスキルです。
          </p>
        </Prose>
        <OfficialSources keys={["codex", "spec"]} />
      </GuideSection>

      <GuideSection id="ranking" title={`OpenAI（Codex）向けスキル 品質スコア順の ${ranked.skills.length} 件`}>
        <RankedSkillList skills={ranked.skills} />
        <div className="mt-6">
          <SelectionCriteria
            conditions={[
              `想定ツールが「Codex 向け」として収録されているスキル${
                openaiTotal > 0 ? `（${openaiTotal.toLocaleString()} 件）` : ""
              }が対象。リポジトリの持ち主が OpenAI のもの、またはリポジトリ名から Codex 向けと分かるものです。`,
              "対象のほとんどが OpenAI の公式リポジトリのため、同じリポジトリからの件数は絞っていません。",
            ]}
            perRepo={null}
            candidates={ranked.candidates}
            shown={ranked.skills.length}
            dataDate={stats.lastUpdated}
          />
        </div>
        <p className="mt-4 text-sm">
          <Link href="/directory?vendor=openai" className="text-blue-700 underline">
            Codex 向けのスキルをすべて見る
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
