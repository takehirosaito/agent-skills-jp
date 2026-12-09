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
