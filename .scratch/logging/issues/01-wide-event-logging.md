# 01: Wide-event request logging

**What to build:** Replace the app's implicit reliance on the framework's debug-level request line with a single structured "wide event" emitted per HTTP request, carrying request, deployment, user, and business context, while keeping the framework's existing error logging intact.

**Blocked by:** Nothing.

**Status:** ready-for-agent

## Problem Statement

The application has no observability of its own. Its entire runtime logging consists of the framework's built-in request line, which logs at `info` only while `APP_ENV=local` and at `debug` everywhere else, and a single template-scaffold listener that nothing ever dispatches. Consequently:

- In production, the request line is invisible under `LOG_LEVEL=info`, so there is no per-request record at all.
- When a request does get logged, the line carries only method, path, status, and duration. It cannot answer "which patient, which doctor, which appointment, which role" — the questions that actually get asked when a booking misbehaves.
- Handlers that do want to record business outcomes have no supported way to contribute context to a request, so the only alternatives are scattered ad-hoc log calls or silence.
- Log output is unstructured text, so it cannot be filtered or aggregated by field in the hosting platform.

This was surfaced by a persistent `GET /health → 404` appearing in local logs and being mistaken for an application defect. The root cause turned out to be external (see Further Notes), but the episode demonstrated that the app cannot describe its own traffic.

## Solution

After this work, every HTTP request produces exactly one JSON log event at completion, which includes:

- **Request**: method, path, matched route name, status, duration, outcome.
- **Correlation**: request ID, so an event can be tied to the error log line the framework writes for the same request.
- **Deployment**: service name, environment, commit, region — when the hosting platform provides them.
- **Actor**: user ID, role, client IP, user agent, when known.
- **Business context**: whatever the handler chooses to attach (appointment, doctor, patient, slot), which appears on the same single event rather than as separate lines.

Errors (status ≥ 500) are emitted at `error` level; everything else at `info`. The framework's own error log lines continue unchanged, so an exception is still reported with its stack trace.

## User Stories

1. As a developer debugging a production incident, I want one structured event per request, so that I can reconstruct what happened without correlating several log lines.
2. As a developer debugging a production incident, I want the request's status and duration on that event, so that I can find slow and failing endpoints.
3. As a developer investigating a booking failure, I want the event to record which doctor, patient, and appointment were involved, so that I can answer "who was affected" without reproducing the request.
4. As a developer investigating an authorization surprise, I want the event to record the acting user's ID and role, so that I can tell a permission bug from a wrong-account bug.
5. As a developer investigating a route-level defect, I want the matched route name as well as the raw path, so that `POST /api/appointments/17/reschedule` and `POST /api/appointments/42/reschedule` aggregate as one endpoint.
6. As an on-call engineer, I want 5xx responses emitted at `error` level and everything else at `info`, so that alerting can key off a single level and never chase warnings.
7. As an on-call engineer, I want the request ID on my event to match the framework's error log line, so that I can jump from a summary event to the stack trace.
8. As an on-call engineer, I want to know which deployment produced an error, so that I can correlate a regression with the commit that shipped it.
9. As an on-call engineer, I want to know which region and service instance served a request, so that I can spot a single misbehaving instance.
10. As a platform operator, I want log output to be JSON, so that the hosting platform's log viewer can parse and filter by field.
11. As a platform operator, I want exactly one line per request from the application, so that volume and cost stay predictable.
12. As a maintainer, I want handler code to add business context with a single call and no plumbing, so that logging does not leak into business logic.
13. As a maintainer, I want the instrumentation to live in middleware, so that adding a route requires no logging code at all.
14. As a maintainer, I want unknown routes and 404s to be covered too, so that probing traffic and broken links are visible rather than silently dropped.
15. As a maintainer, I want the local development noise from external health probes logged at `debug` only, so that meaningful local output is not buried every thirty seconds.
16. As a maintainer, I want that suppression scoped to a short, documented, explicitly-named path list, so that a future reader understands why it exists before deleting it.
17. As a maintainer, I want to be told, in the repository, which health endpoint is liveness and which is readiness, so that I point the platform at the right one.
18. As a maintainer, I want the application's only unstructured template log call removed, so that the codebase contains no logging patterns we would not accept in review.
19. As a test author, I want to assert the emitted event's contents through a real HTTP request, so that the tests describe observable behaviour rather than middleware internals.
20. As a reviewer, I want the instrumentation covered by a small number of behavioural tests, so that it cannot silently regress to zero events or duplicated ones.

## Implementation Decisions

### Logger and format

- Logging continues to use the framework's channel system. `LOG_CHANNEL` and `LOG_LEVEL` semantics are unchanged; nothing is replaced with a hand-rolled logger.
- `LOG_FORMAT=json` becomes the default in the environment templates, so structured output is what the platform receives.
- The framework logger remains installed as the global `slog` default, so application code keeps logging through `slog` and inherits the configured channels.

### Event schema

One event per request, JSON, with a flat top-level schema. Field names are fixed and shared across every endpoint:

`event` (constant discriminator), `service`, `env`, `commit`, `region`, `method`, `path`, `route`, `status`, `duration_ms`, `outcome`, plus actor fields `user_id`, `user_role`, `ip`, `user_agent` when known, plus whatever business pairs a handler attaches.

`route` is the registered route pattern (falling back to the health path or empty for unmatched requests), never the concrete URL, so cardinality stays bounded. `outcome` is a coarse classification of the status (`ok`, `client_error`, `server_error`) so queries do not need to reimplement status arithmetic.

`request_id` is **not** added by the application: the framework's context-aware handler already attaches it to every record, and duplicating the key would produce invalid JSON with repeated members.

### Emission point

A single middleware is appended to the **global** stack so that it wraps every request that reaches the router, including the catch-all 404 fallback and unmatched paths. The framework's own health route is answered in the kernel before any middleware runs and therefore never appears in these events; it is already `debug`-only and excluded from the problem by design.

Elapsed time is measured from entry to the middleware to the return of the next handler/per-router, so duration excludes response write time — consistent with the framework's own request line.

### Business context

The framework's `log.With` cannot carry handler-added context into a middleware-emitted event: it returns a new context, and the middleware retains its original request after `next` returns. A mutable accumulator is therefore required.

A small application-level `logging` package owns:

- a per-request `Event` value holding collected attributes behind a mutex;
- a `Begin`/middleware entry point that installs a pointer to that `Event` in the request context;
- an `Add(request, key, value...)` function that handlers call, resolving the accumulator from the request context.

Because the accumulator is a **pointer**, any number of context copies deep, a handler's mutation is visible to the middleware when it emits. This mirrors the type shape that encodes the decision:

```go
type Event struct {
    mu    sync.Mutex
    attrs []slog.Attr
}
```

Handlers attach business context at the point where the domain decision is made (booking created, slot rejected, appointment rescheduled), not at the top of the handler. Attaching is optional per endpoint; routes that only read public data add nothing.

### Actor context

Resolving the acting user requires a second, one-line middleware appended **after** session authentication in the web and API groups, since the global stack runs before `auth.Session` and would observe no user. It reads the current user and records ID and role into the same accumulator.

Bearer-token API requests resolve their user inside handlers rather than in middleware; those handlers attach `user_id` themselves when they authenticate. This is a known, documented asymmetry rather than a silent gap.

IP and user agent come from the request object on the global middleware and are recorded for all requests.

### Probe paths

A short, explicitly named set of paths — the local model-runtime discovery endpoints `/health` and `/v1/models` — is logged at `debug` instead of `info`. These belong to an external developer tool that probes `localhost:8000` unconditionally every thirty seconds and is intentionally left enabled (see Further Notes). The list is exact-match, carries a comment explaining its provenance, and is covered by a test.

This is deliberately narrow: it is the only place where the application encodes knowledge of a foreign client, and the comment must state why so it is not deleted as dead code.

### Levels

Only `info` and `error` are used. `status < 500` → `info`; `status >= 500` → `error`. No `warn` usage is introduced, and the framework's existing error reporting is untouched.

Local duplication — the framework's `info` request line plus the wide event — is accepted rather than solved. Suppressing the framework line would require pattern-matching log messages, which is more fragile than one extra line in development.

### Deployment metadata

`RENDER_SERVICE_NAME`, `RENDER_GIT_COMMIT`, and `RENDER_REGION` are read once at startup and carried on the application's service container, because the framework's environment accessor is what reads `.env` and process environment correctly at construction time. Empty values are omitted from the event rather than emitted as empty strings, so local development shows no deployment fields.

The container image build is not changed; no linker flag injection is introduced.

### Health surface

No new health endpoint is added and no existing one is removed. The repository documentation states explicitly that the framework route `/up` is liveness (answered before middleware, no database, always 200) and `/api/healthz` is readiness (checks the database, returns 503 when unavailable), and that the platform health check should point at liveness.

### Dead code

The template-scaffold example event and its listener are removed. The listener is never dispatched and contains the application's only unstructured log call, so it would otherwise be the one counter-example to the conventions this work establishes.

## Testing Decisions

**What makes a good test here:** only externally observable behaviour. A test should send an HTTP request through the real application and assert on the log output that a platform would receive. It must not call middleware internals, inspect unexported state, or assert on Go structs.

**Seam:** one seam, at the highest available point — the HTTP feature test client, with a recording logger injected.

The test client constructs the application from the same options the real binary uses, and the framework's test constructor honours a caller-supplied logger, so the existing entry point can be extended with one helper that installs a JSON handler writing to an in-memory buffer. That handler is wrapped with the framework's context handler so the test observes the same record shape production produces, request ID included. No production code is made test-only, and no second seam is introduced.

**Assertions worth making** (each a behavioural claim, not a schema snapshot):

1. A normal request emits exactly one event, with method, path, route, status, and a non-negative duration.
2. A 5xx response emits at `error`, and a 4xx at `info`.
3. A handler that attaches business context produces that context on the event, on the same single event as the request fields.
4. A session-authenticated request carries the actor's ID and role.
5. The known probe paths emit at `debug`; an arbitrary unknown path still emits at `info`.
6. An unmatched path produces exactly one event — not zero, and not two.

**Prior art:** the existing feature tests in the feature test package — plain `client.Get`/`PostJSON` assertions with `AssertOK`/`AssertJSON`, e.g. the home page Inertia assertion and the API health assertion. The recording-logger helper follows the same shape as the existing shared test entry point rather than introducing a new harness.

**Not tested:** the accumulator's locking, the mutex behaviour, the exact ordering of attributes, or the middleware in isolation. Those are implementation details; the behavioural tests above fail loudly if the accumulator is wired wrong.

## Out of Scope

- Disabling, patching, or working around the external tool that probes `/health` (see Further Notes). It is intentionally left at its default configuration.
- Adding a `/health` route, or any new health endpoint.
- Sentry, OpenTelemetry exporters, tracing providers, or span-level instrumentation. The framework supports them, but concrete need is absent.
- Metrics or Prometheus endpoints.
- Adding wide events for console commands, queued jobs, or scheduled tasks — the framework already tags those contexts with work metadata, and there is no request to correlate against.
- Suppressing or reformatting the framework's own request line outside the probe-path exception.
- Database query logging.
- Changing `LOG_CHANNEL` or the error-reporting path.

## Further Notes

**Why the probe paths are special-cased — do not delete this without reading it.** While this work was scoped, the persistent `GET /health → 404` was traced to OpenCode's built-in vLLM local-model discovery. It probes `http://127.0.0.1:8000/health` and then unconditionally `GET /v1/models` every thirty seconds, from any project on the machine, and never checks the health response status. The behaviour is confirmed in the installed client binary and tracked upstream at `anomalyco/opencode` issue 45172. Local development serves the application on port 8000, so it absorbs the probe.

Two consequences decided the design:

1. Adding a `/health` route would not have helped — the probe fetches `/v1/models` regardless of the health response, so the noise would only move.
2. The behaviour is left enabled because it is the tool's default and disabling it risks breaking unrelated local-model workflows. Therefore the application will keep receiving these probes indefinitely, which is why they are demoted to `debug` rather than removed from consideration.

**Why the framework request line stays.** It cannot be disabled through configuration; supplying a replacement logger only changes its destination, and the only lever is log level. In production it logs at `debug` and is therefore invisible under `LOG_LEVEL=info`, leaving the wide event as the single line per request. In local development both appear, which is accepted.

**Level semantics recap.** `LOG_LEVEL=info` in production hides the framework's request line and shows wide events and errors. Raising `LOG_LEVEL` to `warning` would hide wide events but keep errors — worth remembering before changing it.

## Done when

- [ ] Every request through the router — including unmatched paths and the 404 fallback — emits exactly one JSON wide event at completion
- [ ] The event carries request, correlation, deployment, actor, and handler-attached business context as described
- [ ] Status ≥ 500 emits at `error`; everything else at `info`; the known probe paths emit at `debug`
- [ ] A handler can attach business context with a single call and it appears on that request's event
- [ ] Session-authenticated requests record the actor's ID and role; bearer-token API handlers record their own
- [ ] `LOG_FORMAT=json` is the documented default; `LOG_CHANNEL` and `LOG_LEVEL` still behave as the framework defines
- [ ] Deployment fields appear when the platform provides them and are omitted when empty
- [ ] The repository documents `/up` as liveness and `/api/healthz` as readiness
- [ ] The dead example event and listener are removed
- [ ] The behavioural tests listed above pass, existing tests still pass, and `go vet` is clean
