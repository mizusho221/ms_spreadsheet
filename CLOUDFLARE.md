# Cloudflare 共有機能

## 共有の動き

- 「共有」を押すとCloudflareに共有シートを作り、`?share=<UUID>` 付きURLをコピーします。
- URLを持つ人はログインなしで閲覧・編集できます。URL自体が編集権限なので、公開範囲に注意してください。
- 共有シートはDurable Objectsに保存し、WebSocketで接続中の閲覧者へ更新を通知します。
- 個人シートは従来どおりブラウザのlocalStorageに保存します。
- 同時編集で競合した場合は、最後に到着したシート全体の保存が優先されます。

## Cloudflareへの初回配置

1. Cloudflareアカウントを用意し、Workers & Pagesを利用可能にします。
2. ローカルで `npm run deploy:cloudflare` を実行してCloudflareにログインし、デプロイします。
3. GitHub Actionsで自動デプロイする場合、リポジトリのActions secretsに `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を登録します。API tokenにはWorkersの編集権限を付けます。
4. `https://<worker名>.<account-subdomain>.workers.dev` を開き、共有を作成します。

ローカルのWorkerプレビューは `npm run dev:cloudflare` で起動します。

## 運用上の注意

- 共有URLを知る人は全員編集できます。リンク単位の閲覧専用権限、失効、有効期限はまだありません。
- 共有内容は1シートあたり1MBまでです。
- WebSocket再接続、変更履歴、セル単位の競合解決は未実装です。
- GitHub Pagesでは `/api` Workerが動かないため、共有機能を使う環境はCloudflare Workersにします。
- Cloudflareの利用量・料金はアカウントのプランと通信量に従います。Workers/Durable Objectsの使用量をダッシュボードで確認してください。
