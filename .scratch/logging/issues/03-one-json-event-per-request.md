# 03: One JSON event per request

**What to build:** Every HTTP request that reaches the router writes exactly one structured JSON log line when it completes, and that is the only per-request line the application itself produces. The line records the method, the request path, the matched route pattern (so requests to different IDs aggregate as one endpoint), the response status, the elapsed duration, and a coarse outcome classification. It covers unmatched paths and the catch-all not-found handler as well as real routes. Severity follows the status: 500 and above log at error, everything else at info. The two paths that an external local tool probes unconditionally are logged at debug instead of info, keeping development output free of the every-thirty-seconds noise, and the reason is recorded in a comment beside that list. JSON becomes the default log format in the environment templates so the hosting platform can parse and filter by field. This is the tracer bullet: it cuts through middleware registration, configuration defaults, and the test seam in one verifiable change.

**Blocked by:** 02: Prefactor — remove the dead example listener and document the health surface

**Status:** ready-for-agent

- [ ] Every request reaching the router — matched, unmatched, and the catch-all not-found handler — writes exactly one event per request, never zero and never two
- [ ] The event carries method, path, matched route pattern, status, duration, and outcome
- [ ] Status 500 and above logs at error; all other statuses log at info; no other severity is introduced
- [ ] The documented discovery paths log at debug, with an adjacent comment recording why they are special-cased
- [ ] An arbitrary unknown path still logs at info
- [ ] JSON is the default log format in the environment templates, and the existing channel and level configuration still behaves as the framework defines
- [ ] The test seam records emitted events through a real HTTP request, using the same record shape production produces, without adding test-only branches to production code
