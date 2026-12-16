FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm ci --omit=dev
COPY server/ ./
RUN mkdir -p /app/server/uploads && chown -R node:node /app/server
USER node
EXPOSE 3000
CMD ["node", "server.js"]
