# 04: Doctor schedule, working hours & follow-up booking

**What to build:** Give logged-in Doctors a scoped "My Schedule" dashboard and API endpoint for their own appointments, ability to cancel/reschedule appointments assigned to them, self-service working-hours updates, and ability to book future/follow-up appointments for patients.

**Blocked by:** 02: Privacy-safe Guest booking & 7-day window

**Status:** ready-for-agent

- [ ] Doctors have a "My Schedule" view and API endpoint scoped to their linked `doctor_id`
- [ ] Doctors can cancel or reschedule appointments assigned to them (`403` for other doctors' appointments)
- [ ] Doctors can update their own `start_working_hour` and `end_working_hour` (respecting half-hour & ordering constraints)
- [ ] Doctors can book future/follow-up appointments for patients
- [ ] Feature tests verify schedule scoping, cross-doctor `403` isolation, working-hours updates, and follow-up booking
