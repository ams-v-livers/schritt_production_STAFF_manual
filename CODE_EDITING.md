# 運営ポータル / コード編集ガイド

既存の運営資料室を拡張したスタッフ専用サイトです。各ファイルは2スペースのインデント（Pythonは4スペース）を基本とし、日本語の番号付き区切りコメントで編集箇所を探せるようにしています。

## 変更する内容とファイル

| 編集したい内容 | 対象ファイル |
| --- | --- |
| サイト名・表示文言・画面構成 | index.html |
| 全体カラー・背景・ライト/ダーク | staff-style.css |
| 対応PF・業務分類・サイドメニュー・資料画面 | staff-library.js |
| BOOTHの販売区分・マージン・計算式・デザイン | booth-tool.js |
| Supabaseの公開接続情報 | staff-config.js |
| ログイン・データ保存・個人設定 | staff-entry.js |
| スタッフアカウントのサーバー処理 | supabase/functions/staff-admin/index.ts |
| 初期DB・アクセス権限 | supabase/setup.sql |
| 管理者パスワード変更手順 | supabase/ACCOUNT_SETUP.md |
| 管理者発行用の処理 | supabase/bootstrap_admin.py / .github/workflows/staff-admin.yml |

## 編集時の注意

- 資料・画像・添付はサイトから登録し、Gitには保存しない。
- パスワードやService Role Keyなどの秘密情報をGitに記載しない。
- booth-tool.jsはString.rawでHTMLを埋め込んでいる。バッククォートとドル記号付きの補間構文を追加しない。
- BOOTHのルールを変更するときは、計算式だけでなく画面の表示文言、コピー結果、初期値を確認する。
- HTMLのid、JSの関数名、DBのテーブル名、権限チェックを不用意に変更しない。
- 変更はまず改修ブランチで確認し、Supabase接続・既存資料移行・認証と権限のテスト完了後にmainへ反映する。

## 区切りコメントの形式

HTMLはHTMLコメント、CSSはブロックコメント、JavaScriptは行コメント、SQL/Python/YAMLは各言語のコメントを使用。
番号 / 機能名 ▽ の形式で統一する。

## 読み込み方式

認証画面は staff-entry.js の ES Modules が staff-library.js の初期化関数を直接読み込みます。依存ファイルが揃うまではログインボタンを有効化しません。旧 script.js / portal.js / style.css は廃止しました。SQLの変更は不要です。
