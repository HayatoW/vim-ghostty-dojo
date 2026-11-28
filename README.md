# Vim & Ghostty Dojo

[![Built by Devin](https://raw.githubusercontent.com/club-cog/built-by-devin/main/badges/built-by-devin.svg)](https://devin.ai)

**指先から、使いこなそう。** Vim 初心者のための、日本語の体験型学習アプリです。
インストールなしで、実際にキーを押しながら Neovim と Ghostty の基本を練習できます。

## 学べること

- **Neovim：7 レッスン** — `hjkl`、単語移動、INSERT / NORMAL、削除と undo、回数指定、検索、保存と終了。
- **Ghostty：4 レッスン** — ペイン分割、フォーカス移動とズーム、タブ操作、まとめの実践。
- ミッションごとの自動判定、ヒント、仮想キー、チートシート、ブラウザ内の学習記録。
- モバイル対応。物理キーボードがなくても画面のキーで練習できます。

### シミュレーターについて

Neovim は教育用の限定的なシミュレーターで、本物の Neovim を起動するものではありません。
対応する操作は各レッスンとチートシートに記載しています。文字分類は英数の練習用です。

Ghostty はブラウザの予約ショートカット（例：`⌘ T` / `⌘ W`）と衝突しないよう、
**単独の練習キー**を使います。実機の macOS / Linux の標準ショートカットとアクション名も併記します。
カスタム設定や OS・バージョンによって異なるので、実機の `ghostty +list-keybinds` を優先してください。

進捗は `localStorage` に保存します。端末間同期やアカウントはありません。
ホーム画面用 manifest と PNG アイコンを含みますが、Service Worker は使用していません。

## 開発

Node.js **22.12 以上**を推奨します。Vite + React + TypeScript を使用しています。

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm test
npm run build
```

CI でも同じ lint・テスト・型検査・本番ビルドを実行します。Git の pre-commit フックはありません。

## 本番起動

```sh
npm run build
PORT=3000 npm start
```

`server.mjs` は `dist/` のみを配信する本番用の静的サーバーです。ビルド成果物はコミットしません。
Devin App として公開するときは、コミット済みのバージョンを本番サーバーで起動してデプロイします。

## 参考

- [Neovim Quick reference](https://neovim.io/doc/user/quickref.html)
- [Ghostty Keybindings reference](https://ghostty.org/docs/config/keybind/reference)
- [Ghostty 標準キーバインドの実装](https://github.com/ghostty-org/ghostty/blob/main/src/config/Config.zig)
