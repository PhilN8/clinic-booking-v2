# 02: Prefactor — remove the dead example listener and document the health surface

**What to build:** Clear the ground before instrumentation lands. The template scaffold's example event and its listener are removed — nothing dispatches the event, and the listener holds the application's only unstructured log call, so it would contradict the conventions the following tickets establish. The repository documentation is corrected to state plainly that the framework health route is liveness (answered before middleware, no database, always 200) and that the database-backed API health endpoint is readiness (returns 503 when the database is unavailable), and that the hosting platform's health check should point at liveness. No runtime behaviour changes; the app builds and the full suite passes exactly as before.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The example event and its listener are gone, and the listener is no longer registered
- [ ] The repository documentation names which health endpoint is liveness and which is readiness, and which one the platform should check
- [ ] No other code references the removed symbols
- [ ] Existing tests pass and `go vet` is clean; the diff contains no logging behaviour change
