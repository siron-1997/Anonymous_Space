FROM node:18

# コンテナ側の作業ディレクトリ
WORKDIR /home/node/app

USER root

RUN mkdir -p ./node_modules

RUN chown -R node:node ./

# 依存ライブラリ一覧をコピー
COPY --chown=node:node package*.json ./

RUN npm install

# Reactアプリをコピー
COPY --chown=node:node . ./

USER node

RUN mkdir -p build

RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]