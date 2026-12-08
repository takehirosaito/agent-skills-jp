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
- [ ] 段階6 翻訳が壊れているページ
- [ ] 段階7 まとめページ
- [ ] 段階8 計測
- [ ] 段階9 こまかい修正
- [ ] 最終報告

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

