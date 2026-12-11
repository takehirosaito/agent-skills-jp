# SKILL_BATCH_PROGRESS — 独自スキル30本投入

タスク: agent-skills.jp に独自スキル30本（ecommerce-marketing / is_original）を投入。
再開方法: このファイルの「現在地」を見て、未完バッチから続行。

## アーキテクチャ要点（再開時に必読）
- スキルページは本番Meilisearch駆動（`PROD_MEILI_HOST`）。`[slug]`は generateStaticParams 無し＝オンデマンドISRで再デプロイ不要で200化。
- 投入手順: `data/alsel_originals/_<slug>/<slug>/SKILL.md` 作成 → `packages/pipeline/09_alsel_originals.py` のSLUGSに追加 → 本番Meiliへ urllib直叩きで upsert（id=uuid5(URL,"https://agent-skills.jp/alsel/<slug>")）。
- description のCREDIT_LINEは09スクリプトが自動付与（SKILL.mdには書かない）。
- 投入用ワンショット: `scripts/ingest_originals.py`（urllibでprod Meiliにupsert／本タスクで作成）。
- 検証: prod Meili REST search で slug 取得 → `https://agent-skills.jp/skill/<slug>` 200。
- 仕上げ: `11_publish_index.py` で `skills-index.json` 再生成 → commit → push。

## 現在地
- [x] Step 0 調査（reports/agent-skills-30-task-step0.md）
- [x] Step 1 テーマ選定（reports/agent-skills-30-task-themes.md）
- [x] Batch 1 越境EC（投入5/5・Meili検証5/5・本番URL 200×5・commit 2c4fc81）
- [x] Batch 2 Qoo10/モール拡張・海外SEO（投入5/5・200×5・commit 9ca89ea）
- [x] Batch 3 物流・在庫・通関（投入5/5・200×5・commit b992213）
- [x] Batch 4 広告・大型セール・実験（投入5/5・200×5・commit bca97e3）
- [x] Batch 5 D2C・CRM・データ（投入5/5・200×5・commit a674434）
- [x] Batch 6 ふるさと納税・B2B・ライブコマース（投入5/5・200×5・commit 1e98f9b）
- [x] Step 3 公開（skills-index.json 10260→10290 再生成・push d162918・Vercel Ready・30URL 200/30）
- [x] Step 4 完了報告（reports/agent-skills-30-task-final.md）

## 完了 ✅
全30本 投入・本番200確認 完了。is_original 104→134。スキップ/失敗 0件。詳細は reports/agent-skills-30-task-final.md。

## バッチ別 slug
- Batch1: amazon-global-selling-launch, shopify-markets-cross-border-setup, ebay-listing-optimization-jp, cross-border-hs-code-duty-estimator, taobao-tmall-entry-guide
- Batch2: qoo10-shop-opening-checklist, qoo10-item-registration-guide, qoo10-mega-wari-prep, au-pay-market-item-setup, multilingual-hreflang-planner
- Batch3: wms-requirements-definition, multi-warehouse-allocation-planner, import-customs-clearance-checklist, shipping-carrier-rate-optimizer, lead-time-reduction-planner
- Batch4: tiktok-ads-ec-planner, pinterest-shopping-ads-planner, amazon-prime-day-prep, amazon-dsp-audience-planner, ab-test-design-ec
- Batch5: d2c-subscription-design, ltv-cohort-analysis-planner, line-step-message-scenario, crm-rfm-segmentation-planner, refund-workflow-designer
- Batch6: furusato-rakuten-listing, furusato-satofuru-listing, b2b-ec-quote-builder, b2b-credit-screening-checklist, live-commerce-script-planner

## ログ
- Batch1: 5本作成→data/＋skills/両方に配置→09 SLUGS追加→prod Meili upsert(task33 succeeded)→Meili検証5/5→本番URL 200×5→commit 2c4fc81。再デプロイ不要で200化を確認。
- Batch2: 5本→prod Meili upsert(task34)→検証5/5→200×5→commit 9ca89ea。注: ingestのslug指定はzshでword-split無効のため1個ずつ列挙する。

## 追加 10 本（2026-12-09）

- ブランチ `feat/original-skills-2026-12`。`skills/<slug>/SKILL.md` に 10 本を作成（各 7〜9 KB）。
- slug: tiktok-shop-listing-checker, mercari-shops-item-setup, stealth-marketing-pr-label-check, fraud-order-screening-checklist, review-request-mail-builder, ga4-ec-funnel-diagnosis, ai-search-product-data-readiness, holiday-shipping-notice-builder, preorder-backorder-notice-builder, package-insert-planner
- 決めたこと:
  - 当初の案の「定期購入の最終確認画面チェック」は、既存の `tokutei-shotorihiki-page-checker` と重なるので、「不正注文の見分けと対応」に替えた。
  - 調べて書いたスキルなので `source_type: editorial` にした（クレジットは「ALSEL が作成」だけが出る。支援実績をもとにした、という文は出ない）。
  - 数字は公式の資料で確認できたものだけを書いた（メルカリShops の手数料と CSV の仕様、ステマ規制の告示日と適用日、総付景品の上限、クレジットカード・セキュリティガイドライン 6.0 版、ChatGPT の商品フィードの必須項目）。TikTok Shop の文字数・画像の規定、楽天・Amazon・Yahoo! のレビュー特典の現行ルールは確認できなかったので、数字を書かず「公式で確認」とした。
- 確認: `scripts/ingest_originals.py --dry-run` で 10 件とも新規として読める。本番に同じ slug は無い。Python テスト通過。
- 本番の索引に投入（task 137 succeeded、10/10 件が is_original=true）。本番 URL `https://agent-skills.jp/skill/<slug>` は 10 本とも 200、クレジット表示あり、noindex なし。
- `skills-index.json` を作り直した（17,932 → 17,942 件。新しい 10 本を含む）。
- 残り: この PR の main へのマージ（マージ後に npm の一覧にも 10 本が入る）。

## 追加 10 本（2026-12-11）

- ブランチ `feat/original-skills-2026-12b`。`skills/<slug>/SKILL.md` に 10 本を作成（各 9 KB 弱）。
- slug: colorme-shop-product-csv-checker, ec-daily-report-builder, instagram-reels-script-ec, line-rich-menu-planner-ec, privacy-policy-ec-checker, tokutei-denshi-mail-checker, food-label-ec-page-checker, noshi-gift-wrapping-guide-ec, cod-refusal-response-builder, ec-operations-sop-builder
- 選び方:
  - Search Console（直近 3 か月・上位 1,000 行）では EC の検索語が 948 語中 37 語しか無く、表示回数も小さい。需要の順は付けられなかった。
  - そこで、独自スキル 142 本の中で手薄な所から選んだ。他カート（カラーミーショップは 0 本だった）、SNS（Instagram 専用が無かった）、法務（個人情報、メール、食品表示）、顧客対応（のし、代引きの戻り、LINE のリッチメニュー）、毎日の業務（日報、作業手順書）。
  - 既存のスキルと役割が重ならないことを、近いスキルを読んで確かめた（各スキルの注意事項に、近いスキルへの案内を書いた）。
- 決めたこと:
  - 調べて書いたスキルなので `source_type: editorial`（クレジットは「ALSEL が作成」だけが出る）。
  - 数字・仕様・条文は、公式の資料を開いて確かめられたものだけを書いた。確かめられなかった点は書かず、「公式の案内で確認する」とした（例: Yahoo!ショッピングの転換率の数え方、佐川急便の通常の保管日数、キャプションの文字数の上限、モールのメール配信が法律の対象か）。
  - 法務の 3 本と代引きの 1 本は、「法律の助言ではなく点検の手伝い」「適法と言い切らない」と注意事項に書いた。
  - のしは法令ではなく慣習なので、「公開されている贈答の案内で確かめた一般的な例」と書き、店名は出していない。
  - 特集ページの札: カラーミーは「他カート」（接頭辞 `colorme-` を追加）、個人情報・メール・食品表示は「法務・規約」、日報は「データ・CSV」、リッチメニュー・のし・代引きは「顧客対応・メール」、リールは「広告・LP・SNS」、作業手順書は「商品マスタ・分析」（既定）。
- 確認:
  - 書いたあと、別に公式ページを開き直して照らした（2026-12-11）。アレルゲン（義務 9・推奨 20、2026-04-01 にカシューナッツとピスタチオ、経過措置 2028-03-31）、個人情報保護法の改正（2026-07-10 成立、07-17 公布）、特定電子メール法と特商法の条番号・保存期間・罰則、Instagram のハッシュタグ上限 5 個とリールの長さ、カラーミーの件数・容量・必須項目、ヤマト運輸と日本郵便の保管日数、Shopify のセッションの数え方の変更。食い違いは無かった。
  - `scripts/ingest_originals.py --dry-run`: 対象 153 件、変わる点は新規の 10 行だけ（既存スキルの変更は 0）。Python テスト 61 件通過。web の lint・型チェック・build 通過。
- 気づいたこと（この PR では直していない）: 既存の `ec-sns-post-generator` と `influencer-brief-generator` は、Instagram のハッシュタグを「5〜15 個」としている。いまの公式ヘルプは「1 つの投稿に最大 5 個」。
- 本番の索引に投入（task 219 succeeded、10/10 件が is_original=true）。本番 URL `https://agent-skills.jp/skill/<slug>` は 10 本とも 200、クレジット表示あり、noindex なし。
- 題に足す一言説明（title_ja）は、10 本ぶんを手で書いて本番に入れた（task 220 succeeded。API の費用なし。書く前の状態は `data/backups/20261211-121218-original-titles/` に保存）。
- `skills-index.json` を作り直した（17,659 → 17,669 件。増えたのは新しい 10 本だけで、消えたもの・中身が変わったものは 0）。
- 残り: この PR の main へのマージ（マージ後に、特集ページの札の割り当てが本番に出る）。
