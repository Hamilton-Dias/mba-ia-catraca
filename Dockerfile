# syntax=docker/dockerfile:1
# Catraca — imagem única da aplicação (Node.js 22 LTS).
# O segredo opcional "npm_ca" só existe para builds atrás de proxy TLS corporativo;
# num ambiente comum ele fica vazio e é ignorado.

FROM node:22-alpine AS deps-dev
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npm_ca,required=false \
    if [ -s /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca npm_config_cafile=/run/secrets/npm_ca; fi; \
    npm ci --no-audit --no-fund

FROM node:22-alpine AS deps-prod
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npm_ca,required=false \
    if [ -s /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca npm_config_cafile=/run/secrets/npm_ca; fi; \
    npm ci --omit=dev --no-audit --no-fund

# Gates: lint + testes (unitários e integração com Postgres)
FROM node:22-alpine AS gates
WORKDIR /app
ENV TZ=America/Sao_Paulo NODE_ENV=test
COPY --from=deps-dev /app/node_modules ./node_modules
COPY . .
CMD ["sh", "-c", "npm run lint && npm test"]

# Aplicação
FROM node:22-alpine AS app
WORKDIR /app
ENV TZ=America/Sao_Paulo NODE_ENV=production
COPY --from=deps-prod /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
