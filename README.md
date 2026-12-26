# 匿名空間 (Anonymous Space)

アバターで 3D 空間を移動し、同じ部屋の参加者の位置と向きを共有する Web アプリです。参加時に一時 ID を発行します。

## 開発環境

Docker Compose v2.24.4 以降で、リポジトリのルートから実行します。開発用の設定例はそのまま使えます。既存の環境ファイルを上書きしないようにしてください。

```sh
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml up --build -d --wait
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml exec backend python manage.py migrate
```

[localhost:3000](http://localhost:3000/) を開き、Start で入室します。WASD または矢印キーで移動、スペースでジャンプ、マウスで視点変更、Esc でメニューに戻ります。ポインターを固定できないブラウザではドラッグを使います。同じ場所に出現するため、複数人で確認するときは少し離れてください。

- React 19、Three.js、React Three Fiber、Rapier、Vite、Node.js 24 を使用。フロントのソースは /app/src にマウントします。設定・依存の変更後は再ビルドします。
- Python 3.12、Django 5.2、Channels、Daphne を使用。Python コードの変更後は backend を再起動します。
- 天気は初期設定のままでも動作します。実際の天気を使う場合だけ .env.example を .env に複製し、OPEN_WEATHER_MAP_API_KEY を設定して起動コマンドの --env-file を .env に変更します。ボタン操作とブラウザの許可後に、緯度・経度を小数1桁に丸めて自サイト経由で OpenWeather に送ります。天気取得に失敗した場合は既定の空に戻ります。
- PostgreSQL 16 は新しい db16 ボリュームを使用します。既存の PostgreSQL 14 のボリュームは保持されます。旧データを移す場合は事前にバックアップし、別の検証環境に論理ダンプを復元して確認してください。
- Redis 8 の HSETEX で参加者ごとの状態と有効期限を同時に設定します。退出時に削除し、ワーカー異常終了時は最終更新から30秒で失効します。接続中は10秒ごとに更新します。各ワーカーが短時間だけ読み取り結果を共有し、初回は全員、以降は変更・退出分を最大毎秒10回配信します。移動データの上限は512バイトです。旧プロトコルとは互換性がないためフロントとバックエンドは同時に切り替えます。

## 公開用の構成

1. リポジトリ外の秘密管理または .env に、独立に生成した DJANGO_SECRET_KEY（ランダムな50文字以上）、POSTGRES_PASSWORD、APP_ORIGINS を設定します。APP_ORIGINS には `https://space.example.org` のように末尾のスラッシュを除いた HTTPS オリジンを指定します。複数の場合はカンマ区切りです。
2. 同一ホスト上で信頼する HTTPS リバースプロキシと証明書を用意し、公開ホストを検証してから `127.0.0.1:8080` に転送します。Host と /ws の WebSocket Upgrade を維持し、HTTP は入口で HTTPS にリダイレクトします。内部 Nginx は TLS 終端後の通信を前提としているため、外部に直接公開しないでください。DB・Redis・Daphne のホスト公開は不要です。
3. `docker compose up --build -d --wait`、`docker compose exec backend python manage.py migrate`、`docker compose exec backend python manage.py check --deploy` を実行します。開発用の compose.dev.yml は使用しません。Nginx の接続上限は全体で100です。
4. 全サブドメインで HTTPS を維持できる場合に限り HSTS_SUBDOMAINS=1 を検討します。長期の HSTS 適用とプリロード要件を確認した場合のみ HSTS_PRELOAD=1 も設定します。初期設定では Django の W005 と W021 を表示します。プリロードリストへの申請は行いません。

## 検証

```sh
# frontend ディレクトリで実行
npm ci --ignore-scripts
npm test
npm run build
npm audit

# backend ディレクトリで実行
uv sync --locked
uv export --frozen --no-dev --no-emit-project --format requirements-txt --output-file requirements.txt
uv tool run pip-audit --disable-pip -r requirements.txt --require-hashes
```

開発用 Compose を起動した状態でルートから以下を実行します。統合テストは専用のテストキーを使います。接続テストはほかの訪問者がいない検証環境で実行してください。

```sh
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml exec -e TEST_REDIS_URL=redis://redis:6379/1 backend python manage.py test room
uv run --project backend python backend/smoke.py 3000 http
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml down
```

GitHub Actions では新規の Compose 環境で2ワーカーと5接続を使用し、入退室・移動・その場での回転を検証します。

## 将来の機能とデータ設計案

以下は当初の企画です。現在の入退室同期には PostgreSQL の IP アドレスやユーザーエージェントの項目を使用しません。

## 機能要件

 - ユーザー管理: システムが各ユーザーを識別・管理するための「ユニークトークン」又は「ID」を自動生成し付与する機能。(匿名のためログイン情報は不要)
 - データ操作: ユーザーによるデータの作成・読み取りを行うための機能。(コンテンツの削除は、特定の条件下のもの又は管理者による削除)
 - 3D空間：空間を構築・表現するための機能。（ステージ、アバター、投稿素材等のコンテンツも用意）
 - UI:
   - メニューバー: オプション設定やコンテンツ投稿などの情報を管理。
   - コントローラー: 空間を移動するための「ボタン」又は「キー」の設定。

## データベース

- データベースツール: PostgreSQLを使用。
- テーブル
    - User_Information_Management (ユーザー情報管理テーブル)
        - user_id: 主キー、各ユーザーを一意に識別。
        - ip_address: ユーザーのIPアドレス。
        - user_agent: ユーザーが使用しているブラウザやOSの情報。
    - 3D_Model_Management (3Dモデル管理テーブル)
        - model_id: 主キー、各3Dモデルを一意に識別。
        - title: 3Dモデルのタイトル。
        - description: 3Dモデルについての説明。
        - file: 3Dモデルのファイル。
        - created_At: 3Dモデルを投稿した日時。
        - position: 3Dモデルの位置 (x, y, z)。
        - rotation: 3Dモデルの回転 (x, y, z)。
        - obj.mtl.texのメッシュデータ+画像ファイルの紐付け
        - user_id: 外部キー、投稿したユーザーを参照。
    - Post_Message_Content_Management (投稿メッセージ内容管理テーブル)
        - message_id: 主キー、各メッセージを一意に識別。
        - body: メッセージ内容。
        - created_At: メッセージの投稿日時。
        - user_id: 外部キー、投稿したユーザーを参照。
        - model_id: 外部キー、対象のモデルを参照。

![Anonymous Space Database image](/assets/images/anonymous_space_database_image.png)

## アーキテクスチャ

図形などの画像を用意。

 - システム全体
 - システムの各コンポーネントやモジュールの関係性を定義
 - 通信方法の定義
 - 技術スタックの選定

### インターフェース

システムの各部分がどのように相互作用するかを設計します。これには、APIの設計、ユーザーインターフェースの設計、エラーハンドリングの設計などが含まれます。

## 開発環境

- Frontend
    - React
    - React-Bootstrap (UI)
    - TypeScript
    - THREE.js (3D)
    - Cannon.js (物理演算)
