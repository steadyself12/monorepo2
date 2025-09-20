# Stage 1: Dependencies
FROM node:20-alpine AS deps
WORKDIR /app
RUN npm install -g pnpm@10
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/common/package.json ./packages/common/
COPY packages/db/package.json ./packages/db/
COPY services/anxiety/package.json ./services/anxiety/
RUN pnpm install --frozen-lockfile

# Stage 2: Build
FROM node:20-alpine AS builder
WORKDIR /app
RUN npm install -g pnpm@10
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages ./packages
COPY --from=deps /app/services/anxiety ./services/anxiety
WORKDIR /app/services/anxiety
RUN pnpm build

# Stage 3: Runtime
FROM node:20-alpine AS runtime
WORKDIR /app
RUN npm install -g pnpm@10
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/services/anxiety/dist ./dist
WORKDIR /app/services/anxiety
EXPOSE 3003
CMD ["node", "dist/main.js"]
