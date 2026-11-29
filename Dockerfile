FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json server.js ./
COPY src ./src
COPY public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "server.js"]
