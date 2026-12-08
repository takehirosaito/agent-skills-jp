# GitHub Actions テンプレート

以前はここにワークフローのひな形を退避していましたが、いまは `.github/workflows/` に置いてあり、ここにひな形はありません。経緯と現在の動きだけを残します。

## publish-find-skills.yml（`.github/workflows/publish-find-skills.yml`）

`alsel-find-skills` npm パッケージを公開するワークフローです。

- 動くとき: 毎週月曜 09:17（日本時間）の定期実行と、GitHub Actions の画面の "Run workflow"（bump: patch / minor / major を選べる）。
- 定期実行は、前回の公開から `packages/find-skills-cli/` と `skills-index.json` に変更が無ければ何もしません。手動実行は変更が無くても公開します。
- main への push では動きません（2026-12 に変更。以前は `skills-index.json` などの push のたびに公開していた）。
- 公開の認証は npm の trusted publishing（OIDC）です。`NPM_TOKEN` は使いません（2026-08-01 から）。
- 公開すると、バージョンを上げたコミット（`alsel-find-skills vX.Y.Z [skip ci]`）を main に push します。

npm 側の設定（trusted publisher の登録）を変えたときは、ワークフローのファイル名・リポジトリ名と一致しているかを確認してください。
