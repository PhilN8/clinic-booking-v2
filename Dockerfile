# syntax=docker/dockerfile:1

FROM node:22-alpine AS assets
WORKDIR /src
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci
COPY tsconfig.json vite.config.ts ./
COPY resources/images/ resources/images/
COPY resources/css/ resources/css/
COPY resources/js/ resources/js/
RUN npm run build

FROM golang:1.27-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    go mod download
COPY \
    --exclude=package.json \
    --exclude=package-lock.json \
    --exclude=tsconfig.json \
    --exclude=vite.config.ts \
    --exclude=resources/js \
    --exclude=resources/css \
    --exclude=resources/images \
    . .
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -ldflags="-s -w" -o /out/app .

FROM alpine:3.20
RUN apk add --no-cache ca-certificates && adduser -D -H -u 10001 appuser
WORKDIR /app
COPY --from=builder /out/app /app/app
COPY --from=assets /src/public/build /app/public/build
USER appuser
ENV SERVER_HOST=0.0.0.0
EXPOSE 10000
CMD ["sh", "-c", "exec /app/app serve --host 0.0.0.0 --port \"${PORT:-${SERVER_PORT:-8000}}\""]
