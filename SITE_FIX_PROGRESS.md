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
- [ ] 段階2 取り込みスクリプトの改修
- [ ] 段階3 新着を見せる
- [ ] 段階4 スキルページの検索対策
- [ ] 段階5 表記と数字の統一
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
