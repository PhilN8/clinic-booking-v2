# 05: Business context — the accumulator and appointment booking

**What to build:** Handlers can explain their events. A small application-level logging package owns a per-request accumulator installed by the request middleware, plus a single-call entry point handlers use to attach key/value context. Because the accumulator is shared by reference, anything a handler attaches after the middleware has begun the event is still visible when that middleware emits it at completion — the framework's own context helper returns a new context and cannot do this. Appointment booking is wired as the reference implementation: its event records which doctor, which patient, and the identifier of the appointment that was created, so a single line answers "who booked what with whom" without reproducing the request. Routes that attach nothing still emit a complete event.

**Blocked by:** 03: One JSON event per request

**Status:** ready-for-agent

- [ ] A handler attaches business context with one call, and it appears on that request's single event alongside the request fields
- [ ] Context attached after the event begins is visible at emission, including across nested handler and action calls
- [ ] Booking an appointment records the doctor, the patient, and the created appointment identifier
- [ ] Rejected bookings record enough context to identify the intent that was refused
- [ ] Routes that attach no business context still emit a valid, complete event
- [ ] Concurrency safety is demonstrated by the behavioural tests rather than asserted on internals
