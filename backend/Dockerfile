FROM python:3.8

# コンテナ側の作業ディレクトリ
WORKDIR /code

COPY requirements.txt ./

# 依存pythonライブラリーをインストール
RUN pip install --no-cache-dir -r requirements.txt

# Djangoアプリをコピー
COPY . .

EXPOSE 8000

# サーバーを起動
CMD ["daphne", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]