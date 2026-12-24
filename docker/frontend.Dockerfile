# Builds one of the Vite apps from the pnpm workspace, then serves it with nginx.
#   docker build -f docker/frontend.Dockerfile --build-arg APP=web .
#   docker build -f docker/frontend.Dockerfile --build-arg APP=staff .
#   docker build -f docker/frontend.Dockerfile --build-arg APP=site .
FROM node:22-alpine AS build
ARG APP
ARG VITE_API_MODE=demo
ARG VITE_STAFF_URL=http://localhost:5190
ARG VITE_PATIENT_URL=http://localhost:5180
ENV VITE_API_MODE=$VITE_API_MODE VITE_STAFF_URL=$VITE_STAFF_URL VITE_PATIENT_URL=$VITE_PATIENT_URL
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /src
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/web/package.json apps/web/
COPY apps/staff/package.json apps/staff/
COPY apps/site/package.json apps/site/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter "@ilera/${APP}..."
COPY apps/${APP} apps/${APP}
RUN pnpm --filter "@ilera/${APP}" build && mv apps/${APP}/dist /site

FROM nginx:1.27-alpine
ARG APP
COPY docker/nginx-${APP}.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site /usr/share/nginx/html
EXPOSE 80
