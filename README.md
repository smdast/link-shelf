# みんなのリンク棚

サイト名と URL を登録して共有するリンク集です。誰でも閲覧・投稿でき、編集と削除は投稿した本人だけが行えます。React、Glisse、Vite で画面を作り、Supabase で共有データと匿名認証を管理します。

URL を入力すると、Microlink の公開 API を使ってタイトルとアイコンを取得します。サイト名とアイコン画像の HTTPS URL は手入力でも変更でき、アイコン欄は空欄にできます。URL は自動取得のために Microlink に送信されます。

説明文とフォルダーは任意です。公開フォルダーには誰でもリンクを登録でき、自分のリンクは別の公開フォルダーにも移動できます。フォルダーを削除すると、投稿者にかかわらず中のリンクは「フォルダーなし」に移動します。

ツールバーではフォルダーの選択、検索、リンクの追加ができます。「ツリー」でサイドバーを開くとフォルダーの階層を表示できます。自分のフォルダーには子フォルダーを作れます。親を削除すると、直下の子フォルダーは最上位に移動します。検索はサイト名・説明文・URLが対象です。「すべてのリンク」を選ぶと全体を、フォルダーを選ぶとその中と子フォルダーを検索します。

初回投稿時に匿名認証が始まります。編集・削除は、投稿時のブラウザに認証情報が残っている間に行えます。ブラウザのデータを消したり、別の端末に移ったりしても、投稿したリンクは一覧に残ります。

## Supabase の設定

1. このサイト用の Supabase プロジェクトを開きます。
2. SQL Editor で [`supabase/migrations`](supabase/migrations) の SQL をファイル名の古い順に一度ずつ実行します。リンク用テーブル、アイコン、説明文、フォルダー、階層、検索、公開フォルダーへの投稿が順に設定されます。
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
