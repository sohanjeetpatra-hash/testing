FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Next compiles rewrites() into the build output, so the backend URL must be
# present at build time (Render/compose pass env vars as build args).
ARG BACKEND_URL=http://backend:4000
ENV BACKEND_URL=$BACKEND_URL
RUN npm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
# Read by next.config.mjs's rewrites() at container start — set this to the
# backend's reachable URL (e.g. its internal Docker/Render address).
ENV BACKEND_URL=http://backend:4000
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY next.config.mjs ./
EXPOSE 3000
CMD ["npm", "run", "start"]
