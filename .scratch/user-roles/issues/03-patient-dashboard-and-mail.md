# 03: Registered Patient dashboard, self-service, 30-day window & email notifications

**What to build:** Give registered Patients pre-filled booking details, a 30-day advance booking window, a personal "My Appointments" dashboard (upcoming & past), self-service cancel & reschedule scoped strictly to their own appointments, and queued email notifications on booking, cancellation, and reschedule.

**Blocked by:** 02: Privacy-safe Guest booking & 7-day window

**Status:** ready-for-agent

- [ ] Registered Patients see pre-filled details on the booking form and can book up to 30 days ahead
- [ ] Registered Patients have a "My Appointments" page and API endpoint showing their upcoming and past appointments
- [ ] Registered Patients can cancel and reschedule only their own appointments (`403` on other patients' appointments)
- [ ] Queued mail notifications are dispatched on booking, cancellation, and reschedule for registered patients
- [ ] Feature tests verify 30-day window, ownership isolation (`403`), self-service cancel/reschedule, and queued mail assertions
