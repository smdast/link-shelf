# みんなのリンク棚

サイト名と URL を登録して共有するリンク集です。誰でも閲覧・投稿でき、編集と削除は投稿した本人だけが行えます。React、Glisse、Vite で画面を作り、Supabase で共有データと匿名認証を管理します。

初回投稿時に匿名認証が始まります。編集・削除は、投稿時のブラウザに認証情報が残っている間に行えます。ブラウザのデータを消したり、別の端末に移ったりしても、投稿したリンクは一覧に残ります。

## Supabase の設定

1. このサイト用の Supabase プロジェクトを開きます。
2. SQL Editor で [`supabase/migrations/20261205000000_links.sql`](supabase/migrations/20261205000000_links.sql) を一度実行します。この SQL はリンク用のテーブルを作り、編集・削除を投稿者だけに許可します。
3. Authentication の設定で **Allow anonymous sign-ins** をオンにします。
4. **Project URL** と **Publishable key** を控えます。ブラウザで使うキーは `sb_publishable_` から始まるものです。秘密キーは公開サイトやリポジトリに置かないでください。

## 手元で起動

Node.js 24 LTS を使います。`.env.example` を `.env.local` にコピーし、Supabase の URL と公開キーを記入します。

```sh
npm ci
npm run dev
```

`npm run build` で公開用の `dist` が作られ、`npm run preview` で公開用ビルドを確認できます。

## GitHub Pages で公開

1. このフォルダのソースを GitHub リポジトリのルートに置き、`main` に push します。
2. リポジトリの **Settings → Secrets and variables → Actions → Variables** に `VITE_SUPABASE_URL` と `VITE_SUPABASE_PUBLISHABLE_KEY` を登録します。
3. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選びます。
4. **Actions → Deploy to GitHub Pages → Run workflow** を実行します。以後は `main` への push で自動公開されます。
5. 公開 URL を別のブラウザでも開き、投稿が両方に表示されることと、編集・削除には投稿時のブラウザが必要なことを確認します。
