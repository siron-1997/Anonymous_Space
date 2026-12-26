FROM node:24-bookworm-slim AS dev
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit && chown -R node:node /app
COPY --chown=node:node . .
USER node
CMD ["npm", "start", "--", "--host", "0.0.0.0"]

FROM dev AS build
RUN npm run build

FROM nginx:stable-alpine
COPY --from=build /app/dist/ /usr/share/nginx/html/
