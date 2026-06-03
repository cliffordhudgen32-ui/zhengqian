# Multi-stage build for AutoCash OS
# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json pnpm-lock.yaml* ./
COPY packages/*/package.json ./packages/
RUN corepack enable && pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build packages
RUN pnpm run build

# Stage 2: Production
FROM node:18-alpine AS production

WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup -g 1001 -S autocash && \
    adduser -S autocash -u 1001

# Copy built artifacts
COPY --from=builder --chown=autocash:autocash /app/packages/*/dist ./packages/
COPY --from=builder --chown=autocash:autocash /app/apps/*/dist ./apps/
COPY --from=builder --chown=autocash:autocash /app/node_modules ./node_modules
COPY --from=builder --chown=autocash:autocash /app/package.json ./

# Switch to non-root user
USER autocash

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start application
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "packages/api-server/dist/index.js"]
