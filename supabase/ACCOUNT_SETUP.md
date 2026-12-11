# スタッフアカウント管理 / 導入手順

## 初期設定（公開前）

1. 専用 Supabase プロジェクトを作成。Authentication 設定で一般の新規登録を無効化する。
2. 新規 DB なら SQL Editor で setup.sql を実行する。既に旧 setup.sql を実行済みなら、再実行ではなく下記の追加 SQL のみ実行する。

```sql
alter table public.staff_members add column if not exists role text not null default 'staff' check (role in ('staff','admin'));
```

3. Authentication > Users で admin@schritt.local を新規作成し、メール確認済みにする。パスワードは英字・数字を含む12文字以上の新しい強固な値。公開ソース・コミット・PR・チャットに記載しないこと。ユーザー作成後の UUID を確認し、SQL Editor で以下を実行する（UUID は実際の値に置き換える）。

```sql
insert into public.staff_members(user_id,display_name,role,enabled)
values ('管理者のUUID','管理者','admin',true)
on conflict (user_id) do update set role='admin',enabled=true;
```

4. Supabase Edge Functions に staff-admin という名前で functions/staff-admin/index.ts をデプロイする。CLI 利用時は対象プロジェクトを明示し、`supabase functions deploy staff-admin --project-ref PROJECT_REF --no-verify-jwt`。JWT は関数内で Auth サーバーに問い合わせて検証し、DB 上の有効な admin ロールと予約メールの両方を確認する。プラットフォームの旧式 JWT ゲート検証と混同しないこと。関数の環境に SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY があることを確認。
5. staff-config.js に Project URL と publishable key（または anon key）だけを設定する。Service Role Key は絶対に公開ファイルへ書かない。
6. 既存資料の移行、ログイン・無権限アクセス・登録・停止・変更・テーマ・保存の実機テストを行う。@schritt.local は実メールを受信できないため、メール確認・パスワード再設定メールは使わず、管理者が本人確認の上で変更する。対象プロジェクトで .local ID を受け付けるかテストする。

## 管理者パスワードの変更（main 反映後）

GitHub Settings > Environments で staff-admin を作成し、可能な場合は main のみにデプロイを制限・承認者を設定。
環境 Secrets に SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY（従来の service_role JWT キー）、STAFF_ADMIN_PASSWORD を設定。
Actions > 管理者アカウント発行・パスワード変更 > Run workflow（main）を実行する。
パスワードはコード・履歴・ログへ書かない。運営サイトのスタッフ管理画面および staff-admin API から管理者を変更することはできない。
Supabase プロジェクトの所有者による Auth 管理操作や Auth 標準 API 自体を無効にするものではないため、厳密な Git 限定は別途対策が必要。

## 運営サイト

管理者でログインすると「スタッフ管理」が表示される。一般スタッフの新規登録、表示名・ログインID・パスワード変更、利用停止が可能。ログインIDは英数字等の任意の文字列（最大64文字、先頭は英数字）。画面では @schritt.local を入力しなくても自動付与される。既存の完全なIDでもログイン可能。実メール不要。admin@schritt.local は予約。停止後は DB と Storage の RLS がアクセスを拒否する。共有管理者アカウントを一般スタッフに配布しない。個別アカウントを利用する。

本番反映前に動作確認すること。GitHub Pages の静的コード（BOOTH の計算式など）自体は公開されるため、内部ルールそのものを秘密にしたい場合は、ホスティング側のアクセス制御も別途導入する。
