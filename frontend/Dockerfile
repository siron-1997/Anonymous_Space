FROM node:18

# コンテナ側の作業ディレクトリ
WORKDIR /usr/src/app

USER root

RUN mkdir -p ./node_modules

RUN chown -R node:node ./

# 依存ライブラリ一覧をコピー
COPY package*.json ./

RUN npm install

# Reactアプリをコピー
COPY --chown=node:node . .

RUN mkdir -p build

RUN npm run build

USER node

EXPOSE 3000

CMD ["npm", "run", "start"]