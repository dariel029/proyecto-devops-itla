# Imagen de producción ligera
FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache sqlite-libs libstdc++ libgcc \
    && apk add --no-cache --virtual .build-deps python3 make g++
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --build-from-source=sqlite3 \
    && apk del .build-deps
COPY src ./src
COPY public ./public
RUN mkdir -p /app/data && chown -R node:node /app
ENV NODE_ENV=production
ENV DB_PATH=/app/data/tareas.db
ENV PORT=3000
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
