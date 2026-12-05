FROM node:22-alpine AS assets
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY resources/ resources/
COPY tsconfig.json vite.config.ts ./
RUN npm run build

FROM golang:1.27-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=assets /src/public/build public/build
RUN CGO_ENABLED=0 go build -o /out/app .

FROM alpine:3.20
RUN adduser -D -H -u 10001 appuser
WORKDIR /app
COPY --from=builder /out/app /app/app
COPY --from=assets /src/public/build /app/public/build
USER appuser
EXPOSE 8080
CMD ["/app/app", "serve"]
