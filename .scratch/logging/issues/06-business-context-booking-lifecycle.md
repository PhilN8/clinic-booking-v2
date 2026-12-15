# 06: Business context — the rest of the booking lifecycle

**What to build:** Apply the accumulator established by the previous ticket to the remaining clinic flows, so that every meaningful request explains itself in one line. Rescheduling, cancellation, admin booking, doctor schedule changes, registration, and sign-in each attach the identifiers that make the outcome legible — which appointment moved where, which schedule window changed, which account was created. Refusals matter as much as successes: a slot rejected as taken, a reschedule refused as forbidden, or a lookup that found nothing should still identify what the request was trying to do. No handler emits a log line of its own; all context lands on the single request event. Verifiable by walking the clinic flows and reading the events.

**Blocked by:** 05: Business context — the accumulator and appointment booking

**Status:** ready-for-agent

- [ ] Reschedule records the original appointment, the new slot, and the resulting appointment
- [ ] Cancellation records the appointment and the reason supplied
- [ ] Admin booking records the admin actor and the patient being booked for
- [ ] Doctor schedule and working-hours changes record the doctor and the affected window
- [ ] Registration and sign-in record the account involved, without recording credentials
- [ ] Refusals — slot taken, forbidden, unauthenticated, not found — identify the intent that was refused
- [ ] No handler in scope writes a log line of its own; each request still produces exactly one event
