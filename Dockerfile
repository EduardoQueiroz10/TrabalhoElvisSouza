# TasKids em um contêiner só: o site (React) é construído numa etapa e a API (Node) o entrega na porta 3000.
# Etapa 1: construir o site
FROM node:22-alpine AS site
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Etapa 2: imagem final, só com a API e o site pronto
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/taskids.db
WORKDIR /app
COPY backend/ ./backend/
COPY --from=site /app/frontend/dist ./frontend/dist
# O banco SQLite fica em /data, que deve ser um volume (veja o docker-compose.yml): sem ele, as contas somem ao recriar o contêiner.
RUN mkdir -p /data && chown -R node:node /data /app
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://localhost:3000/api/saude').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "--no-warnings", "backend/src/server.js"]
