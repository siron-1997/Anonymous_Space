# 匿名空間 (Anonymous Space)

アバターで 3D 空間を移動し、同じ部屋の参加者の位置と向きを共有する Web アプリです。参加時に一時 ID を発行します。

## 湖畔シアター（試作）

最初の画面で「シアターを開く」を選ぶか、Start で入室し、2本の木の間にあるスクリーンの左手前の光る端末に近づいて **E** を押します。カメラがスクリーン正面に切り替わります。

1. YouTube の通常の動画リンクまたは短縮リンク（`https://youtu.be/…`）を貼り、「上映する」を押します。動画IDのみを共有し、開始時刻や再生リストなどの URL パラメータは引き継ぎません。
2. ほかの人は「上映中のシアターへ」から「視聴する」を選びます。YouTube の場合は、視聴者のブラウザが YouTube に接続します。動画を共有しただけでは、他の参加者に自動で動画を読み込ませません。
3. プレイヤーの下にある再生・一時停止・先頭・10秒送り／戻し・上映終了は参加者全員に反映されます。全員が操作でき、動画の変更も可能です。プレイヤー内の操作と「同期」は自分だけに反映されます。広告や回線状況でずれたら「同期」を押します。
4. 「空間に戻る」で、映像を見たまま歩けます。WASD で移動し、映像の外でドラッグして視点を変えます。視聴中は端末から離れても **E** で操作画面を開けます。
5. 「自分の視聴を終了」は自分のプレイヤーだけを閉じます。全員の上映を終えるときは「上映終了」を押します。動画が最後まで流れた後も、部屋の上映状態は手動で終了します。

PC で選んだ動画や共有の MP4・WebM は歩行中にスクリーンの面へ描画します。手前に木や端末、アバターがあると、重なった部分だけ映像が隠れます。動画の操作は **E** でシアターを開いて行います。

YouTube は、視界を外したとき、木や端末、ほかのアバターが映像に重なったとき、遠くへ移動して画面が小さくなったときに、同じプレイヤーが左上に移ります。スクリーンが十分に見える位置に戻ると、映像も元の位置に戻ります。視点の変更だけでは一時停止や再同期は行いません。モニターの上に照明の制限を表示し、YouTube の映像や音声は解析せず、時刻と上映状態に応じて照らします。

「個人音量」と「環境音」は自分だけの設定です。スクリーンから離れるほど音が小さくなり、裏側や障害物越しではさらに弱まります。環境音は初期状態ではオフで、オンにすると昼夜で変化する風の音をブラウザで生成します。

### 自分の PC から動画を直接再生する

「PCの動画を選ぶ」で MP4 または WebM を選択するか、シアターの操作パネルに動画をドロップします。ファイル名に空白や日本語を含められます。Windows のファイルパスを URL 欄に貼り付けても、ブラウザからは開けません。

動画はこのタブでのみ再生し、動画やファイル名をサーバーに送りません。ほかの人の上映は続きます。映像内で再生・一時停止・シークができ、空間に戻っても照明と立体音響が連動します。「再生を終了」で共有シアターに戻ります。ページを再読み込みしたときはファイルを選び直してください。

### 自宅 PC の動画を参加者と共有する

1. ホスト側で `frontend/public/media/` に、参加者に共有してよい MP4 または WebM を置きます。ファイル名は半角英数字・ハイフン・アンダースコアの1〜80文字と、小文字の拡張子にします。
2. 例として `movie.mp4` を置いた場合は、シアターの入力欄に `/media/movie.mp4` を貼って上映します。同じサイトの完全な動画 URL も使えます。外部サイトの動画ファイルや PC のファイルパスは指定できません。
3. 各視聴者のブラウザで映像の左右の平均色を毎秒約10回読み取り、照明に反映します。音は向きに応じて左右に移動し、距離や遮蔽物に応じて高音が弱まります。ヘッドホンで違いを確認できます。

このフォルダーは開発環境と VPN 用の構成で配信されます。上映していない動画も、ファイル名を知っていればサイトの利用者が直接再生できます。動画は Git の追跡対象から外し、Docker イメージや `npm run build` の配布物にも含めません。

[YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) を使用します。API キーは不要です。視聴時は埋め込みプレイヤーにサイトのオリジンが送信されます。埋め込み禁止の動画やログインが必要な動画は再生できない場合があります。自動再生がブロックされたら、プレイヤー内の再生ボタンを押してください。同期は通常の録画動画を想定し、ライブ配信や広告中の一致は保証しません。

ブラウザから動画ファイルをアップロードする機能はありません。動画IDまたは自前動画のパス、再生状態、基準時刻、操作の競合を判定する識別子を Redis に保存します。最後の共有操作から6時間で失効し、「上映終了」でも削除されます。フロントとバックエンドはセットで更新してください。

## 知り合いと VPN で遊ぶ

自宅 PC で必要な間だけ起動します。アプリのためにクラウド、独自ドメイン、有料 API を契約する必要はありません。初回ビルドや更新時にはインターネットから依存パッケージとイメージを取得します。電気代・回線費・既存 VPN の利用条件は別途確認してください。

### 初回設定

1. VPN で **招待した相手だけ** が自宅 PC の HTTPS に接続できるようにします。PC のほかのポートへのアクセスは許可しません。ルーターのポート開放や一般公開トンネルは不要です。
2. VPN 内の HTTPS アドレスを決めます。ホスト名を検証し、Host と WebSocket の Upgrade を保ったまま同じ PC の `http://127.0.0.1:8080` に転送できる HTTPS プロキシを使います。転送開始はアプリの起動後です。
3. リポジトリのルートで、次の例の URL を実際の VPN 用アドレスに置き換えて実行します。末尾にスラッシュを付けません。Linux または WSL の Bash、OpenSSL、Docker Engine と Compose v2.24.4 以降を使います。

```sh
bash scripts/private.sh init https://room.example.test
```

表示されるユーザー名 `guest` と一度だけ表示される共通パスワードは安全に保管し、参加者のみに伝えます。URL や Issue に書かないでください。`.private/` にはパスワードのハッシュ、DB 接続情報と Django の秘密鍵が入ります。共有・コミット・削除せず、OS の権限で保護してください。

### 遊ぶとき

```sh
bash scripts/private.sh up
# WSL で Docker Engine を使う場合は、この端末を開いておきます
bash scripts/private.sh wait
```

上記の起動後、VPN 内の HTTPS 転送を始めます。参加者は VPN に接続し、設定した HTTPS アドレスをブラウザで開いて認証します。ページ、3D 素材、API、WebSocket すべてに認証がかかります。VPN 用の起動には必ずこのスクリプトを使ってください。通常の Compose と開発環境には共通パスワードがありません。

既に Tailscale を使っている場合は、[料金プラン](https://tailscale.com/pricing)とアクセス設定を確認し、[Tailscale Serve](https://tailscale.com/kb/1312/serve) を利用できます。証明書を発行すると [端末のドメイン名が公開ログに記録される](https://tailscale.com/kb/1153/enabling-https) ため、個人情報を含めないでください。設定した HTTPS アドレスと端末の完全修飾名を合わせ、ホスト側の別端末で `tailscale serve 8080` を実行します。Funnel は使いません。

### 終了・招待の更新

先に VPN の転送を止めます。上記 Serve の場合は Ctrl+C です。別端末で次を実行します。

```sh
bash scripts/private.sh down
```

DB ボリュームは残ります。パスワードの紛失やメンバーの変更時は、VPN のアクセス権も見直し、`bash scripts/private.sh rotate` で全接続を終了して再発行します。新しいパスワードを共有してから再び `up` します。

## 開発環境

Docker Compose v2.24.4 以降で、リポジトリのルートから実行します。開発用の設定例はそのまま使えます。既存の環境ファイルを上書きしないようにしてください。

```sh
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml up --build -d --wait
docker compose --env-file .env.example -f docker-compose.yml -f compose.dev.yml exec backend python manage.py migrate
```

[localhost:3000](http://localhost:3000/) を開き、Start で入室します。WASD または矢印キーで移動、スペースでジャンプ、マウスで視点変更、Esc でメニューに戻ります。ポインターを固定できないブラウザではドラッグを使います。同じ場所に出現するため、複数人で確認するときは少し離れてください。

- React 19、Three.js、React Three Fiber、Rapier、Vite、Node.js 24 を使用。フロントのソースは /app/src にマウントします。設定・依存の変更後は再ビルドします。
- Python 3.12、Django 5.2、Channels、Daphne を使用。Python コードの変更後は backend を再起動します。
- 「空の設定」で標準・晴れ・曇り・霧を選べます。時刻は端末の時計に従います。Compose はホストの天気 API キーを取り込まず、バックエンドは内部ネットワークに限定します。3D モデル用の Draco デコーダーと案内表示も同じサイトから配信します。
- PostgreSQL 16 は新しい db16 ボリュームを使用します。既存の PostgreSQL 14 のボリュームは保持されます。旧データを移す場合は事前にバックアップし、別の検証環境に論理ダンプを復元して確認してください。
- Redis 8 の HSETEX で参加者ごとの状態と有効期限を同時に設定します。退出時に削除し、ワーカー異常終了時は最終更新から30秒で失効します。接続中は10秒ごとに更新します。各ワーカーが短時間だけ読み取り結果を共有し、初回は全員、以降は変更・退出分を最大毎秒10回配信します。移動データの上限は512バイトです。旧プロトコルとは互換性がないためフロントとバックエンドは同時に切り替えます。

## 検証用の基本構成（招待認証なし）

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

## 当初の開発環境案

- Frontend
    - React
    - React-Bootstrap (UI)
    - TypeScript
    - THREE.js (3D)
    - Cannon.js (物理演算)
