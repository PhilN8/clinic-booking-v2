# syntax=docker/dockerfile:1

FROM node:22-alpine AS assets
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY resources/js/ resources/js/
COPY resources/css/ resources/css/
COPY resources/images/ resources/images/
COPY tsconfig.json vite.config.ts ./
RUN npm run build

FROM golang:1.27-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY --exclude=resources/js --exclude=resources/css --exclude=resources/images . .
RUN CGO_ENABLED=0 go build -o /out/app .

FROM alpine:3.20
RUN apk add --no-cache ca-certificates && adduser -D -H -u 10001 appuser
WORKDIR /app
COPY --from=builder /out/app /app/app
COPY --from=assets /src/public/build /app/public/build
USER appuser
ENV SERVER_HOST=0.0.0.0
EXPOSE 8000
CMD ["sh", "-c", "SERVER_PORT=\"${PORT:-${SERVER_PORT:-8000}}\" exec /app/app serve"]
