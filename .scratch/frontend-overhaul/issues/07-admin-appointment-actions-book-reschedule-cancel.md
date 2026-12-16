# 07: Admin appointment actions: book, reschedule, cancel

**What to build:** Admins can act on appointments from the appointments page through accessible modal dialogs. Booking and rescheduling pick a doctor, patient (booking only), date, and a real open slot fetched from the availability endpoint using the admin 30-day window; cancelling accepts an optional reason. Mutations hit session-authenticated admin JSON endpoints, show pending states and toasts, and refresh the affected queries. The superseded admin booking Inertia route is removed and existing tests retargeted.

**Blocked by:** 06 (Admin appointments table)

**Status:** ready-for-agent

- [ ] Admin JSON endpoints book, reschedule, and cancel appointments with consistent validation/domain errors and authorization
- [ ] Book and reschedule dialogs use native dialog behavior with labelled controls and load selectable slots from the availability endpoint (admin 30-day window)
- [ ] Cancel dialog accepts an optional reason; all dialogs prevent duplicate submits and close on success
- [ ] Success and failure surface via toasts; table and related queries refresh after mutations
- [ ] Superseded admin booking Inertia route removed; patient/doctor cancel/reschedule Inertia routes preserved
- [ ] Go feature tests cover mutations/auth/errors and frontend tests cover dialogs and mutation feedback
- [ ] Work is committed on the branch as a focused commit with this ticket updated
