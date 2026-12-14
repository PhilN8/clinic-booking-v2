# 06: OpenAPI spec sync & final PR verification

**What to build:** Update the OpenAPI specification and `/docs` to reflect Bearer auth, auth endpoints, and all role-scoped/admin/doctor endpoints, then run full-suite verification and prepare the PR on `feat/user-roles`.

**Blocked by:** 03: Registered Patient dashboard, self-service, 30-day window & email notifications, 04: Doctor schedule, working hours & follow-up booking, 05: Admin doctor management, global appointments & user role management

**Status:** ready-for-agent

- [ ] OpenAPI spec and `/docs` reflect Bearer auth and all new/updated API routes
- [ ] `go test ./...`, `go vet ./...`, `npm run types:check`, `npm run check`, and `npm run build` all pass
- [ ] Changes are committed cleanly on `feat/user-roles` and pushed / PR opened
