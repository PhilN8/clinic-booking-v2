# 05: Admin shell + overview dashboard

**What to build:** The admin area becomes a real dashboard with a persistent sidebar on desktop and collapsible mobile navigation, split into separate pages for overview, appointments, doctors, and users. The overview at `/admin` shows key metrics, a hand-rolled 14-day booking trend, today's schedule with readable doctor/patient names, and quick entry points to book an appointment or add a doctor. Metrics, trend, and today's schedule come from a session-authenticated admin JSON endpoint with feature tests.

**Blocked by:** 03 (Live doctor availability via TanStack Query)

**Status:** done

- [x] Admin overview JSON endpoint returns metrics, 14-day booking trend, and today's schedule with readable names, enforcing admin authorization
- [x] Admin pages live at separate routes with a shared sidebar layout on desktop and collapsible navigation on mobile
- [x] Overview shows metric cards, a hand-rolled 14-day booking trend with no chart dependency, today's schedule, and quick-action entry points
- [x] Loading, empty, and error-with-retry states are present for overview queries
- [x] Go feature tests cover overview data and authorization; frontend tests cover overview rendering and states
- [x] Work is committed on the branch as a focused commit with this ticket updated
