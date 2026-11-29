# syntax=docker/dockerfile:1.7
# =============================================================================
# Bookstore API — Production Dockerfile
#
# Base image : registry.redhat.io/ubi9/nodejs-22-minimal  (Red Hat UBI 9)
# Pattern    : Multi-stage — builder (compile TS) → runner (distroless-like UBI)
# Non-root   : App runs as uid 1001 (node user shipped in UBI Node.js images)
# Security   : No secrets baked in; all runtime config via env vars / secrets
# =============================================================================

# ── Stage 1: builder ──────────────────────────────────────────────────────────
FROM registry.redhat.io/ubi9/nodejs-22-minimal:latest AS builder

WORKDIR /app

# Copy manifests first for layer-cached dependency install
COPY package*.json ./
COPY tsconfig.json ./

# Install ALL deps (including devDeps needed for tsc)
RUN npm ci --ignore-scripts

# Copy source and compile
COPY src/ ./src/
RUN npx tsc

# ── Stage 2: runner ───────────────────────────────────────────────────────────
FROM registry.redhat.io/ubi9/nodejs-22-minimal:latest AS runner

LABEL org.opencontainers.image.title="bookstore-api" \
      org.opencontainers.image.description="Online eCommerce Bookstore REST API" \
      org.opencontainers.image.source="https://github.com/your-org/capstone-ecommerce"

WORKDIR /app

# Production-only dependencies
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts

# Compiled output from builder stage
COPY --from=builder /app/dist ./dist

# OpenAPI spec (served by Swagger UI at /api-docs)
COPY api/ ./api/

# Data directory for SQLite (dev/local); in production DB_PATH is a mounted volume
# In production PostgreSQL mode this directory is unused
RUN mkdir -p ./data && chown -R 1001:1001 ./data ./dist ./api

# Switch to non-root user (uid 1001 is the default non-root user in UBI images)
USER 1001

# Expose only on localhost inside the container; external binding is done by
# the container runtime / orchestrator (port mapping)
EXPOSE 3000

# Health check: probe the /health endpoint on 127.0.0.1 to avoid binding to
# 0.0.0.0 — the app itself only listens on 127.0.0.1 inside the container
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/health', r => { process.exit(r.statusCode === 200 ? 0 : 1) }).on('error', () => process.exit(1))"

# Runtime environment defaults (override at deploy time via secrets manager)
ENV NODE_ENV=production \
    PORT=3000

CMD ["node", "dist/server.js"]
