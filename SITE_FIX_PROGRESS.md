# SITE_FIX_PROGRESS — agent-skills.jp サイト修正（2026-12）

作業ブランチ: `fix/site-2026-12`（main から分岐）
再開方法: 下の「現在地」で未完の段階を見て、その段階の「残り」から続ける。

## 守ること（再開時に必読）
- `.env` の中身・APIキー・本番Meilisearchのキーとホスト名を、画面・ログ・コミットに出さない。
- 公開リポジトリ。顧客名・店舗名・社内情報を書かない。
- 本番データを消す・書き換える前に `data/backups/`（gitignore済み）へバックアップ。
- 費用がかかるAPI（翻訳・埋め込み）は、件数と概算費用を出して止まる。
- main へのマージと本番反映は依頼者のOK後。例外は段階1の本番データ削除のみ。
- 各段階の終わりに lint・型チェック・build を通してコミット。

## 道具
- `scripts/site_fix/prod_meili.py` … 本番Meilisearchの薄いクライアント（`.env` を読む。キーは出さない）
- `scripts/site_fix/backup_index.py [ラベル]` … 索引全体＋設定を `data/backups/<日時>-<ラベル>/` に保存
- `scripts/site_fix/remove_repo.py <repo_url> [--apply]` … 指定リポジトリ由来を書き出して削除（既定は dry-run）
- ローカルの build は `apps/web/.env.local` が localhost を向いているため、本番の検索キー（公開用の検索専用キー）を環境変数で渡して実行する。

## 現在地
- [x] 段階0 状態確認・ブランチ作成
- [x] 段階1 ダウンローダー系スキルの削除
- [x] 段階2 取り込みスクリプトの改修
- [x] 段階3 新着を見せる
- [x] 段階4 スキルページの検索対策
- [x] 段階5 表記と数字の統一
- [x] 段階6 翻訳が壊れているページ
- [x] 段階7 まとめページ
- [x] 段階8 計測
- [x] 段階9 こまかい修正
- [x] 最終報告（2026-12-08。下の「まとめ」）
- [x] 段階10 判断を受けての直し（2026-12-08。翻訳の訳し直し・71 件の入れ直し・短い題・クレジット文）
- [x] 段階11 別リポジトリのダウンローダー 7 件の削除（2026-12-08。依頼者の OK を受けて）
- [x] 本番反映（2026-12-08。main へマージ・本番の確認・npm 公開）

---

## まとめ（最終報告・2026-12-08）

PR: https://github.com/takehirosaito/agent-skills-jp/pull/13 （下書き。**main へのマージと本番反映はまだ**）
プレビュー: https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app

### 段階ごと
| 段階 | やったこと | 確認 | やらなかったこと・理由 |
|---|---|---|---|
| 1 削除 | ダウンローダー系 127 件を本番の索引から削除。同じリポジトリを今後取り込まない設定を追加 | 127 件とも本番で 404。収録件数 10,290 → 10,163 | 別リポジトリの 7 件は消していない（判断待ち） |
| 2 取り込み | 独自スキルの取り込みを1本にまとめ、日付・カテゴリ・出どころを SKILL.md の先頭で指定できるようにした | 本番の独自スキル 133 件を入れ直して、前後で差分 0 | サイト限定の 3 件は公開リポジトリに足していない（もともと非公開） |
| 3 新着 | トップの新着、/new、/new/all、/feed.xml。sitemap の更新日を実際の日付に | プレビューで表示・RSS 50 件・sitemap を確認 | — |
| 4 検索対策 | 題に一言説明、説明文を 120 字以内、h1 を1つに、インストール欄、関連スキル。独自スキルの ZIP に references/ を同梱 | プレビューで ZIP に references/ が入ることを確認 | AI で短い題を作る案は未実行（費用の判断待ち） |
| 5 表記 | 件数は実数、「◯選」は実数、社名は「株式会社ALSEL」、余分な空白 | 対象ページに古い表記が残っていないことを機械的に確認 | 事実か確かめられない文面は変えていない（判断待ち） |
| 6 翻訳 | 壊れた翻訳 389 件に注意書きを出し、検索に載せない設定（noindex・sitemap から除外）。削除はしていない | プレビューで注意書き・noindex・sitemap を確認 | 翻訳のやり直しは未実行（費用の判断待ち） |
| 7 まとめ | /guide 配下と /ranking 配下の 26 ページ。順位は品質スコアで機械的に。選び方を各ページに明記 | プレビューで 26 ページ表示、存在しない URL は 404 | 「使ってみた」の類は書いていない |
| 8 計測 | ダウンロード・コマンドのコピー・GitHub へのクリック・find-skills のコピーの4種類 | ローカルで4種類が記録されることを確認 | GA4 の管理画面の設定はこちらではできない |
| 9 こまかい修正 | 本番以外のホストを noindex、本番の vercel.app を 301、npm 公開を毎週月曜と手動に、TODO の期限切れ2件を整理 | プレビューで noindex を確認。301 はローカルで確認 | npm 公開のワークフローは実行していない（公開と main への書き込みが起きるため） |
| 10 判断を受けての直し | 壊れた訳 318 件を Haiku 5.5 で訳し直し（284 件が直った）。原本が参照だけの 71 件を本物で入れ直し（65 件。6 件は非表示）。題が途中で切れる 6,769 件に短い題。クレジット文を「ALSEL が作成」に。プレビューでは計測タグを読み込まない | 本番データを点検し直して、印つきは 389 → 34 件。プレビューで表示を確認 | 直らなかった 34 件は注意書きと noindex のまま。別リポジトリのダウンローダー 7 件は触っていない |

### 削除件数とバックアップ（`data/backups/`。git には入らない）
- 削除: **127 件**（serpdownloaders/skills 由来）。ほかに削除したデータは無い。
- `20261208-204915-pre-stage1/` … 作業前の索引全体（15,528 件）と設定
- `20261208-205142-removed-serpdownloaders__skills/` … 削除した 127 件の全項目
- `20261208-205953-originals-pre-stage2/` … 入れ直す前の独自スキル 134 件
- `20261208-211855-find-skills-pre-stage5/` … find-skills の説明文を直す前
- `20261208-212515-translation-flags/` … 389 件に印を付ける前の値と設定
- `20261208-214854-find-skills-pre-stage9/` … find-skills の本文1行を直す前
- `20261208-224740-retranslate/` … 訳し直した 284 件の、書き換え前の日本語訳と印
- `20261208-224816-reingest-pointers/` … 入れ直した 65 件・非表示にした 6 件の、書き換え前の全項目
- `20261208-224942-short-titles/` … 短い題を入れる前の設定と値

### プレビューで見てほしいページ
- トップ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/ （新着、まとめの枠、件数、スマホ幅のヘッダー）
- 新着 https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/new ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/new/all ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/feed.xml
- スキルページ（公開スキル） https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/skill/pdf （題、インストール欄、関連スキル）
- スキルページ（独自） https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/skill/amazon-a-plus-content-brief （ZIP の中身、クレジット）
- 翻訳が途中まで https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/skill/ppt-as-code ／ 訳されていない https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/skill/persistent-user-settings-with-fallback ／ 原本と対応しない https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/skill/marketing-skills-5d562e
- まとめ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/agent-skills-toha ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/claude-skills-osusume ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/claude-code-skills ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/codex-skills
- 職種別 https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/shokushu/ec-unei ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/guide/shokushu/eigyo
- ランキング https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/ranking ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/ranking/ecommerce-marketing
- 表記 https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/alsel-ec-skills ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/why ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/about ・ https://agent-skills-jp-git-fi-fc582b-takehirosaito-alselcojps-projects.vercel.app/find-skills

### プレビューで確認した結果（2026-12-08）
- まとめ・ランキング 26 ページ 200、h1 は各1つ、構造化データあり。存在しない URL は 404。
- 全ページの応答に `X-Robots-Tag: noindex, nofollow`。canonical と sitemap の URL は `agent-skills.jp`。
- sitemap: 9,824 URL（スキル 9,774）。削除した 127 件・印を付けた 389 件は 0 件。
- 独自スキルの ZIP に references/ が入っている（amazon-a-plus-content-brief: 6 ファイル）。
- 印を付けたページ: noindex と注意書きが出る。「原本と対応しない」ページは日本語の本文を出さない。
- プレビューにも GA のタグが入っていた → 段階10 で、プレビューでは読み込まないようにした。

### 決まったこと（2026-12-08 の返答）
- クレジット文: 「動画」という書き分けはやめる。`video` と `editorial` はどちらも「【ALSEL独自スキル】株式会社ALSEL が作成したオリジナルスキルです。」（`field` はこれまでどおり）。
- 翻訳のやり直しと必要な直しは Claude Haiku 5.5 で実行 → 段階10。
- 事実か確かめられない文面（「日本最大」「唯一のサービス」など）は、いまのままでよい。

### 決まったこと（2026-12-08 の 2 回目の返答）
- main へのマージと本番反映: OK。
- 別リポジトリのダウンローダー 7 件: 消す → 段階11。

### 残っている小さいもの
/guide/claude-skills-osusume の題「おすすめ」（中身は機械的な順位）／職種別ページの語（`guide.ts`）／GA4 の管理画面でのカスタム ディメンション登録／GitHub の Secret `NPM_TOKEN`（未使用。消してよい）／スキルページが毎回サーバーで描画されている件（段階0）。

---

## 段階0 状態確認（2026-12-08）
- リポジトリの場所: `~/agent-skills.jp/agent-skills-jp`（1つ上の `~/agent-skills.jp` は git 管理外の作業フォルダ）。
- 開始時点: ローカル main は `0d7e0a6`、origin/main は `b85869d`（2026-08-01）で **ローカルが7コミット遅れ**。ローカルにだけあるコミットは無し。fast-forward で origin/main に合わせた。
  - 取り込んだ7コミットの中身: npm 公開を trusted publishing（OIDC）へ変更、`npm-token-reminder.yml` の削除、npm 11 固定、find-skills CLI v0.1.12。
- 未コミットの変更: 無し。未追跡ファイル5件はそのまま残した（コミットもしていない）。
  - `docs/agent_skills_license_status_actual.md` / `docs/current_distribution_actual.md` / `docs/option_a_result.md` / `docs/option_b_result.md` / `docs/skills_sh_research.md`（いずれも2026-05-16の調査メモ）
- stash 無し。
- 本番Meilisearch: v1.11.3、ドキュメント 15,528 件（うちサイト表示 10,290 件）。GitHub の索引（skills-index.json、2026-06-06 生成）と件数が一致しており、6月以降に本番データは変わっていなかった。
- lint / 型チェック / build の基準: 作業前の状態で3つとも通ることを確認。

### 気づいたこと（段階の外。報告に載せる）
- スキルページ（/skill/[slug]）は `revalidate = 86400` と書いてあるが、実際にはキャッシュされておらず毎回サーバーで描画されている（応答ヘッダが `private, no-store`、build の表でも ƒ Dynamic）。`generateStaticParams` が無い動的ルートのため。削除が即時に効く利点はあるが、表示速度とクロール効率の面では不利。直すかどうかは判断が要るので変更していない。

## 段階1 ダウンローダー系スキルの削除（2026-12-08 完了）
### やったこと
1. 索引全体のバックアップ: `data/backups/20261208-204915-pre-stage1/`（skills.jsonl 15,528件・settings.json・stats.json・MANIFEST.json）
2. 対象の書き出し: `data/backups/20261208-205142-removed-serpdownloaders__skills/`（removed.jsonl＝全項目つき127件、slugs.txt、summary.json）
3. 本番から削除: delete-batch で **127件**（Meilisearch task 41 succeeded）。
4. 再発防止: `packages/pipeline/excluded_repos.txt` を新設し `serpdownloaders/skills` を登録。`config.py` に `is_excluded_repo()` を足し、収集(01)・正規化(02)・投入(07)・索引公開(11) で除外するようにした。ローカルの過去データ（data/*.jsonl）に残っていても 07 で投入されない。
5. `skills-index.json` を 11_publish_index.py で作り直した（10,290 → 10,163件、対象リポジトリ 0件、ALSEL独自 134件のまま）。

### 確認した結果
| 項目 | 前 | 後 |
|---|---|---|
| 索引全体 | 15,528 | 15,401 |
| サイト表示件数 | 10,290 | 10,163 |
| 対象リポジトリの残り | 127 | 0 |
| その他 | 2,215 | 2,126 |
| 音声・動画・メディア | 181 | 152 |
| ソフトウェア開発 | 2,321 | 2,319 |
| LLM・AI開発 | 2,035 | 2,033 |
| 個人生産性 | 281 | 279 |
| DevOps・インフラ | 670 | 669 |
| EC・マーケティング | 415 | 414 |
| 教育・学習 | 60 | 59 |

- 削除した127件のURLを全部たたき、**127件とも 404**（代表5件: vimeo-video-downloader / loom-video-downloader / instagram-downloader / tiktok-video-downloader / bilibili-downloader）。スキルページはキャッシュされていないため即時に 404 になった。
- トップの「現在 ◯ 件を収録」: 10,290 → 10,163 に変わったことを本番で確認（5分キャッシュの更新後）。
- 検索API（/api/search）: 対象リポジトリのスキルが出ないことを確認。

### 別リポジトリ由来で slug か name に downloader を含むもの（消していない・7件）
| slug | リポジトリ | カテゴリ | ライセンス |
|---|---|---|---|
| youtube-downloader | nordeim/Prompt-Engineering | 音声・動画・メディア | 不明 |
| video-downloader | luizfosc/garimpoai | 音声・動画・メディア | 不明 |
| music-downloader | nymbo/skills | 音声・動画・メディア | 不明 |
| video-downloader-fe1543 | davila7/claude-code-templates | 音声・動画・メディア | MIT |
| video-transcript-downloader | steipete/agent-scripts | 音声・動画・メディア | MIT |
| bilibili-downloader-06feff | 958877748/skills | 音声・動画・メディア | 不明 |
| youtube-downloader-05574e | daymade/claude-code-skills | 音声・動画・メディア | MIT |

→ 消すかどうかは依頼者の判断待ち。

### 残り・注意
- GitHub の `skills-index.json`（find-skills が読む）は main にマージするまで古いまま（削除済み127件が載っている）。マージ後に更新される。

## 段階2 取り込みスクリプトの改修（2026-12-08 完了）
### やったこと
- 共通モジュール `packages/pipeline/originals.py` を新設。ドキュメントの組み立て・投入・差分表示はここだけに置いた。
  `packages/pipeline/09_alsel_originals.py`（既定の投入先: ローカル）と `scripts/ingest_originals.py`（既定: 本番）は、どちらもこのモジュールを呼ぶだけの入口にした。
- slug の手書きリスト（09 に133行、ingest に30行）を廃止。`skills/<slug>/SKILL.md` を自動で走査する。
  - find-skills は 10_register_find_skills.py が登録するので走査から外している。
  - git に置いていないサイト限定の3件（rakuten-seo / amazon-seo-jp / rakuten-bulk-control-csv）は `data/alsel_originals/` にだけあるため、skills/ に無い slug に限ってそこからも拾う。**この3件は公開リポジトリに足していない**（もともと非公開にしていたため。足すかどうかは判断待ち）。
- frontmatter で指定できる項目を追加: `category`（13カテゴリ以外はエラー）、`updated_at`、`published_at`、`source_type`（field / video / editorial）、`source_url`。
- last_updated の決め方: updated_at → published_at → `packages/pipeline/originals_dates.json` の固定日付 → 投入先に既にある値 → 実行日。
  - 既存133件の日付（2026-05-13 が103件、2026-06-05 が30件）を本番から読み取って `originals_dates.json` に固定した。
- 投入は丸ごと置き換え。サイト側の制御用項目（`noindex` / `translation_issue`）だけは既存の値を引き継ぐ。
- `--dry-run` で「投入したら変わる点」を表示できるようにした（何も書き込まない）。
- スキルページの「詳細情報」に、`source_url` があるときだけ「参考元」を出すようにした（外部リンクは nofollow）。
- 本番の索引設定: 表示項目（displayedAttributes）に `source_type` と `source_url` を追加した（再索引は発生しない変更）。
- テスト `packages/pipeline/tests/test_originals.py`（8件）。README に手順を追記。

### 確認した結果
- 入れ直し前後の比較: 本番の独自スキル134件（find-skills 含む）を投入前に保存 → 133件を入れ直し（task 43 succeeded）→ 投入後と突き合わせて **全項目が一致（差分0）**。
  - 投入前の保存先: `data/backups/20261208-205953-originals-pre-stage2/originals.json`
- skills/ と data/alsel_originals/ で重なる130件の SKILL.md は中身が同一であることを確認（読み取り元を skills/ に替えても変わらない）。
- テスト8件、lint、型チェック、build すべて通過。

### クレジット文の案（判断待ち。今はこの文面でコードに入っている。該当スキルはまだ0件なので、サイトには出ていない）
- field（今のまま）:
  「【ALSEL独自スキル】株式会社ALSEL が、19年・5,000社超の EC 支援で得たノウハウをもとに開発したオリジナルスキルです。」
- video（案）:
  「【ALSEL独自スキル】公開されている動画で紹介された手法をもとに、株式会社ALSEL が Agent Skill として再構成したスキルです。」
- editorial（案）:
  「【ALSEL独自スキル】株式会社ALSEL の Agent Skills 編集部が作成したスキルです。」
- 文面を変えるときは `packages/pipeline/originals.py` の `CREDIT_LINES` を直す。

### 残り・注意
- `skills/` の下に、名前に空白が入った空のフォルダが1つある（2026-06 の投入時にできたもの。git 管理外・中身なし）。走査では無視される。消していない。
- skills/ 配下の100件には `references/` があるが、取り込むのは SKILL.md だけ（これまでと同じ）。

## 段階3 新着を見せる（2026-12-08 完了・プレビュー確認待ち）
### やったこと
- トップに「新着スキル」を追加（ALSEL独自の更新日の新しい順・9件・更新日つき）。位置は「EC特集」の下、「カテゴリから探す」の上。
- `/new`（ALSEL独自の新着60件）と `/new/all`（全体の新着90件）。タブで切り替える。どちらも静的ページ（5分ごとに作り直し）にするため、切り替えは URL を分けた。
- `/feed.xml`（RSS 2.0。ALSEL独自の新着50件。1時間ごとに作り直し）。トップと /new の `<head>` に RSS の案内タグを入れた。
- ヘッダーとフッターに「新着」へのリンクを追加。
- sitemap を作り直した:
  - `revalidate = 3600` を明示（1時間ごとに作り直す）。
  - lastModified は分かっている日付だけ出す。これまでは、更新日が空のスキル（表示中10,163件のうち6,340件）と静的ページ・カテゴリページに「生成した瞬間の日時」を入れていた。
  - トップ・一覧・新着・カテゴリは、収録スキルの最新の更新日。文章だけのページ（About など）は lastModified を省いた。
  - 入っていなかった `/category` `/alsel-ec-skills` `/find-skills` `/new` `/new/all` を追加。
- 一覧系の問い合わせで本文（content_full など）を取らないようにした（カードに使う項目だけ取得）。sitemap 生成も slug と更新日だけ取る。
- 独自スキルのクレジット文を除く・1行にまとめる等の文字列ヘルパ `src/lib/text.ts`、日付表示 `src/lib/format.ts` を追加。

### 確認した結果（ローカルで本番データに対して build → 起動）
- `/` `/new` `/new/all` `/feed.xml` `/sitemap.xml` すべて 200。
- feed: 50件、XML として読める、pubDate あり、説明文にクレジット文は入らない。
- sitemap: 10,187 URL。lastmod があるのは 3,842（うちスキル 3,823 = 更新日を持つスキルの数と一致）。削除したダウンローダー系は 0 件。
- 決めたこと: 「全体」の新着は、GitHub から収集したスキルについては原本リポジトリの最終更新日（収集時点＝2026年5月の値）で並ぶ。そのことをページの説明文に書いた。更新日が空のスキルは出さない。

### 残り・注意
- 独自スキルの更新日は 2026-06-05（30件）と 2026-05-13（103件）の2種類しかないので、今の新着は同じ日付が並ぶ。今後 frontmatter に `updated_at` を書いて足したスキルが先頭に来る。
- 本番の sitemap は、この変更が本番に出るまで古い内容（削除済み127件を含む）のまま残る可能性がある（バックグラウンドで監視中。結果は最終報告に書く）。

---

## 段階4 スキルページの検索対策（2026-12-08 完了・プレビュー確認待ち）
### やったこと
- **title**: 英語のスキル名に、説明文（description_ja）の最初の一文から機械的に作った一言説明を足す（`スキル名｜一言説明 | Agent Skills by ALSEL`）。AI は使っていない。ルールは `apps/web/src/lib/text.ts` の `taglineFromDescription`。
  - 最初の一文を取る（かぎ括弧の中の「？」などでは切らない）→ 括弧書きを外す →「スキルです」は「スキル」に縮める。
  - 38字以内ならそのまま。長ければ30字以内の最後の読点で切って「…」。読点が無ければ29字で切って「…」。途中で切ったものには必ず「…」が付く。
  - スキル名がすでに日本語のもの・説明文が日本語でないもの・説明文の頭が英単語の列だけのものは、足さない（スキル名のまま）。
- **meta description / og:description / twitter:description**: 160字での単純な切り落としをやめ、句点の位置で120字以内に収める（`skillMetaDescription`）。独自スキルのクレジット文は説明文から外す。
- **H1 が2つ**: 本文（Markdown）の見出しを1段ずつ下げた（`MarkdownView.tsx`。# → h2、## → h3 …）。ページの h1 はスキル名の1つだけ。
- **インストール欄を全スキルページに**: `SkillInstall.tsx`。これまでの欄は索引に無い項目（install_command）を見ていたため、1件も表示されていなかった。
  - 本サイトから配布できるもの（寛容ライセンス・ALSEL独自）: Claude Code / Codex / Gemini CLI を切り替えるタブ、コピーできるコマンド（ZIP を取って個人用スキルフォルダに展開）、ZIP と SKILL.md のダウンロード。
  - 配布できないもの: ライセンスの注意書き、原本リポジトリから入手して置く手順、GitHub へのボタン。
  - 置き場所は公式ドキュメントで確認した（確認日 2026-12-08）: Claude Code `~/.claude/skills/`、Codex `~/.agents/skills/`、Gemini CLI `~/.gemini/skills/`。
- **関連スキル**: 「同じカテゴリの品質スコア上位」から、「スキル名の語が近いもの（同じカテゴリを優先）」へ（`getRelatedSkills`）。近いものが3件に満たないときだけ、「同じカテゴリ（◯◯）のスキル」を別枠で出す。選び方をページに書いた。
- **ついでに直したこと**
  - ALSEL独自スキルの ZIP に `references/` が入っていなかった（SKILL.md だけだった）→ 下位フォルダも入れる。Vercel の関数に `skills/` を同梱する設定を `next.config.ts` に足した。**プレビューで ZIP の中身を要確認。**
  - 原文が日本語のスキルで「日本語訳 / 英語原文」の切り替えと「英語原本 SKILL.md」のボタンが出ていた → 切り替えを出さず、ボタンは「SKILL.md をダウンロード」の1つに。
  - 使われなくなった `InstallCommand.tsx` を削除。

### 確認した結果（本番データ 10,163件に対して機械的に計算＋ローカルで表示確認）
- title: 一言説明が付くもの 9,863件（うち一文がそのまま入るもの 3,261件、途中で切って「…」が付くもの 6,602件）。スキル名のままのもの 300件。
- meta description: 120字を超えるもの 0件。句点などで終わるもの 9,028件、「…」で終わるもの 890件（最初の一文だけで120字を超える）。
- ローカルで10ページ（独自2・寛容4・その他4）を確認: h1 は各1つ、インストール欄あり、og:description は description と同じ。
- ZIP: 独自スキルは references/ 入り（例 amazon-a-plus-content-brief）。寛容ライセンスは SKILL.md + README.md。配布不可は 403 のまま。
- lint・型チェック・build 通過。

### 判断が要ること: AI で短い題を作る案（未実行・費用の見積もりだけ）
- 機械的な方法では、約65%（6,602件）が途中で切れた題になる。AI で「30字以内の一言説明」を作れば、切れない題にできる。
- 対象 10,163件。入力は1件あたり指示文＋スキル名＋説明文（平均165字）、出力は1件あたり30字前後。
- 概算（入力 約530万トークン・出力 約60万トークンと見積もった場合。価格は2026-11-03時点の表）:
  - Claude Haiku 5.5: 約 $0.8（Batch で約 $0.4）
  - Claude Sonnet 5.5: 約 $17（Batch で約 $8）
  - Claude Opus 5.5: 約 $33（Batch で約 $17）
  - いまのパイプラインが指定している Claude Haiku 4.5: 約 $8（Batch で約 $4）
- 新しいモデルは思考の分だけ出力トークンが増えるので、実額は上の2〜3倍まで見ておく。日本語のトークン数は1字=1.3トークンで多めに見た推定で、実測ではない。
- やる場合は、結果を索引の新しい項目（例 title_ja）に入れ、無ければいまの機械的な題に戻る形にする。

### 残り・注意
- スキルページは実際には毎回サーバーで描画されている（`revalidate = 86400` は効いていない）。今回は変えていない。関連スキルの検索が1回増えた分、1ページあたりの Meilisearch への問い合わせは 2回 → 3〜4回。

---

## 段階5 表記と数字の統一（2026-12-08 完了・プレビュー確認待ち）
### 決めたこと
- 収録件数は、取れるところでは**実数**を出す（「10,163 件」）。「約」「超」は付けない。表記は `apps/web/src/lib/site-copy.ts` の1か所にまとめた。
- 件数が取れなかったとき（検索サーバーに届かなかったとき）と、あとから書き換えられない文面（npm パッケージの説明、find-skills の SKILL.md）は「10,000 件超」「7,000 件超」に統一。2026-12-08 時点の実数は、収録 10,163 件・寛容ライセンス（本文をダウンロードできるもの）7,196 件。
- 「◯選」は実数。ALSEL独自・EC実務スキル（カテゴリが EC・マーケティングの独自スキル）は 133 件なので「ALSEL独自・EC実務スキル133選」。スキルが増えれば自動で変わる。件数が取れなかったときは「ALSEL独自・EC実務スキル集」。
- 社名は「株式会社ALSEL」。英語の法人名（ALSEL Inc.）は構造化データ（JSON-LD の legalName）にだけ残した。

### やったこと
- 「100選」→ 実数: フッター（layout.tsx）、/alsel-ec-skills の題・説明文、llms.txt。
- 件数の決め打ち「6,800」（取得失敗時の表示。6か所）と「約 ◯ 件」「◯ 件超」を、上の決めごとに合わせた: トップ、/why、/about、/directory、/find-skills、llms.txt、OG画像。
- カテゴリ数「12 カテゴリ」→ 定義から数えて「13 カテゴリ」（/category の説明文、llms.txt）。
- 社名: 「株式会社 ALSEL」（空白入り）→「株式会社ALSEL」（/privacy、/terms、/find-skills、find-skills の SKILL.md と README、deploy/README）。フッターの「© 2026 ALSEL Inc.」→「© 2026 株式会社ALSEL」。llms.txt の「株式会社ALSEL（ALSEL Inc.）」→「株式会社ALSEL」。find-skills CLI の README のライセンス表記も同じ。
- 余分な空白: 「を、 日本語で」の原因は、見出しの途中に入れた改行タグ（検索結果などでは空白になる）。改行タグをやめ、後半を「PCでは改行される枠」に入れた（トップ・/why・/find-skills・/alsel-ec-skills）。ほかに、文の途中の改行が空白になっていた箇所を詰めた（トップ・/why・/about・/find-skills・/alsel-ec-skills・/takedown・/terms）。
- find-skills CLI のヘルプ文「約 4,000 件インデックス」→「10,000 件超のインデックス」。
- **本番データ**: find-skills の説明文（「11,000件超」「8,600件超」）を、SKILL.md の今の文面（「10,000件超」「7,000件超」）に更新。バックアップ `data/backups/20261208-211855-find-skills-pre-stage5/`。変えたのは説明文と本文の項目だけ（更新日はそのまま）。
- `skills-index.json` を作り直した（10,163件。find-skills の説明文が新しい文面になった）。

### 確認した結果
- ローカルの build で、/ /why /about /alsel-ec-skills /find-skills /category /directory /llms.txt に「100選」「6,800」「株式会社 ALSEL」「約◯件」が残っていないことを機械的に確認。「133選」「13 カテゴリ」「© 2026 株式会社ALSEL」になっている。
- サイトの文面で、句読点のあとに余分な空白が残っている箇所は 0（スキルの説明文そのものに入っている空白は対象外）。
- lint・型チェック・build 通過。

### 変えなかったこと（判断待ち）
- 「19年・5,000社」「19年・5,000社以上」「19年・5,000社超」の3通りが混ざっている（フッター・トップ・/alsel-ec-skills は「5,000社」、llms.txt は「5,000社以上」、独自スキルのクレジット文と find-skills は「5,000社超」）。どれが正しいか分からないので触っていない。
- 事実かどうか確かめられない文面（もとからあるもの。今回は変えていない）:
  - 「日本最大の Agent Skills データベース」（find-skills の説明文）、「日本最大級」（llms.txt）、「唯一のサービス」（/why に2か所）
  - 「すべて日本語化」（/why）「全件日本語化」（find-skills の説明文）… 説明文が日本語になっていないスキルが 81 件ある（段階6で扱う）
  - 「日次でクロールし差分を反映しています」（/about）、「日次で更新」（find-skills CLI の README）… 本番データの最新の更新日は 2026-06-05 で、6月以降は増えていなかった
  - /why の比較表の他社の収録件数「数百件」、PageSpeed の点数（2026-05-17 計測と明記あり）
  - /find-skills の「裏で agent-skills.jp の検索 API が叩かれ」… SKILL.md には「npm パッケージに内蔵したインデックスを使う（外部への通信なし）」とあり、食い違っている
- /about の「株式会社ALSEL（オルセル）」は、会社情報の欄の読みがなとして残した。
- find-skills CLI の package.json の author（ALSEL Inc.）は、パッケージの機械向けの項目なのでそのまま。

---

## 段階6 翻訳が壊れているページ（2026-12-08 完了・プレビュー確認待ち）
### 点検の対象
- 表示している 10,163 件のうち、原文が日本語でなく、ALSEL独自でもなく、日本語訳の本文（content_full_ja）があるもの = 9,900 件。
- 点検は `packages/pipeline/translation_check.py`（単体テスト 9 本）。原文と訳文を機械的に比べるだけで、AI は使っていない。

### 基準と件数（重なりあり。合計 389 件）
| 基準 | 中身 | 件数 |
|---|---|---|
| 見出しが足りない（truncated_headings） | 原文の見出し5つ以上に対して訳の見出しが6割未満。または、原文8つ以上・訳が3つ以上少ない・85%未満で、訳の最後の行が文末の記号で終わっていない | 220 |
| コードの囲みが閉じていない（unclosed_code） | 原文は ``` が偶数、訳は奇数 | 112 |
| 原文と対応しない（source_mismatch） | 原文の本文が100字未満なのに、訳が300字以上ある | 71 |
| 極端に短い（short） | 原文1,500字以上で、訳がその45%未満 | 70 |
| 訳されていない（untranslated） | コード以外の文章が300字以上あるのに、かな・漢字が1割未満。原文が中国語の場合は、かなが1字も無い | 41 |
| 同じ文の繰り返し（repeated） | 20字以上の同じ行が6回以上、かつ原文の3倍以上 | 0 |
| AI の前置き・断り文で始まる（preamble） | 「以下が翻訳です」など | 0 |

- まとめると: 途中で終わっている 281 件 / 原文と対応しない 71 件 / 訳されていないだけ 37 件。
- 「原文と対応しない」71 件は、原本の SKILL.md が別ファイルへの参照（`../../x/SKILL.md` のような1行）だけになっているもの。日本語の説明文と本文は、翻訳のときに中身が無いまま作られた文章で、原本の内容と対応していない。翻訳をやり直しても直らない。
- 基準を決めるまでに外した誤検出: 訳文全体が ```markdown で囲まれているもの（囲みを外してから比べる）、表の見出し行やコード行の繰り返し。

### やったこと
- **本番データ**: 389 件に `noindex: true` と `translation_issue: [基準名…]` を足した（`scripts/site_fix/mark_broken_translations.py --apply`。既定は dry-run）。索引の設定に `noindex`（絞り込み用）と `translation_issue`（表示用）を追加。**削除はしていない。** バックアップ `data/backups/20261208-212515-translation-flags/`（設定の変更前・変更前の値・対象 slug 一覧）。もう一度 dry-run すると、足すもの 0 件・外すもの 0 件。
- サイト側:
  - 対象ページの `<meta name="robots">` を `noindex, follow` に。sitemap からも外した（スキルの URL は 10,163 → 9,774）。
  - ページに注意書きを出す。途中で終わっているもの「日本語訳は途中までしか入っていません。続きは英語原文で」／訳されていないもの「まだ日本語に訳せていません。原文のまま表示しています」／原文と対応しないもの「原本は別ファイルへの参照だけで、このページの日本語の説明は原本と対応していない可能性があります」。
  - 「訳されていない」「原文と対応しない」ものは、日本語訳の本文と日本語版のダウンロードを出さない（原文だけにする）。
- 取り込み側: `07_index.py` が索引を作り直すときにも同じ点検をして `noindex` / `translation_issue` を入れる。独自スキルの再取り込み（`originals.py`）でもこの2項目は消えない。

### 確認した結果
- ローカルの build で、対象4ページ（原文と対応しない1・訳されていない1・途中で終わる2）に noindex と注意書きが出ること、通常ページ（pdf）には出ないこと、sitemap に対象 389 件が1件も無いことを確認。
- lint・型チェック・build・Python のテスト 17 本、通過。

### 判断が要ること: 翻訳のやり直し（未実行・件数と費用の見積もりだけ）
- やり直せるのは 318 件（途中で終わる 281 ＋ 訳されていない 37）。原文の合計は約 1,060 万字。うち 6 万字を超えるものが 31 件（最長 29 万字）で、1回の呼び出しでは最後まで出ないので、見出しごとに分けて訳す作りに変える必要がある（これが今回途中で切れた原因）。
- このうち、サイトで本文を全部出せるライセンス（MIT / Apache-2.0 / BSD）のものは 182 件・約 590 万字。残り 136 件は本文を抜粋でしか出していないので、やり直す意味が小さい。
- 概算（入力=原文÷3.5字＋指示文、出力=入力の1.2倍と置いた推定。価格は 2026-11-03 時点の表）:

| モデル | 318 件すべて | 本文を出せる 182 件だけ |
|---|---|---|
| Claude Haiku 4.5（いまのパイプラインの指定） | 約 $23（Batch 約 $11） | 約 $13（Batch 約 $6） |
| Claude Haiku 5.5 | 約 $2.3（Batch 約 $1.1） | 約 $1.3（Batch 約 $0.6） |
| Claude Sonnet 5.5 | 約 $45（Batch 約 $23） | 約 $25（Batch 約 $13） |
| Claude Opus 5.5 | 約 $90（Batch 約 $45） | 約 $50（Batch 約 $25） |

- 実測ではない。分けて訳すと指示文の分が増え、新しいモデルは思考の分だけ出力が増えるので、上の2倍まで見ておく。
- 「原文と対応しない」71 件は翻訳では直らない。いまは noindex＋注意書き＋日本語本文なしで残している。説明文（description_ja）は作られた文章のまま一覧や検索に出るので、**非表示にするか、参照先の本物の SKILL.md を取り込み直すか**の判断が要る（69 件は同じ1つのリポジトリ）。

### 変えなかったこと
- 説明文（description_ja）が日本語になっていない 81 件は、今回の点検（本文の訳）の対象外。題はスキル名だけになる（段階4）。

---

## 段階7 まとめページ（2026-12-08 完了・プレビュー確認待ち）
### 作ったページ（26 URL）
- `/guide` … まとめの入口
- `/guide/agent-skills-toha` … Agent Skills とは（しくみ・SKILL.md の決まり・読み込まれ方・対応ツールと置き場所）＋ 全体の品質スコア上位 10 件
- `/guide/claude-skills-osusume` … Claude 向けスキルの品質スコア上位 20 件 ＋ ALSEL独自の新着 6 件 ＋ Claude Code／Claude アプリへの入れ方
- `/guide/claude-code-skills` … 置き場所・SKILL.md・呼び出し方・プラグイン ＋ Claude 向け×開発系4カテゴリの上位 15 件
- `/guide/codex-skills` … 置き場所・SKILL.md・呼び出し方・足し方と止め方 ＋ OpenAI 向けの上位 15 件
- `/guide/shokushu` と、その下に 6 ページ: `eigyo`（営業）`marketing`（マーケティング）`ec-unei`（EC運営）`keiri-somu`（経理・総務）`design`（デザイン）`kaihatsu`（開発）
- `/ranking` と `/ranking/[category]`（13 カテゴリ。各 20 件）

### 選び方（全ページ共通。ページの「選び方」欄にも同じことを書いてある）
- 対象は、表示中・noindex でない・寛容ライセンス（本文をサイトで読めるもの）・日本語の説明文があるもの。
- 並び順は 品質スコア → リポジトリのスター数 → 更新日。同じリポジトリからは 2 件まで。
- ALSEL独自スキルは品質スコアを計算していない（一律 100 を入れている）ので順位には入れず、別枠で「新しい順」に出す。
- 品質スコアの内訳（`packages/pipeline/04_score.py` のとおり）をページに書いた。スター数と更新日は収集時点の値で、収録データの最新の更新日（2026-06-05）も出している。
- 職種別は、職種ごとに決めた語（ページに全部表示）がスキル名か日本語の説明文に入っているものを集めて、同じ順で並べる。カテゴリでも絞る（EC運営だけは絞らない）。
  - 検索サーバーの日本語の分かち書きでは「営業」「経理」などを取りこぼす（検索では 0 件、文字の一致では 33 件）ので、候補を全部読んでサイト側で文字の一致を見ている。
  - 英数字の語は単語として入っているときだけ数える。「EC」だけの語は使わない（無関係なスキルに当たる）。
  - 語で機械的に選ぶので関係の薄いものが混ざる。その旨をページの冒頭に書いた。
- 「使ってみた」の類は書いていない。各ページに「中身を動かして確かめた評価ではありません」と明記。紹介文は description_ja を文の切れ目で 140 字以内に切っただけ。

### 冒頭解説
- 公式ドキュメントを 2026-12-08 に確認した内容だけを書き、確認日と出典リンクを各ページに出している（agentskills.io の仕様、Claude Code、Claude の開発者向け・ヘルプ、OpenAI「Build skills」、Gemini CLI）。
- 公式ページの間で食い違っていた点（自作スキルを使えるプラン、説明文の字数上限 200／1,024）は書かず、「公式の案内で確認」とした。
- Gemini CLI は、公式サイトに「無料枠と Google One の利用者向けには 2026-06-18 に Antigravity CLI に置き換わった」と出ているので、その旨を一言入れた。

### 内部リンク・構造化データ
- トップに「まとめ・ランキングから探す」の枠。ヘッダーに「まとめ」、フッターに「まとめ・ガイド」「カテゴリ別ランキング」。
- カテゴリページ → そのカテゴリのランキング・関係する職種別ページ・まとめ。スキルページ → カテゴリのランキング・カテゴリ一覧・Agent Skills とは・まとめ。
- 全ページに BreadcrumbList と ItemList（一覧のスキル、または下位ページ）。sitemap と llms.txt に追加。

### 確認した結果
- ローカルの build で 26 ページすべて 200、h1 は各1つ、BreadcrumbList＋ItemList あり、canonical 正しい。定義にない `/ranking/xxx` `/guide/shokushu/xxx` は 404。
- スマホ幅（375px）で横スクロールなし。
- lint・型チェック・build 通過。

### ついでに直したこと
- ヘッダーのメニューが、スマホ幅で1文字ずつ縦に折り返していた（「まとめ」を足す前から幅が足りていなかった）。スマホではロゴと文字を小さくし、About を省いた（フッターにある）。

### 判断が要ること・気づいたこと
- `/guide/claude-skills-osusume` は題が「おすすめ一覧」だが、中身は機械的な順位。冒頭にそう書いてあるが、題を「ランキング」に寄せるかは表現の判断。
- 職種別ページの「語」は私が決めた（`apps/web/src/lib/guide.ts` の `JOB_GUIDES`）。足す・外すはここを直すだけ。
- EC運営ページは、公開スキルに合うものが少ない（語に合うのは Shopify の開発向けが中心）ので、ALSEL独自スキルを先に出している。
- 営業・経理総務は候補が少なく（53 件・数十件）、下位は品質スコア 50 点（スター数が取れていないリポジトリ）のものが並ぶ。
- 収集スキルの説明文のうち 6 件に、原文に無さそうな「EC事業では…」という一文が入っている（EC と関係ないカテゴリのスキル）。翻訳時に足された文とみられる。今回は触っていない。
- まとめページは1日1回の作り直しを指定したが、全ページ共通の枠（5分）に引かれて、実際は5分ごとに作り直される。

---

## 段階8 計測（2026-12-08 完了・プレビュー確認待ち）
### やり方
- いまの GA4 の入れ方（`layout.tsx` の `@next/third-parties` の `<GoogleAnalytics>`。ID は環境変数 `NEXT_PUBLIC_GA_ID`）はそのまま。同じ dataLayer に `gtag('event', …)` の形で積む（`apps/web/src/lib/analytics.ts` の `trackEvent`）。
- GA の ID が入っていない環境（ローカルなど）では何も送らない。

### イベント名と付けている値
| イベント名 | いつ | 付けている値 |
|---|---|---|
| `skill_download` | スキルをダウンロードしたとき | `slug` / `variant`（`ja`=日本語版 SKILL.md、`en`=英語版（原本）SKILL.md、`zip`=ZIP）/ `location`（`install`=インストール欄、`body`=本文の上のボタン、`home`=トップ、`find_skills_page`=/find-skills） |
| `install_copy` | スキルページのインストール用コマンドをコピーしたとき | `slug` / `target`（`claude`・`codex`・`gemini`） |
| `github_click` | GitHub の原本・リポジトリ・ライセンスへのリンクを押したとき | `slug` / `location`（`install`・`detail_repo`・`detail_license`・`detail_button`・`body_license`・`body_raw`・`body_repo`・`footer`） |
| `find_skills_install_copy` | /find-skills のインストール用コマンドをコピーしたとき | `target`（`claude`・`codex`・`gemini`）/ `method`（`zip`・`skill_md`） |

- この段階で足したのは、`find_skills_install_copy` の配線、トップと /find-skills の find-skills ZIP ダウンロード（`skill_download`）、SKILL.md が1種類しか無いスキルの `variant` の出し分け（原文が日本語なら `ja`、そうでなければ `en`）。ほかは段階4で入れてある。
- `variant` の `ja` は「日本語の SKILL.md」という意味。ALSEL独自スキル（原文が日本語）のダウンロードも `ja` になる。

### 確認した結果
- ローカルで、/find-skills と スキルページのボタン・リンクを押して、上の4種類が期待どおりの値で dataLayer に積まれることを確認（GA には送っていない）。
- 本番サイトに GA4 のタグが入っていることは確認済み。
- lint・型チェック・build 通過。

### 残り（管理画面での作業。こちらではできない）
- GA4 の管理画面で、`variant` `location` `target` `method` `slug` を「カスタム ディメンション（イベント スコープ）」に登録しないと、レポートで内訳を見られない（イベントの回数は登録なしでも見える）。
- 目標にしたいイベント（例 `skill_download`）は、管理画面で「キーイベント」に指定する。
- プレビュー環境に GA の ID が入っているかは未確認。入っていると、プレビューでの操作も本番の集計に混ざる。

---

## 段階9 こまかい修正（2026-12-08 完了・プレビュー確認待ち）
### やったこと
- **本番以外のホストを検索に載せない**（`apps/web/next.config.ts`）
  - ホスト名が `agent-skills.jp` でない応答すべてに `X-Robots-Tag: noindex, nofollow` を付ける（プレビュー、`agent-skills-jp.vercel.app`、デプロイごとの URL、localhost）。
  - 本番デプロイ（`VERCEL_ENV=production`）のときだけ、`agent-skills.jp` 以外のホストへのアクセスを `https://agent-skills.jp` の同じパスへ 301。プレビューのデプロイは転送しないので、プレビュー確認はそのままできる。
- **npm 公開のワークフロー**（`.github/workflows/publish-find-skills.yml`）
  - `actions/checkout@v4` → `@v7`、`actions/setup-node@v4` → `@v7`、Node.js 20 → 26（2026-10 からの LTS。npm 11 が同梱なので「npm を 11 に上げる」手順は削除）。
  - 動くとき: main への push ごと → 毎週月曜 09:17（日本時間）と手動。
  - 定期実行は、前回の公開コミットから `packages/find-skills-cli/` と `skills-index.json` に変更が無ければ公開しない。手動は従来どおり必ず公開する。
  - 同時実行を防ぐ設定（concurrency）を追加。
- **docs/TODO.md の期限切れ2件**
  - 「Actions の更新（8月中）」… 期限切れのまま未対応だった → 今回対応して「済み」へ。
  - 「NPM_TOKEN 再発行」… 不要になっていた。npm 公開は 2026-08-01 に trusted publishing（OIDC）へ切り替え済みで、ワークフローはトークンを使っていない。GitHub の Secret `NPM_TOKEN`（2026-05-16 登録）は残っているが未使用（消してよい）。
- **公開タイミングの説明を実態に合わせた**
  - `docs/github-actions-templates/README.md`（NPM_TOKEN を前提にした古い手順 → 今の動きの説明に書き換え）
  - `packages/find-skills-cli/README.md`（「日次で更新…自動 publish」→「変更があった週の月曜に公開」）
  - `skills/find-skills/SKILL.md`（「データ更新: 日次」→「不定期。npm のページで公開日を確認できる」）。この1行は本番の find-skills ページにも出るので、本番データの本文も同じ文面に更新した（変わった項目は本文と文字数だけ。バックアップ `data/backups/20261208-214854-find-skills-pre-stage9/`）。

### 確認した結果（ローカル。Host ヘッダーを変えて確認）
| build の種類 | アクセスしたホスト | 結果 |
|---|---|---|
| 本番（`VERCEL_ENV=production`） | `agent-skills.jp` | 200。noindex ヘッダーなし |
| 本番 | `agent-skills-jp.vercel.app`、デプロイごとの URL | 301 → `https://agent-skills.jp` の同じパス（`/`、`/skill/…`、`/robots.txt`、`/sitemap.xml`、ZIP の API。パスと ? 以降はそのまま） |
| プレビュー（`VERCEL_ENV=preview`） | プレビューのホスト、localhost | 200。`X-Robots-Tag: noindex, nofollow` あり。転送なし |
| プレビュー | `agent-skills.jp` | 200。noindex ヘッダーなし |
- ワークフロー: YAML として読めること、「変更が無ければ公開しない」判定を手元で実行して「変更あり → 公開する」になること（前回の公開は 2026-08-01 の v0.1.12）を確認。
- lint・型チェック・build・Python テスト（17件）通過。

### 確認できていないこと
- ワークフローは GitHub 上で実行していない（実行すると npm に公開され、main にコミットが入るため）。main に入ったあと、Actions の画面から手動で1回動かして確認する必要がある。
- 301 と noindex は Vercel 上では未確認（プレビューで noindex を確認する。301 は本番反映後に `agent-skills-jp.vercel.app` を開いて確認）。

### 気づいたこと
- Actions の実行履歴: 2026-06-05・06-08・08-01 の push 実行は失敗、2026-08-01 の手動実行は成功（v0.1.12）。npm の最新は 0.1.12。
- いま npm にある 0.1.12 の内蔵データは 8月時点のもので、段階1で消した 127 件が入ったまま。main に入ったあとの最初の公開で入れ替わる。
- GitHub の定期実行は、リポジトリに 60 日動きが無いと自動で止まる（GitHub の仕様）。止まったら Actions の画面から有効にし直す。
- 本番の 301 は、本番デプロイの「デプロイごとの URL」にも効く（過去の本番デプロイを URL で直接見る、ができなくなる）。

---

## 段階10 判断を受けての直し（2026-12-08）
依頼者の返答（クレジット文は「うちが作った」に／Haiku 5.5 で／必要な直しをやる／確かめられない文面はそのまま）を受けて実行。

### 1. クレジット文
- `video` と `editorial` を同じ文面「【ALSEL独自スキル】株式会社ALSEL が作成したオリジナルスキルです。」にした（`packages/pipeline/originals.py` の `CREDIT_LINES`）。`field` は変更なし。該当スキルはまだ 0 件。

### 2. 壊れた日本語訳の訳し直し（318 件 → 284 件が直った）
- 途中で切れていた原因は、長い本文を 1 回で訳して出力の上限に当たっていたこと。`packages/pipeline/translate_chunks.py` を新設し、見出し・空行の位置で 6,000 字ずつに分けて訳す方式にした（2,131 かたまり・約 989 万字）。
  - frontmatter は訳さずそのまま。コードの囲みは AI に渡さず、印（`<<<CODE_BLOCK_1>>>`）に置き換えて頼み、訳のあとで**原文のコードをそのまま戻す**（コードを渡すと、落とされたり書き換えられたりした）。
  - かたまりごとに、見出しの数・印の並び・日本語になっているかを機械的に確かめ、合わなければ 3 回まで頼み直す。1 つでも通らないかたまりがある本文は書き込まない。
  - `08_translate_body.py`（今後の一括翻訳）も同じ部品を使うように変え、モデルを Haiku 5.5 にした（一括翻訳そのものは実行していない）。
- 訳したあと、段階6と同じ点検（`translation_check.py`）をかけ、通った 284 件だけ本番に書き込んで、noindex と注意書きを外した。
- 直らなかった 34 件（注意書きと noindex のまま）: 訳したが点検に通らない 13 件（原文がテンプレートだけ・frontmatter だけ、など）／一部のかたまりが訳せなかった 21 件（日本語にならない 14、見出しやコードの数が合わない 7）。
- 費用: 記録のある分で入力 約 226 万・出力 約 196 万トークン＝約 $1.2。ほかに、途中で止めた最初の実行の分（記録が残っていない。件数から見て $1 前後）。見積もり（約 $2.3、2 倍まで）の範囲内。**正確な額は Anthropic の管理画面で確認してほしい。**

### 3. 原本が「別ファイルへの参照 1 行」だけの 71 件
- 原因は、リポジトリ内のシンボリックリンク（`.gemini/skills/x/SKILL.md` → `../../../team/skills/x/SKILL.md`）を本文として取り込んでいたこと。説明文と本文は、中身が無いまま作られた文章だった。
- 65 件: 参照先の本物の SKILL.md を GitHub から取り、原文の説明文・本文を差し替えて、Haiku 5.5 で訳し直した（`scripts/site_fix/reingest_pointer_skills.py`）。`repo_path` と `raw_url` も本物のパスに直した。点検に通ったので noindex と注意書きを外した。
- 6 件（run-6c9762 / status / resume / loop / init / review）: 参照先がリポジトリから無くなっていた。作られた説明文を出し続けないよう、**非表示**にした（既存の非表示用の項目 `is_off_topic` を使用。削除はしていない。全項目のバックアップあり）。
- スター数・更新日・品質スコア・カテゴリは触っていない（このリポジトリはスター数が 0 のまま入っている。実際は 3 万超。スコアの取り直しは別の作業）。
- 収集の側（シンボリックリンクを本文として取り込む）は直していない。次に収集し直すと同じものがまた入り、点検で「原本と対応しない」の印が付く。

### 4. 題の一言説明（title_ja）
- 機械的に作る題が途中で切れる（「…」が付く）か、作れずスキル名だけになる 6,782 件に、Haiku 5.5 で一言説明を作った（`scripts/site_fix/make_short_titles.py`、ルールは `packages/pipeline/short_title.py`）。
  - 条件: 全角換算で 30 字以内（半角は 0.5 字）、かなを含む、「…」「。」で終わらない、「〜スキル」で終わらない、説明文に書いてあることだけを使う。合わないものは 1 回頼み直し、それでも合わなければ入れない。
  - 説明文に無い評価語（最強・完全・簡単 など）が入っていないかを機械的に確かめ、1 件を外した。
- 本番に入れたのは 6,769 件。入れなかったものは、これまでどおり機械的な題。
- サイトは、`title_ja` があればそれを題に使う（`skillPageTitle`）。**本番のページの題が変わるのは、このブランチが本番に出てから。**
- 費用: 約 $0.2（入力 約 120 万・出力 約 17 万トークン）。

### 5. そのほか
- プレビューのデプロイでは計測タグ（GA）を読み込まない（`layout.tsx`。`VERCEL_ENV=preview` のとき）。
- `skills-index.json` を作り直した（10,157 件）。

### 本番データの状態（作業後に数え直した）
| | 作業前 | 作業後 |
|---|---|---|
| サイトに出ているスキル | 10,163 | 10,157（6 件を非表示） |
| 検索に載せるもの（noindex でない） | 9,774 | 10,123 |
| 注意書きと noindex が付いているもの | 389 | 34 |
| 短い題（title_ja）があるもの | 0 | 6,769 |

- バックアップ: `data/backups/20261208-224740-retranslate/`、`data/backups/20261208-224816-reingest-pointers/`、`data/backups/20261208-224942-short-titles/`
- `mark_broken_translations.py` を dry-run で流し直して、新しく印が付くものは 0 件。
- lint・型チェック・build・Python テスト（45 本）通過。

### プレビューでの確認（コミット d48c093 のビルド）
- トップ: 200。収録 10,157 件。計測タグ（GA）は入っていない。`X-Robots-Tag: noindex, nofollow` あり。
- 題: `/skill/docx-33dc21` →「docx｜Word文書（.docx）の作成・編集・変換」、`/skill/find-skills` →「find-skills｜日本語の意図から Agent Skills を発見する」。途中で切れていない。
- 訳し直したページ `/skill/ppt-as-code`: 注意書きなし・noindex なし。
- 入れ直したページ `/skill/marketing-skills-5d562e`: 本物の内容。注意書きなし・noindex なし。
- 直らなかったページ `/skill/hebrew-writer`・`/skill/learning-skill`: 注意書きあり・noindex あり（これまでどおり）。
- 非表示にした 6 件: すべて 404。
- sitemap のスキル URL: 10,123 件（＝検索に載せる件数と一致）。
- `/new`・`/feed.xml`・`/ranking`・`/guide/claude-skills-osusume`・`/search?q=pdf`: 200。

---

## 段階11 別リポジトリのダウンローダー 7 件の削除（2026-12-08）
依頼者の OK を受けて、段階1 の表に残していた 7 件を本番の索引から削除した。

- バックアップ: `data/backups/20261208-225756-removed-skills/`（removed.jsonl＝全項目つき 7 件、slugs.txt、summary.json）。
- 削除: delete-batch で 7 件（Meilisearch task 76 succeeded）。索引全体 15,401 → 15,394、サイト表示 10,157 → 10,150、「音声・動画・メディア」152 → 145。
- 確認: 7 件の URL はすべて本番で 404。
- 再発防止: リポジトリごと外すと他のスキルまで消えるので、個別に外す仕組みを足した。`packages/pipeline/excluded_skills.txt`（「owner/repo パス」）に 7 件を登録し、正規化(02)・投入(07) で取り除く。本番からの削除は `scripts/site_fix/remove_skills.py`。
- `skills-index.json` を作り直した（10,150 件）。Python テスト 47 本通過。

---

## 本番反映（2026-12-08）
依頼者の OK を受けて実施。

- PR #13 を main にマージ（マージコミット 0177783）。Vercel の本番デプロイは成功。
- 本番（agent-skills.jp）で確認したこと:
  - トップ: 収録 10,150 件。
  - 題: `/skill/docx-33dc21` →「docx｜Word文書（.docx）の作成・編集・変換」。短い題が使われている。
  - 訳し直したページ（`/skill/ppt-as-code`）・入れ直したページ（`/skill/marketing-skills-5d562e`）: 注意書きなし・noindex なし。
  - 直らなかったページ（`/skill/hebrew-writer`）: 注意書きあり・noindex あり。
  - 削除・非表示にしたページ（vimeo-video-downloader / youtube-downloader / music-downloader / status / loop）: 404。
  - sitemap のスキル URL: 10,116 件。downloader を含むものは 0 件。
  - `/new`・`/new/all`・`/feed.xml`・`/ranking`・`/guide/claude-skills-osusume`・`/search?q=pdf`・`/api/search?q=pdf`: 200。
  - `agent-skills-jp.vercel.app` → `agent-skills.jp` へ 301（トップとスキルページで確認）。
- npm: Actions から `Publish alsel-find-skills to npm` を手動で 1 回実行し、成功。`alsel-find-skills@0.1.13` が公開された。公開された中身を取り出して確かめた: 内蔵データ 10,150 件、ダウンローダー系 0 件。
- 残っているもの: 上の「残っている小さいもの」と、段階10 に書いた 3 点（直らなかった 34 件／収集側のシンボリックリンクの扱い／入れ直した 65 件のスター数とスコア）。


---

## スキルの追加収集（2026-12-09）
依頼者の OK（スター 100 以上・一括処理・概算 $14、上振れ $20 まで・先に 50 件試す）を受けて実施。作業ブランチは `feat/recollect`。

### 集め方（無料）
- skills.sh の sitemap（20,000 URL）を読み、本番に無いものを GitHub から集めた。`scripts/recollect/collect_skills_sh.py`。
- 本番に無い候補: 11,414 件（1,565 リポジトリ）。シンボリックリンクの SKILL.md（269 件）は拾わない。
- 作業データは `data/recollect/20261209/`（gitignore 済み）。

### 分類・翻訳（有料）
- スター 100 以上の候補を対象に、分類（カテゴリ・社内向け・題材外）、説明文の和訳、本文の和訳（本文を出せるライセンスのものだけ）を行った。`scripts/recollect/ingest_candidates.py`。
- 先に 50 件を試し（費用 約 $0.06）、本番に入れて表示を確かめてから残りを流した。
- 本番分: 下書き 8,466 件 → 入れたもの 8,410 件。分類できない・説明文を日本語にできないもの 56 件は入れていない（`runs/main/dropped.jsonl`）。
- 一括処理の依頼 34,206 件はすべて成功。本文の訳は 7,307 件中 7,148 件。条件に合わなかったものは頼み直した（本文 653 件中 543 件が通過、分類 47 件、説明文 196 件）。
- 費用（概算）: 試し $0.06 ＋ 本番 $11.63（一括 $10.44・頼み直し $1.20）＋ 短い題 $0.19 ＝ 約 $11.9。見積もりの範囲内。

### 本番に入れた結果
- 索引全体: 15,394 → 15,444（試し 50 件）→ 23,854（+8,410 件）。
- サイトに出る件数: 10,150 → 17,937。うち検索エンジンに出すもの 17,711、注意書きと noindex 226。
- 今回入れた 8,460 件の内訳: 表示 7,787（うち noindex 192）、非表示 673（社内向け 455・題材外 23・重複 196。重なりあり）。
- 短い題（title_ja）: 題が途中で切れる 5,351 件のうち 5,305 件に付けた。表示中で題つきは 12,069 件。バックアップ `data/backups/20261209-083513-short-titles/`。
- 取り消し方: `ingest_candidates.py rollback --dir data/recollect/20261209 --run main`（入れた ID は `runs/main/applied_ids.txt`）。
- Meilisearch の DB サイズ: 約 1,035 MB（Railway のボリュームは 50,000 MB）。

### 本番での確認
- 今回入れたページを 60 件抜き取り: 表示 30 件は 200・noindex なし・日本語の説明と訳本文あり。注意書きの 15 件は 200・noindex あり。非表示の 15 件は 404。
- トップの収録件数: 17,937 件。`/api/search` で新しいスキルが引ける。
- `skills-index.json` を作り直した（17,937 件、約 14.3 MB。前は約 7.9 MB）。npm への反映は main へのマージ後（毎週月曜の定期実行か手動実行）。

### 残っているもの
- sitemap.xml が、デプロイ時の内容（スキル 10,116 件）のまま更新されていない。下の「sitemap の作り直し」で直したが、本番に効くのは main へのマージ後。
- 今回の対象外: スター 100 未満の候補 約 2,900 件。
- `.env` の GITHUB_TOKEN は期限切れ。収集は gh コマンドのログインで動かした。定期実行にするなら入れ直しが要る。

### sitemap の作り直し（2026-12-09）
- 症状: 本番の sitemap.xml が、デプロイから 9 時間たっても作り直されていなかった（`age` が 33,000 秒を超えても `x-vercel-cache: HIT`、`last-modified` はデプロイ時刻）。1 時間ごとに作り直す設定（`revalidate = 3600`）が効いていない。
- 切り分け: 調査用のブランチで `revalidate = 60` にしたプレビューを作り、実測した。208 秒たっても `HIT` のままで、一度も作り直されなかった。時間切れや取得失敗ではなく、`app/sitemap.ts`（専用ファイル）で作ると、Vercel 上では最初の 1 回の結果が配られ続ける。
- 直し: `app/sitemap.xml/route.ts`（普通のルート）に変え、`Cache-Control: s-maxage=3600, stale-while-revalidate=86400` で CDN に使い回しを伝える。中身を作る処理は `lib/sitemap.ts` に移した。
- 直しの確認: 使い回しを 60 秒にしたプレビューで、79 秒後と 93 秒後に `STALE` → 直後に `age` が 10 秒前後に戻ることを 2 回確かめた（作り直されている）。スキル 17,711 件、XML の形式は前と同じ。
- あわせて: スキルの一覧が取れないときは、スキル抜きの sitemap を配らず 503 を返す。一覧の取得を順番から同時に変えた（約 6 秒 → 約 1 秒）。
- 調査用のブランチ `tmp/sitemap-probe` は確認後に削除した。

### 本番反映（2026-12-09）
依頼者の OK を受けて実施。

- PR #15 を main にマージ（マージコミット 860ae69）。Vercel の本番デプロイは成功。
- 本番（agent-skills.jp）で確認したこと:
  - sitemap.xml: 200、XML として妥当、URL 17,761 件（うちスキル 17,711 件）、重複なし。
  - 今回入れたもののうち、検索に出す 7,595 件はすべて sitemap にある。noindex の 192 件と非表示の 673 件は 1 件も載っていない。
  - 新しいスキルページを 12 件抜き取り、すべて 200。
  - トップの収録件数は 17,937 件。`/new`・`/new/all`・`/feed.xml`・`/robots.txt`・`/ranking`・`/guide`・`/category/ecommerce-marketing`・`/search?q=etsy`・`/api/search?q=etsy`・`/why`・`/find-skills`・`/llms.txt` は 200。
- npm: 依頼者の指示で、Actions から公開を手動で 1 回実行し、成功。`alsel-find-skills@0.1.14` が公開された。公開された中身を取り出して確かめた: 内蔵データ 17,937 件。
- 文言（/why の「唯一のサービス」、/find-skills の「日本最大」）は、依頼者の判断で変えていない。

### 動画ダウンローダー 5 件の削除（2026-12-09）
- 追加収集で、段階1・段階11 で「載せない」と決めた種類（動画・音楽のダウンローダー）が 5 件入っていた。取り込みの時点で除外リストに無く、弾けていなかった。npm 公開後の中身の確認で見つけた。
- 対象: `youtube-downloader`（ComposioHQ/awesome-claude-skills）、`video-downloader`（nexu-io/open-design）、`video-download`（OpenMontageInc/OpenMontage）、`yt-dlp-downloader`（MapleShaw/yt-dlp-downloader-skill）、`yt-search-download`（joeseesun/yt-search-download）。
- バックアップ: `data/backups/20261209-100115-removed-skills/`（全項目つき 5 件）。
- 削除: 索引全体 23,854 → 23,849、サイト表示 17,937 → 17,932、「音声・動画・メディア」659 → 654。5 件の URL はすべて本番で 404。
- 再発防止: `packages/pipeline/excluded_skills.txt` に 5 件を足した。収集・取り込みのスクリプトはこのリストを見て除外する。
- `skills-index.json` を作り直した（17,932 件）。npm の `alsel-find-skills@0.1.14`（17,937 件）にはこの 5 件が入ったまま。次の公開で外れる。
- 判断していないもの: 動画を扱う途中で yt-dlp を使うスキル（`watch` など）、論文のダウンロード（`nature-downloader`・`cnki-download`）は、種類が違うので残している。

## 動画ダウンローダー除外の本番反映と npm 0.1.15（2026-12-09）

- PR #17 を main にマージした（78bcfd1）。
- npm `alsel-find-skills@0.1.15` を公開した。中身は 17,932 件で、外した動画ダウンローダー 5 件は入っていない（公開された tarball を取り出して確認）。
- 本番の sitemap は、公開から約 1 時間後に自動で作り直された（スキル 17,711 → 17,706 件）。その後はキャッシュから返っている。


## 中国語・韓国語が残っていたページの洗い直し（2026-12-09）

依頼者から「storage-analyzer に中国語が混じっている。もう一度点検して」と指摘があり、本番の全件を調べ直した。費用（翻訳）と本番の書き換え、直らないページの非表示は、依頼者の OK を得てから実施。

### 見つかったもの（作業前。サイトに出ている 17,942 件）
- 本文がほぼ中国語のまま: 99 件（うち 44 件は点検をすり抜けて、検索に出る状態だった）
- 本文の一部に中国語が混じる: 65 件（すべて点検をすり抜け）
- 説明文が日本語になっていない: 81 件
- 訳がまだ無く、原文をそのまま出している（本文を載せてよいライセンス）: 83 件（ほぼ英語）
- すり抜けた理由: 以前の点検は「原文が中国語で、かなが 1 字も無い」ものだけを中国語と判定していた。数行だけ日本語になっているもの、原文の言語が英語と記録されているものは通っていた。
- 訳し直しで直らなかった理由: 原文が中国語・韓国語だと、訳さずに同じ言語で書き直して返してくることがあった。かたまりごとの点検が「漢字が 20 字以上あれば日本語」としていたので、中国語のまま通っていた。

### 決めたこと・変えたこと
- 点検（`packages/pipeline/translation_check.py`）
  - かなの無い行に、日本語で使わない字（簡体字・繁体字）が 2 字以上あれば中国語の行と数える。漢字だけの日本語の見出し・表は数えない。かなのある行は、中国語の語を引用しているだけとみなす。
  - 中国語の行が合わせて 200 字以上（または 60 字以上で漢字全体の 15% 以上）→ 印を付ける。漢字の 6 割以上なら `untranslated`、それ未満なら新しい理由 `foreign_left`。
  - 韓国語のままの行が合わせて 200 字以上 → `foreign_left`。
  - 本文を載せてよいライセンスで訳がまだ無いもの → `untranslated`（訳し直しの対象に入る）。
- 訳し直し（`packages/pipeline/translate_chunks.py`）
  - 指示の最後（原文の後ろ）に「日本語に訳して返す。原文の言語のまま書き直さない」と念押しを足した。これで訳せるようになった。
  - 原文が中国語のかたまりには、その旨と例を足す。
  - 返ってきた訳にかなが無い・中国語や韓国語の文が残るときは、短いかたまりでも使わずにやり直す。
- 印を外すのは、訳があって点検に通ったものだけにした（訳が無いものの印を誤って外さない）。
- 説明文の訳し直し用に `scripts/site_fix/retranslate_descriptions.py` を足した。
- 画面（`BodyToggle.tsx`・`TranslationNotice.tsx`）
  - ライセンスの都合で訳を載せられないスキルで、原文が中国語・韓国語のときは、本文の抜粋（冒頭 600 字）を出さず、その旨を書く。対象は 69 件。
  - 訳と原文の切り替えボタンは、原文が英語でなければ「原文」と書く（これまでは中国語でも「英語原文」）。
  - `foreign_left` の注意書きを足した。

### 本番でやったこと（すべてバックアップを取ってから）
- 印付け: 93 件（中国語）＋ 85 件（訳なし 83・韓国語 2）。バックアップ `data/backups/20261209-152608-translation-flags/`、`20261209-161759-translation-flags/`。
- 本文の訳し直し: 170 ＋ 99 ＋ 13 ＋ 81 ＝ 363 件を書き込み、印を外した。バックアップ `data/backups/20261209-154836-retranslate/`、`-160116-`、`-160323-`、`-162139-`。
- 説明文の訳し直し: 81 件。バックアップ `data/backups/20261209-152903-descriptions/`、`-153152-`。
- 非表示（`is_chinese_leak: true`）: 訳し直しても中国語・韓国語が残った 8 件。
  `llm-wiki-37301a`、`rea-video`、`taleb-perspective`、`diagram-generator`、`solidworks-automation`、`corporate-registration-consulting`（韓国語）、`go-viral-or-die`（韓国語）、`lh-notice-search`（韓国語）。
  バックアップ `data/backups/20261209-160340-hide-foreign/`、`20261209-162224-hide-foreign/`。項目の名前は chinese_leak だが、韓国語の 3 件も同じ印で隠している。
- 費用: Claude Haiku 5.5 で、記録に残った分が入力 約 415 万・出力 約 364 万トークン、約 2.2 ドル。途中で止めた 1 回分（約 0.3 ドル）と試し打ちを足して、合計 約 2.6 ドル（単価はスクリプトに記録してある 2026-11 時点のもの）。

### 作業後の本番の状態（全件を調べ直した結果）
- サイトに出ているスキル: 17,942 → 17,934 件。`skills-index.json` も 17,934 件で作り直した。
- 説明文が日本語になっていないもの: 0 件。
- 点検に通らないのに印が無いもの: 0 件。訳が無いのに印が無いもの: 0 件。
- 印あり（検索に出さない）: 35 件。うち 25 件は `untranslated` で、原文（英語）をそのまま出している。中国語・韓国語が画面に出るものは無い。
- `storage-analyzer`: 本文が日本語になり、検索に出る状態に戻った。

### 残っているもの
- 日本語訳の中に、中国語・韓国語の行が少しだけ残るページ: 下の「少しだけ残っていた行の訳し直し」で片付けた。残りは 35 件。
- コードブロックの中の中国語のコメントは、コードを書き換えない決まりなので、そのまま残る。
- ライセンスの都合で訳を載せられない中国語・韓国語のスキル 69 件は、画面の変更が本番に入るまで、原文の抜粋が出ている。
- 「description の原文を見る」を開くと、原文の説明（中国語など）が出る。これは原文として残している。
- 英語のまま直らなかった 25 件ほどは、検索に出さず、原文を出している（訳が途中で壊れる・コードの印が崩れる、など）。
- npm の `alsel-find-skills@0.1.16` には、非表示にした 8 件が入ったまま。次の公開で外れる。

### 少しだけ残っていた行の訳し直し（2026-12-09・依頼者の指示「訳そう」）
- `scripts/site_fix/fix_foreign_lines.py` を足した。いまの日本語訳をかたまりに分け、中国語・韓国語の行があるかたまりだけを訳し直す。日本語の部分は変えないよう指示する。構造が変わったもの・残りが減らなかったものは使わない。全体が点検に通り、残りが減ったものだけ書き込む。
- 対象: 日本語訳を表示しているスキルのうち、中国語のままの行が 20 字以上、または韓国語のままの行が 40 字以上あるもの 96 件（中国語 5,951 字・韓国語 725 字）。
- 2 回かけて、73 件（63 ＋ 10）を書き込んだ。バックアップ `data/backups/20261209-164337-foreign-lines/`、`20261209-164926-foreign-lines/`。
- 作業後（全件を調べ直した結果）: 日本語訳を表示している 16,860 件のうち、中国語・韓国語の行が 0 のもの 16,723 件、1〜19 字 102 件、20〜59 字 29 件、60 字以上 6 件。
- 残った 35 件は、ほぼ次のどれか。訳すと意味が変わるので、これ以上は追っていない。
  - そのスキルが反応する合言葉・コマンド（例 `启动`、`5 分钟涨跌`）
  - 中国語・韓国語で話しかけられたときの例文、検索語（例 「근처 화장실 찾아줘」）
  - 中国語の文章を直すスキルの「直す前 → 直した後」の例
  - 画面に出るエラー文の引用
- 費用: 入力 約 106 万・出力 約 80 万トークン、約 0.5 ドル。この日の合計は 約 3.1 ドル。

## 検索・AI検索の対策と、探しやすさの作り直し（2026-12-10・プレビュー確認待ち）

依頼: 月間1万PVを目指して検索（SEO）・AI検索（AIO）の対策をし、見た目も変えて探しやすくする。
ブランチ `feat/seo-aio-findability`、PR #20（下書き）。main には入れていない。

### ねらい（どの検索語に、どのページで応えるか）
- 「agent skills」「claude skills」「claude code skills 一覧」「codex skills」 → トップ、各ガイド（題を検索語の書き方に合わせた）
- 「claude skills 使い方」「claude skills 作り方」「claude skills mcp 違い」「github copilot agent skills」など → 新しい解説ページ
- 「◯◯ + スキル」（議事録、Excel、PDF、SEO、React など） → 用途・ツール別のページ（72）
- 順位や流入は、ページを直しただけでは約束できない。反映には数週間かかる。

### 決めたこと
- **トップの題**: 「Agent Skills 一覧・検索｜Claude Skills を日本語で探す - Agent Skills by ALSEL」。検索される語を前に出した。
- **トップの並び**: 検索 → やりたいことから探す → カテゴリ → 使っているAIツールから探す → 品質スコア順 → ガイド → ALSEL EC AI の案内 → EC特集 → ALSEL独自の新着 → よくある質問。
  ALSEL EC AI の大きい案内は、検索のすぐ下から中ほどへ動かした（探しに来た人が先に探せるように）。上には細い帯を残した。戻すのは `app/page.tsx` の並べ替えだけで済む。
- **用途・ツール別のページ（/topic、/topic/<slug>）**: 72 の語のまとまり（`lib/topics.ts`）。語のどれかが、スキル名か日本語の説明文に入っているスキルを載せる。
  英数字の語は単語の区切りで見る（「Go」が「Google」に当たらないように）。並びは、スキル名に語があるもの → 説明文だけにあるもの、それぞれ品質スコア順。同じリポジトリからは3件まで。
  選び方は各ページの「選び方」に書いた。件数は実数。結果は1日おぼえておく（全件を読むため）。0件しか取れなかったときは、おぼえない。
- **ページ送り**: カテゴリは `/category/<name>/page/<n>`（60件ずつ。範囲の外は 404）。全スキル一覧は `/directory?page=<n>`。
- **検索ページ（/search）**: カテゴリ・対応AI・ライセンス・ALSEL独自で絞り込み、品質スコア順・スター順・新着順に並べ替え。語と並べ替えを同時に使うときは、上位 1,000 件の中で並べ替える（画面にその旨を出す）。
  条件つきの検索結果は noindex（検索エンジンに載せない）。リンクはたどらせる。
- **カード**: 英語のスキル名（小さく）＋ 日本語の見出し ＋ 説明。見出しが途中で切れるときは出さず、説明を出す。
- **よくある質問**: トップと各ガイドに置き、同じ文を構造化データ（FAQPage）にも入れた。
- **sitemap.xml と llms.txt**: 用途・ツール別のページと新しい解説ページを足した。llms.txt の「日本最大級」は、確かめていないので外した。

### 解説ページ（公式ドキュメントの原文を 2026-12-10 に取り直して照合）
- 新しく作った: Claude Skills の使い方／作り方、Agent Skills と MCP の違い、GitHub Copilot の Agent Skills、Gemini CLI の Agent Skills。
- 題を変えた: Agent Skills（Claude Skills）とは、Claude Skills おすすめ一覧、Claude Code Skills 一覧・使い方、Codex Skills 一覧・使い方。
- 照合のしかた: 各ページの文のもとになる原文（75 か所）を、取り直した公式ページの中に文字どおりあるかで確かめた。出典と確認日は各ページに出している（`lib/guide.ts` の `OFFICIAL_DOCS`、`DOCS_RECHECKED`）。
- **直した記述**: 「アプリに入れたスキルは Claude Code には自動で共有されない」と書いていた所。Claude のヘルプと Claude Code のドキュメントでは、Claude の設定で有効にしたスキルは、同じアカウントでサインインした Claude Code（v2.1.273 以降）にも読み込まれる（一方向。API キーでのサインインなどでは同期されない）。開発者向けドキュメントの概要ページには「入口ごとに別々」という記述も残っているので、その旨も書いた。
- **書かなかったこと**: 自作スキルをアップロードできるプラン（公式ページの間で書き方が違う）。Cursor の手順（公式の原文を確かめられていない）。
- description の書き方は、公式の資料の間で勧め方が違う（三人称／指示の形）ので、両方を書いた。
- GitHub Copilot のページの一覧は、開発系カテゴリの品質スコア順。「Copilot で動かして確かめたものではない」と書いた。

### 確認
- lint・型チェック・build は通った。手元の build は検索サーバーに届かないので、データの出方は Vercel のプレビューで見る。

### 本番反映（2026-12-10）
依頼者の OK を受けて実施。

- PR #20 を main にマージ（マージコミット f588d03）。Vercel の本番デプロイは成功。
- 本番（agent-skills.jp）で確認したこと:
  - トップ: 収録 17,934 件。題は「Agent Skills 一覧・検索｜Claude Skills を日本語で探す - Agent Skills by ALSEL」。よくある質問の構造化データ 5 件。
  - `/topic`・`/topic/pdf`（スキル 62 件）・`/topic/minutes`（60 件）: 200。
  - `/search?q=excel`（30 件・noindex,follow・canonical は `/search`）、並べ替え＋2ページ目、`/search?vendor=gemini`: 200。
  - `/category/development`・`/category/development/page/2`（60 件・自分自身が canonical）: 200。`/category/development/page/999`: 404。
  - `/directory?page=3`: 200（60 件）。`/skill/pdf`: 200。
  - 解説ページ 9 本と `/guide`・`/ranking/development`・`/new`・`/alsel-ec-skills`・`/find-skills`・`/feed.xml`・`/api/search?q=pdf`: 200。
  - `sitemap.xml`: 18,027 URL。うち用途・ツール別が 73（一覧 1 ＋ 72）。`llms.txt`: 解説と用途別の一覧が入っている。
  - 無いページ: 404、題は「ページが見つかりません」、noindex。
  - `agent-skills-jp.vercel.app/topic` → `agent-skills.jp/topic` へ 301。
- 検索エンジンへの更新通知（IndexNow）: 依頼者の OK を受けて 83 URL（トップ・用途別 73・解説 9）を送ろうとしたが、サイトに確認用のファイルが無く、受け付けられなかった。`apps/web/public/` に確認用のファイル（公開してよい鍵。秘密ではない）を足した。これが本番に入ってから送り直す。Google は IndexNow を使わない（Bing などが対象）。
- 送り直し（2026-12-10）: 確認用のファイルが本番に入ったあと（PR #21）、同じ 83 URL を送り、受け付けられた。
- 残っているもの: スマホ幅でタイルの長い名前が1文字だけ次の行に落ちる所がある。用途別ページは語の一致で選ぶので、用途から少し外れたスキルが混ざることがある。

## スキルの定期更新（2026-12-10）
依頼者の「週 1 回の定期更新を 2 つに分けて作る」を受けて着手。作業ブランチは `feat/weekly-refresh`。本番のデータはまだ変えていない。

### 調べて分かったこと
- スキルを自動で集める仕組みは無かった。定期で動いているのは月曜の npm 公開だけ（`skills-index.json` が変わっていれば公開する）。
- 2026 年 5 月に入れたデータの半分以上は、スター数が 0・更新日が空のまま品質スコアが付いていた（表示中 17,934 件のうちスター数 0 が 7,324 件）。当時 GitHub から数値を取れなかったものと見られる。品質スコア順の並びは、この数値で決まっている。

### 作ったもの
- `scripts/refresh/refresh_stats.py` … 本番にあるスキルのスター数・更新日・品質スコアを GitHub から取り直す（無料）。`plan`（本番は読むだけ）→ `apply`（本番に入れる。書き換える前の値は `before.jsonl`）→ `rollback`。品質スコアの式は `04_score.py` のまま。ライセンス・説明文・本文・表示/非表示は触らない。
- `scripts/refresh/weekly_new_skills.py` … 新しいスキルの追加を最初から最後まで流す。件数か費用の見積もりが上限（既定 1,000 件・3 ドル）を超えたら、何も頼まず・何も入れずに止まる。`--check` は見積もりまで。
- `collect_skills_sh.py` … 定期更新用に軽くした。まだ本番に無いスキルがあるリポジトリだけ中を見る。フォルダ名で合うファイルを先に取り、名前での突き合わせはファイルの少ないリポジトリだけ（`--min-stars`・`--max-scan`）。本文の取得は 85,207 件 → 1,789 件になった。前回の候補 11,414 件のうち、フォルダ名で見つかるものは 10,835 件（95%）。
- `config.is_held_kind` … 載せないと決めた種類（動画・音楽のダウンローダー）を、名前・パス・リポジトリ名で見分ける。当たったものは取り込まず、一覧（`held.jsonl`）に残す。過去に除外した 12 件はすべて当たり、論文のダウンロードなどは当たらない（テストあり）。
- `.github/workflows/refresh-skills.yml` … 毎週日曜 03:23（日本時間）に、数値の取り直し → 新しいスキルの追加 → `skills-index.json` の作り直し（中身が変わったときだけ main にコミット）。月曜 09:17 の npm 公開がそれを拾う。手動実行は `check`（見積もりだけ）・`stats`（数値だけ）・`all`。
- `11_publish_index.py` … 同じ点数のものを slug の順に並べる（作り直すたびに並びが変わらないように）。

### 決めたこと
- 動かす場所は GitHub Actions。Mac が起きていなくても動く。GitHub の認証は Actions が用意するトークンを使うので、`.env` の GITHUB_TOKEN の入れ直しは要らない。
- 本番の Meilisearch と Anthropic API のキーは、GitHub の Secrets に依頼者が入れる（3 つ）。入るまで、定期実行は最初の確認で止まる。
- リポジトリが消えた・非公開になったスキルは、自動では消さない。値を変えずに件数を報告する。
- 「取得に失敗」が 5% を超える、または「無い・非公開」が 20% を超えるときは、GitHub 側の不調とみなして本番に入れない。
- 新しいスキルの対象は、前回と同じスター 100 以上。

### 実測（2026-12-10。本番は読んだだけ）
- 数値の取り直し: 対象 23,715 件（5,152 リポジトリ）。変わる 22,258 件。スター数 0 → 実数 8,660 件、更新日が空 → 入る 8,319 件。品質スコアが上がる 12,167 件（うち 30 点以上 7,091 件）、下がる 2,078 件（更新が古くなった分）。
- 表示中でスター数 0 のもの: 7,324 件 → 876 件。品質スコア順の上位 100 件は 8 件、上位 500 件は 114 件が入れ替わる。
- 抜き取り 5 件のスター数・更新日は、GitHub の値と一致。
- リポジトリが無い・非公開: 425 リポジトリ、スキル 784 件（うち表示中 358 件）。抜き取り 6 件は GitHub で 404。
- 新しい候補: 110 件（スター 100 以上）。本文を訳す対象 89 件・約 164 万字。費用の見積もり 約 $0.27。ダウンローダーに当たって保留 1 件。
- テスト 59 件・lint・型チェック・build は通過。

### 本番反映（2026-12-10）
依頼者の OK（数値の取り直し・新しい 110 件の追加・main へのマージ・リポジトリが消えた 358 件を外す）を受けて実施。

- 先に全体のバックアップを取った: `data/backups/20261210-211614-pre-weekly-refresh/`（23,859 件・全項目）。
- **数値の取り直し**: 22,258 件を本番に入れた（部分更新。件数は変わらない）。入れたあと全件を読み直し、計画どおりの値になっていることを確かめた（食い違い 0）。表示中でスター数 0 のものは 7,324 → 876 件。書き換える前の値は `data/refresh/20261210/before.jsonl`。戻すときは `refresh_stats.py rollback --dir data/refresh/20261210`。
- **リポジトリが消えたスキル**: 表示中の 358 件（180 リポジトリ）を外した。直前に GitHub へ 2 通り（GraphQL と REST）で聞き直し、180 リポジトリすべてで両方が「無い」と答えた。バックアップ `data/backups/20261210-212004-removed-gone-repos/`（全項目）。索引全体 23,859 → 23,501、サイト表示 17,934 → 17,576。抜き取り 8 ページは本番で 404。同じ理由で非表示だった 426 件は触っていない。`scripts/refresh/remove_gone.py`。
- **新しいスキル**: 候補 110 件のうち 91 件を本番に足した（表示 83 件、うち noindex 1 件。社内向けで非表示 8 件）。入れなかった 19 件は、説明文に中国語が残り日本語にできなかったもの。索引全体 23,501 → 23,592、サイト表示 17,576 → 17,659。抜き取り 10 ページは 200、非表示 4 件は 404。取り消しは `ingest_candidates.py rollback --dir data/recollect/20261210 --run weekly`（`weekly-b`・`weekly-c` も同じ）。
- 費用（概算）: 一括処理 $0.22 ＋ 頼み直し $0.07 ＋ 分類のやり直し・短い題 約 $0.02 ＝ 約 $0.31（見積もり $0.27）。
- `skills-index.json` を作り直した（17,659 件）。

### 流してみて直したこと
- 分類で、一覧に無いカテゴリ名（"cloud"・"marketing"・"3d" など）を答えて落ちるものが 110 件中 14 件あった。頼み直すときに使える名前を並べて渡すようにし（11 件が通過）、それでも合わないものは落とさずに「その他」に入れるようにした（1 件）。
- 本番の Meilisearch への接続が一時的に切れることがあった。つながらないときは間を空けてやり直すようにした（`prod_meili.req`）。

### 残っているもの
- GitHub の Secrets（3 つ）は、依頼者が入れる。入るまで定期実行は最初の確認で止まる。入ったら、手動の `check`（見積もりだけ）で GitHub 上の動きを 1 回確かめる。
- スキルごとの「対応AI」の表示は、下の「「対応AI」の表示の直し」で対応。

## 「対応AI」の表示の直し（2026-12-10）
依頼者の OK を受けて、作業ブランチ `fix/vendor-label` で実施。2026-12-10 に main へマージし（PR 23）、本番で古い文言が消えていること・公式の札が出ていることを確かめた。

### 分かったこと
- スキルごとの「対応AI: Anthropic Claude」などは、動作を確かめた結果ではなく、置き場所・リポジトリの持ち主・リポジトリ名から機械的に付けた区分だった。Agent Skills は共通の形式（agentskills.io）で、対応するツールならどれでも読み込める。
- 本番の索引で「claude」が付いている ALSEL 以外のスキルのうち 6,400 件あまりは、いまの判定規則に当てはめると何のツール向けとも言えない（例: `skills/名前/SKILL.md` に置かれただけのもの）。なぜ付いたのかは、リポジトリの記録からは分からなかった。
- 判定規則は `.agents/skills/` を「OpenAI」としていたが、agentskills.io の説明では、ここは複数のツールが共通で読む置き場所（2026-12-10 に確認）。

### 決めたこと（依頼者と相談して）
- 最初は「想定ツール: Claude 向け」のように言い換える案で作ったが、「共通の形式なのに ◯◯向け と出す意味があるのか」という指摘を受け、**区分の表示そのものをやめた**。
- 代わりに、確かに言えることだけを出す: ツールを作っている会社自身の GitHub アカウントが公開しているリポジトリのスキルに「Anthropic 公式」「OpenAI 公式」「Google 公式」の札を付ける。判定はリポジトリの持ち主だけ（`apps/web/src/lib/official.ts`）。
  - Anthropic: `anthropics`・`anthropic-experimental` / OpenAI: `openai` / Google: `google`・`google-gemini`・`google-deepmind`・`googleapis`・`google-labs-code`
- 本番データの `vendor` は書き換えない（画面に出さなくなったので、付け直しは不要）。`/api/search` の `vendor` の引数と返り値は、外から使われているのでそのまま残した。

### 直したこと
- スキルページ・一覧のカード・まとめページの一覧: 区分の札を外し、当てはまるものに「◯◯ 公式」の札を出す。
- 検索ページ・一覧ページ: 「対応AI」の絞り込みを外した（`?vendor=` は無視する）。トップページの「対応AIで絞り込む」の並びも外し、共通の形式である旨の一文にした。
- スキルページの meta description の先頭: 「◯◯ 対応のAgent Skill。」→ 公式のものは「◯◯ 公式リポジトリの Agent Skill。」、それ以外は「Agent Skills 形式のスキル。」。
- 解説ページ:
  - Claude Skills おすすめ・Claude Skills の使い方・Claude Code Skills: 「Claude 向け」で絞るのをやめ、収録している全スキル（Claude Code は開発系のカテゴリ）から選ぶ。
  - Codex Skills: OpenAI 公式リポジトリのスキルを載せる。Gemini CLI: Google 公式リポジトリのスキルを載せる。どちらも「ここに無いスキルも読み込める（動作は確かめていない）」と書いた。公式のリポジトリは数が少ないので、同じリポジトリ 2 件までの上限は掛けていない。
- サイトの説明文（layout・llms.txt・トップの FAQ など）から「◯◯に対応するスキル」「対応AIから探せる」を外した。
- 公開記念レポート（/reports/launch）から、区分別の件数の欄を外した。
- パイプライン: 判定規則から `.agents/skills/` → OpenAI を外した（`02_parse.py`・`01_collect_skills.py`）。テスト `test_vendor.py` を足した。

## EC特集のカテゴリの札の見た目（2026-12-11）
依頼者から「左だけ色が付いていて中途半端」との指摘。作業ブランチ `fix/ec-tiles`（PR 24）。

- 左の辺だけの太い色帯をやめ、枠を四辺とも同じ細い線にした。色はアイコンの四角だけに使う。
- スマホの2列で名前が1文字だけ折り返していた（「顧客対応・メー／ル」「商品マスタ・分／析」）のを直した。小さい画面では余白と文字を少し詰め、折り返すときは「・」「!」の後ろだけで折り返す。
- トップページと特集ページ（/alsel-ec-skills）で同じ部品（`EcCategoryTile`）を使う。
- 確認: プレビューをスマホ幅（390px）で画像に撮って見た（特集ページ）。トップページは同じ部品が出ていることを HTML で確認。

- PR 24 は依頼者の OK を得て main にマージ済み（2026-12-11）。

## 検索で関係のないスキルが出る（2026-12-11）
依頼者から「検索が全然ダメ、ちんぷんかんぷんなのが出てくる」との指摘。作業ブランチ `fix/search-japanese`。

### 分かったこと（本番の検索エンジンに、読み取りだけで語を投げて確かめた）
原因は 3 つ。
1. **漢字だけの語が、中国語として区切られている。** 検索エンジン（Meilisearch 1.11.3）は、語の言語を自分で当てる。「議事録」「経理」「営業」のような漢字だけの語は中国語と見なされ、日本語の説明文と区切り方が合わない。
   - 「議事録」: 0 件（説明文に「議事録」を含むスキルは 19 件ある）。
   - 「経理」: 54 件出るが、「経理」を含むものは 0 件。中国語の原文の「经理（マネージャー）」に当たっていた。
   - 「営業」: 12 件（含むものは 88 件）。「画像生成」: 45 件（同 123 件）。
2. **漢字 2 文字の語でも「1 文字違い」が当たる。** 打ち間違いを拾う設定は「4 文字以上の語」が対象だが、長さがバイト数で数えられるため、漢字 2 文字（6 バイト）が対象になる。
   - 「経理」→「経済」、「日報」→「日本」、「集客」→「集約」、「在庫」→「在線」に当たる。
   - カタカナも同じ。「インスタ」は 1,877 件出て、「プラグイン」などに当たっていた。

3. **説明文の末尾の案内書きに当たる。** 依頼者から「楽天seo だと違うのがまだ出る」との指摘で分かった。ALSEL 独自スキルの説明文は、末尾に「※楽天の商品名SEOは別スキル `rakuten-seo`」のような案内書きが付く（独自 144 件のうち 138 件）。「楽天seo」で、futureshop・MakeShop・Qoo10 などのスキルがここに当たって出ていた。

### 直したこと（コードだけ。本番の検索エンジンの設定は変えていない）
検索エンジンの結果をそのまま出さず、候補として受け取って、こちらで確かめて並べ直す（`apps/web/src/lib/searchRank.ts`）。検索ページと `/api/search` の両方。
最初は日本語の語だけを対象にしたが、依頼者から「makeshop と打つと全然違うのが出る」との指摘があり、英数字の語にも広げた（「makeshop」は、案内書きに当たった他カートのスキル 5 件と、2 文字違いの「meshopt」に当たった 3D のスキル 4 件が出ていた）。

- 検索エンジンには、日本語として区切るよう伝える（`searchQuery.ts` の `queryLocales`）。全角の英数字・全角の空白・半角カナはそろえる（`normalizeQuery`）。
- 語を、文字の種類の変わり目で分ける（「楽天seo」→ 楽天 / seo、「商品ページ」→ 商品 / ページ）。
- カタカナの語は、その語そのものだけを探させる（引用符で囲む）。「インスタ」で「インスタンス」「プラグイン」に当たらなくなる。同じ意味の語がある語（エクセル → excel）は囲まない。
- 候補のうち、分けた語がすべて「スキル名・題の一言説明・説明文（案内書きを除く）」に入っているものだけを残す。1 文字違いで当たったものは、ここで落ちる。
- 並べる順は、語がスキル名にある > 題にある > 説明文の冒頭にある > 説明文の後ろにある。同じなら品質スコア順。
- 漢字 4 文字の語（「画像生成」「売上分析」）は、そのまま入っているものを先に、2 文字ずつに分けて両方入っているものを後ろに。
- 語が入っているものが 1 件も無いときは、検索エンジンの結果から、1 文字違いで当たったものを除いて出す。
- 同じ意味の語の表（`searchSynonyms.ts`）は、検索エンジンの synonyms と同じ内容。どちらかを変えたら、もう一方も合わせる。
- 英数字の語は、単語として入っているときだけ当てる（「excel」は「excellence」に当てない）。日本語の説明文のほかに、原文の説明文と作者名も見る。
- 検索エンジンには、こちらで確かめる欄（スキル名・説明文・原文・作者名）だけを探させる。区分（vendor）やカテゴリの名前だけに当たったものが候補の上限（1,000 件）を埋めるのを防ぐ（「claude」は 8,877 件 → 739 件）。
- どの段でも 1 件も残らないときは、今までどおり検索エンジンの順のまま出す（打ち間違いの「exel」で excel を出すのはここ）。

### 確かめたこと
本番の検索エンジンから候補を取り（読み取りだけ）、34 の語で並べ直した結果を見た。
- 「楽天seo」: 16 件 → 6 件（rakuten-seo が先頭。futureshop・MakeShop・Qoo10 などは出ない）
- 「経理」: 786 件 → 5 件 / 「集客」: 331 件 → 5 件 / 「見積書」: 147 件 → 5 件 / 「インスタ」: 1,877 件 → 2 件
- 「議事録」: 0 件 → 19 件 / 「営業」: 12 件 → 85 件
- 「日報」は 1 件、「チラシ」は 1 件。語を含むスキルが実際にそれだけしか無い。
- 英数字の語: 「makeshop」11 件 → 3 件、「futureshop」8 件 → 3 件、「excel」274 件 → 78 件（excalidraw などが外れる）、「pdf」246 件 → 245 件、「code review」684 件 → 646 件。
- 語に当たるスキルが 1,000 件を超える語（ai、design、skill など）は、関連度の高い上位 1,000 件の中から出す（画面にその旨を出す）。

### やらなかったこと
- 検索エンジンの設定の変更（日本語の欄で 1 文字違いを当てない、説明文を日本語として区切る、など）も試した。手元の Meilisearch（1.43.0）では良い結果だったが、本番（1.11.3）とは版が違って動きが異なり、同じ版では試せない。コード側で同じ問題を落とせるようになったので、設定は変えていない。
  - 残る差: 説明文が中国語として区切られているスキルが数％あり、検索エンジンが候補に出してこない（「営業」は語を含む 88 件のうち 85 件）。直すには本番の設定の変更が要る。
- 「インスタ」で Instagram のスキルを出すような、略語の読み替えは入れていない（同じ意味の語の表に足せば出る。検索エンジンの側の表にも足す必要がある）。

## ボットの巡回でかかる費用を減らす（2026-12-22）
依頼者から「Vercel の費用が増えた原因を調べて、全部やって」との依頼。作業ブランチ `fix/bot-cost`。

### 分かったこと
- アクセスの大半がボット。とくに Tencent のネットワーク（AS132203）が、ふつうの Chrome を名乗り、IP を散らして全ページを回っていた。
- `skill_download`（Vercel Analytics）は、ダウンロードの API が開かれるたびにサーバー側で数えていたので、クローラーの分まで入っていた。**2026-12-22 より前のダウンロード数は、人の数としては使えない。**
- 全ページが 5 分おきに作り直されていた。`layout.tsx` の `revalidate = 300` が全ページの上限になるため（ページ側の 86400 は効かない）。
- スキルページは毎回サーバーで描画していた（段階0 で気づいていた件）。

### 直したこと
- Vercel のファイアウォールに、AS132203 を拒否するルールを追加（コードの外。管理画面の Firewall → Rules）。
- `lib/downloadCount.ts`: クローラーと、ブラウザを名乗るのにブラウザのヘッダーが無いものは数えない。配布そのものは止めていない。
- `robots.ts`: クローラーに `/api/` を回らせない。人の指示で動くエージェント（ChatGPT-User / Claude-User / Perplexity-User）には、これまでどおり許可。
- 作り直しの間隔を 5 分 → 1 時間（`revalidate = 3600`）。収録件数などの表示は、最大 1 時間遅れる。
- スキルページを CDN に 1 日おぼえさせる（`next.config.ts` の `Vercel-CDN-Cache-Control`）。ISR にはしない（1.8 万ページ分の書き込みに課金され、毎回作るより高くつくため）。
- 検索エンジンに届かないとき、スキルページは 404 ではなく 500 を返す。一時的な不調の 404 を CDN が 1 日おぼえてしまうのを防ぐ。

### 気をつけること
- **スキルを消した・隠したときは、すぐ反映したければデプロイし直す**（CDN の中身はデプロイで消える）。何もしなければ最大 1 日ほど前の内容が出る。削除依頼への対応では必ずデプロイまで行う。
