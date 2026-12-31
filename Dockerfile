FROM node:24-slim
WORKDIR /app
RUN mkdir -p /data/uploads && chown -R node:node /app /data
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY --chown=node:node . .
ENV NODE_ENV=production UPLOADS_DIR=/data/uploads
EXPOSE 3000
# The first start builds the site, because pages are pre-rendered from the live database.
# Later starts (server reboot, crash) reuse that build. A new version is a new container.
HEALTHCHECK --interval=10s --timeout=5s --start-period=240s --retries=6 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["sh", "-c", "npm run db:migrate && { [ -f .next/BUILD_ID ] || npm run build; } && exec node node_modules/next/dist/bin/next start --port 3000"]
