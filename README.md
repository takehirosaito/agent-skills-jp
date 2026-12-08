# Agent Skills by ALSEL

AI 時代のスキル大全。世界中の Agent Skills (SKILL.md) を収集し、日本語で検索・比較できる専門データベース。

- 本番サイト: https://agent-skills.jp
- 運営: 株式会社ALSEL
- 連絡先: info@alsel.co.jp

---

## 🔍 Claude Code / Codex / Gemini CLI に「find-skills」を入れる

agent-skills.jp の検索 API を使って、**日本語で Agent Skills を発見できる**スキルを提供しています。

### Claude Code

```bash
curl -L https://agent-skills.jp/api/skill/find-skills/zip -o /tmp/find-skills.zip \
  && unzip -o /tmp/find-skills.zip -d ~/.claude/skills/
```

### Codex

```bash
curl -L https://agent-skills.jp/api/skill/find-skills/zip -o /tmp/find-skills.zip \
  && unzip -o /tmp/find-skills.zip -d ~/.agents/skills/
```

### Gemini CLI

```bash
curl -L https://agent-skills.jp/api/skill/find-skills/zip -o /tmp/find-skills.zip \
  && unzip -o /tmp/find-skills.zip -d ~/.gemini/skills/
```

インストール後、Claude Code / Codex / Gemini で日本語で頼むだけ:

> 「楽天SEO のスキル探して」
>
> 「PDF を処理したい」
>
> 「データ分析を自動化できるスキルある?」

裏で `agent-skills.jp` の検索 API が叩かれ、最適なスキルが推薦されます。

詳細: https://agent-skills.jp/find-skills

---

## 構成

```
agent-skills-jp/
├── apps/web/                 Next.js 16 (App Router) + Tailwind v4
├── packages/
│   └── pipeline/             Python データパイプライン (01〜10)
├── infra/meilisearch/        Meilisearch docker-compose
├── data/                     パイプライン出力 (gitignore)
├── skills/                   ALSEL 同梱スキル
│   └── find-skills/          AI エージェント用「スキル発見」スキル
├── deploy/                   本番デプロイ手順書 (Railway + Vercel)
├── docs/                     プレス・コスト見積もり
├── Makefile                  主要オペレーション
├── requirements.txt          Python 依存
├── .env.example              環境変数サンプル
└── SPEC.md                   詳細仕様書
```

## クイックスタート

```bash
# 1. 環境変数を埋める
cp .env.example .env
$EDITOR .env

# 2. Python 依存をインストール
make setup

# 3. パイプライン実行
make collect         # SKILL.md を収集 (Phase A: clone)
make pipeline        # parse → dedup → score → categorize
make translate       # description を日本語訳 (Anthropic Batch)
# 本文翻訳 (オプション):
.venv/bin/python packages/pipeline/08_translate_body.py
# ALSEL 独自スキル + find-skills 登録:
.venv/bin/python packages/pipeline/09_alsel_originals.py
.venv/bin/python packages/pipeline/10_register_find_skills.py

# 4. Meilisearch 起動 & 投入
make meili-up
make index

# 5. フロントエンド起動
make web-install
make web-dev
# http://localhost:3000
```

## 翻訳と題の手入れ（本番の索引に対して）

どれも `.env` の本番用の設定を読み、既定では何も書き込みません。`--run` は Claude API（Haiku 5.5）の費用がかかります。`--apply` はバックアップ（`data/backups/`）を取ってから書き込みます。

```bash
# 日本語訳が壊れているページに印を付ける（noindex ＋ 注意書き）。直ったものは印が外れる
.venv/bin/python scripts/site_fix/mark_broken_translations.py [--apply]

# 印の付いた本文を、見出しごとに分けて訳し直す（途中で止めても続きから再開できる）
.venv/bin/python scripts/site_fix/retranslate_flagged.py --plan | --run | --apply

# 原本が「別ファイルへの参照 1 行」だけのスキルを、参照先の本物の SKILL.md で入れ直す
.venv/bin/python scripts/site_fix/reingest_pointer_skills.py --run | --apply [--hide-missing]

# 題が途中で切れるスキルに、30 字以内の一言説明（title_ja）を作って入れる
.venv/bin/python scripts/site_fix/make_short_titles.py --plan | --run | --apply
```

- 本文の翻訳は `packages/pipeline/translate_chunks.py`（数千字ずつに分けて訳し、見出しとコードの囲みの数が原文と合うことを確かめてからつなぐ）。`08_translate_body.py` も同じ部品を使う。
- 一言説明は `data/short_titles.jsonl` にたまり、`07_index.py` が索引を作り直すときにも読み込む。

## ALSEL 独自スキルを足す・直す

`skills/<slug>/SKILL.md` を置くだけで取り込み対象になる（slug の一覧を手で書く場所は無い）。

```bash
# 変わる点だけ見る（投入しない）
.venv/bin/python scripts/ingest_originals.py --dry-run
# 本番に投入（全件。指定した slug だけなら末尾に並べる）
.venv/bin/python scripts/ingest_originals.py
# テスト
.venv/bin/python -m unittest discover -s packages/pipeline/tests
```

frontmatter で指定できる項目（どれも省略可）:

| 項目 | 内容 |
|------|------|
| `category` | サイトの13カテゴリのどれか。既定は `ecommerce-marketing`。それ以外はエラー |
| `updated_at` | 最終更新日（`YYYY-MM-DD`）。無ければ `published_at`、どちらも無ければ実行日 |
| `published_at` | 公開日（`YYYY-MM-DD`） |
| `source_type` | `field`（既定。現場の実務から作ったもの）/ `video` / `editorial`。description の末尾のクレジット文が変わる。`field` は「19年・5,000社超の EC 支援で得たノウハウをもとに開発」、`video` と `editorial` はどちらも「株式会社ALSEL が作成したオリジナルスキルです。」 |
| `source_url` | 参考元の URL。スキルページに「参考元」として出る |

2026-06 までに投入したスキルの日付は `packages/pipeline/originals_dates.json` に固定してあり、入れ直しても動かない。
組み立ての中身は `packages/pipeline/originals.py`（`09_alsel_originals.py` と `scripts/ingest_originals.py` はその入口）。

収集から外したいリポジトリは `packages/pipeline/excluded_repos.txt` に書く。リポジトリごとではなく 1 つのスキルだけ外したいときは `packages/pipeline/excluded_skills.txt` に「owner/repo パス」で書く（本番に入っている分は `scripts/site_fix/remove_skills.py --apply` で消す）。

## 検索 API

外部から利用可能な JSON API:

| Endpoint | 用途 |
|----------|------|
| `GET /api/search?q=<keyword>&limit=5` | スキルを検索(JSON) |
| `GET /api/skill/<slug>/download?lang=ja` | SKILL.md をダウンロード |
| `GET /api/skill/<slug>/zip` | SKILL.md + README.md を ZIP で配布 |

## デプロイ

本番デプロイ手順は [deploy/README.md](./deploy/README.md) を参照。Railway (Meilisearch) + Vercel (Next.js) + Cloudflare DNS で約 60 分。

## ライセンス

- 本リポジトリのコード: MIT
- 同梱スキル (`skills/find-skills/`): MIT
- 各 Agent Skill の著作権は原作者に帰属。本サイトはオープンソース SKILL.md をインデックス化したものです。

詳細仕様: [SPEC.md](./SPEC.md)
