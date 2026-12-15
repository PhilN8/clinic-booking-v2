# 04: Actor context on every event

**What to build:** A request event says who made it. Session-authenticated requests record the acting user's identifier and role. Every event records the client's IP address and user agent. Requests with no authenticated user carry no actor fields at all, rather than empty strings that would confuse aggregation. Bearer-token API requests resolve their user inside their handlers rather than in middleware, so those handlers attach the user identifier themselves when they authenticate — the asymmetry is deliberate and documented, not a silent gap. Verifiable by signing in and reading the single event the request produced.

**Blocked by:** 03: One JSON event per request

**Status:** ready-for-agent

- [ ] Session-authenticated requests record the acting user's identifier and role on their event
- [ ] Every event records the client IP and user agent
- [ ] Bearer-token API requests that authenticate in the handler record the user identifier from that handler
- [ ] Anonymous requests omit actor fields rather than emitting empty values
- [ ] The middleware responsible for the authenticated user runs after session authentication, so it observes the user the router resolved
