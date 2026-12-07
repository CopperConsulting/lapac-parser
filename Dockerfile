# lapac-parser — container image
# Works with Docker and Podman alike; the same Dockerfile serves both.
# No secrets, keys, or credentials are used or baked into this image.

# ---- Build stage: install dev dependencies and compile TypeScript ----
FROM node:20 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- Final stage: minimal runtime, production dependencies only ----
FROM node:20-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
CMD ["npm", "start"]
