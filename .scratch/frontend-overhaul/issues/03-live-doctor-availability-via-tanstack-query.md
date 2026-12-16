# 03: Live doctor availability via TanStack Query

**What to build:** Doctor availability loads live over JSON instead of full-page reloads. A session-aware availability endpoint returns slots for a doctor/date using the right booking window (guest 7 days, patient 30, admin 30). The frontend gets its TanStack Query foundation (query client provider, typed fetch client with JSON/CSRF handling and normalized errors, sensible defaults, dev-only DevTools), and the doctor page fetches slots when the date changes without leaving the page, syncs the selected date to `?date=`, and shows loading, empty, and error-with-retry states.

**Blocked by:** 02 (Searchable doctor directory + frontend test harness)

**Status:** done

- [x] Availability JSON endpoint returns slots and structured errors and enforces guest/patient/admin booking windows
- [x] TanStack Query is configured once with defaults and dev-only DevTools; typed fetch client handles JSON headers, CSRF, and normalized API errors
- [x] Changing the date on the doctor page loads availability via TanStack Query without a full-page reload and keeps `?date=` in sync
- [x] Slot grid shows loading, empty, and error-with-retry states
- [x] Go feature tests cover availability windows/errors; frontend tests cover date-driven fetching and states
- [x] Work is committed on the branch as a focused commit with this ticket updated
