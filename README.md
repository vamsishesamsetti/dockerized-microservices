# dockerized-microservices

Three small Node.js microservices behind an NGINX gateway, all running together with Docker Compose. Demonstrates service-to-service auth, async messaging via Redis Pub/Sub, and a smoke-tested CI pipeline.

## Architecture

```
                 ┌────────────────────────────────┐
                 │  client (browser / curl / k6)  │
                 └───────────────┬────────────────┘
                                 │  HTTP :8080
                 ┌───────────────▼───────────────┐
                 │   NGINX gateway (reverse      │
                 │   proxy, path-based routing)  │
                 └───┬──────────┬───────────┬────┘
                     │          │           │
        /api/auth/*  │  /api/jobs/*  │  /api/notifications/*
                     ▼          ▼           ▼
                ┌────────┐  ┌────────┐  ┌─────────────┐
                │  auth  │  │  jobs  │  │ notifications│
                │  :3001 │  │  :3002 │──┤   :3003     │
                └────────┘  └───┬────┘  └──────┬──────┘
                                │              │
                                │   pub/sub    │
                                └────►  Redis  ◄────┐
                                       :6379        │
                                                    │
                            jobs verifies tokens by calling auth /verify
                            jobs publishes events; notifications subscribes
```

## Services

| Service        | Port | Responsibility                                   |
|----------------|------|--------------------------------------------------|
| gateway        | 8080 | NGINX reverse proxy, path-based routing          |
| auth           | 3001 | Signup/login/verify, JWT issuance                |
| jobs           | 3002 | CRUD jobs, publishes events to Redis             |
| notifications  | 3003 | Subscribes to Redis events, logs / would dispatch|
| cache          | 6379 | Redis (event bus + future caching layer)         |

## Quick start

```bash
docker compose up --build
# Stack on http://localhost:8080
```

Try it:

```bash
curl -X POST http://localhost:8080/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"v@x.io","password":"strong-pass-123"}'
# => { "token": "...", "user": { "email": "v@x.io" } }

TOKEN=...   # paste the token

curl -X POST http://localhost:8080/api/jobs/ \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Apply at Stripe"}'

curl http://localhost:8080/api/notifications/events
```

## CI

`.github/workflows/ci.yml` builds each service in a matrix, then `docker compose up`s the whole stack and smoke tests every health endpoint. Failures dump compose logs.

## Roadmap / TODO

- [ ] Replace in-memory stores with Postgres (auth) and per-service DBs
- [ ] Add Prisma migrations to `auth` and `jobs`
- [ ] Move JWT verification into a shared `@org/auth-middleware` workspace package
- [ ] Add structured logging (pino) with correlation IDs propagated across services
- [ ] Add OpenTelemetry traces (auto-instrument Express + ioredis + fetch)
- [ ] Add Prometheus `/metrics` endpoint on each service + a Grafana docker-compose profile
- [ ] Replace Redis Pub/Sub with NATS or Kafka for durable events
- [ ] Add a Helm chart in `helm/` deploying to a kind cluster (links to Project 9)
- [ ] Add `service_a → service_b` retry + circuit breaker (e.g., undici with retries)
- [ ] Add k6 load test scenario simulating 100 RPS across all services
- [ ] Add SBOM generation (`syft`) + Trivy scans to CI for each image
- [ ] Add a tiny React frontend in `web/` consuming the gateway
- [ ] Add `make` targets (`make up`, `make logs`, `make smoke`)
- [ ] Write `ARCHITECTURE.md` with sequence diagrams for each request flow

## Why this project on a Cloud/DevOps resume

- Multi-service orchestration with Docker Compose
- Reverse proxy / API gateway patterns
- Service-to-service authentication (token verification across services)
- Async messaging via pub/sub
- Health checks and dependency ordering in compose
- Full CI that actually boots the stack and probes endpoints

## License

MIT


---

## Author

**Vamsi Shesamsetti** — Full-Stack Developer · Cloud Engineer · M.S. CS @ FAU (May 2026)

🌐 [vamsishesamsetti.dev](https://vamsishesamsetti.dev) · 💼 [LinkedIn](https://linkedin.com/in/vamsishesamsetti) · 🐙 [GitHub](https://github.com/vamsishesamsetti) · ✉️ shesamsettivamsi11@gmail.com
