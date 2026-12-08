# TODO

長期的に持ち越すタスクの一覧。短期セッション内のタスクは TaskCreate で扱う。

## 期日付き

特になし。

## 済み

### GitHub Actions のアクション更新（2026-12-08 対応）

- 対象ファイル: `.github/workflows/publish-find-skills.yml`
- `actions/checkout@v4` → `@v7`、`actions/setup-node@v4` → `@v7`、Node.js 20 → 26（2026-10 からの LTS）。
- もとの予定（2026-08 中に v5 化）は期限を過ぎていた。v4 のアクションは Node.js 20 で動くもので、GitHub の案内では 2026-09-16 以降は実行できない。
- 公開のタイミングも変更: main への push ごと → 毎週月曜（日本時間 9:17）と手動。
- 検証: main に入ったあと、Actions の画面から手動（Run workflow）で1回実行して成功を確認する。

### NPM_TOKEN 再発行（不要になった）

- npm への公開は 2026-08-01 に trusted publishing（OIDC）へ切り替え済みで、ワークフローは NPM_TOKEN を使っていない。期限を知らせるワークフロー（`npm-token-reminder.yml`）も同じ日に削除済み。
- GitHub の Secret に `NPM_TOKEN`（2026-05-16 登録）が残っている。使っていないので消してよい。npmjs.com 側のトークンも、残っていれば失効させてよい。

## 期日なし (要検討)

特になし。
