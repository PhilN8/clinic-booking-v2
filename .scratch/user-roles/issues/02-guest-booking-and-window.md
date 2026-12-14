# 02: Privacy-safe Guest booking & 7-day window

**What to build:** Remove the global patient list from public web pages and API responses, allow unauthenticated guests to book appointments by entering their name directly (creating a guest patient row with `user_id = NULL`), cap guest bookings at 7 days in advance, and block unauthenticated access to patient appointment history, cancel, and reschedule endpoints.

**Blocked by:** 01: Role foundation, auth (Web + API), and seeders

**Status:** ready-for-agent

- [ ] Public index/doctor pages and API responses no longer expose a list of all patients
- [ ] Guests can book an appointment by entering their name (and optional email/phone if desired, or name) without an account
- [ ] Guest bookings are capped at 7 days ahead (clinic timezone), returning a clear validation/API error beyond 7 days
- [ ] Unauthenticated requests to `/patients/{id}/appointments`, cancel, and reschedule are rejected (`401` on API, login redirect on Web)
- [ ] Feature tests verify guest booking, 7-day cap, patient privacy, and unauthenticated blocks
