# 06: Admin appointments table

**What to build:** Admins can browse all appointments on a dedicated page with a server-paginated table. They can search by doctor/patient name, filter by status, doctor, and date range, and change page size (10/25/50). Rows carry readable doctor and patient names, default ordering is newest appointment date/time first across all statuses, and the page shows loading, empty, and error-with-retry states. Backed by a session-authenticated admin JSON read endpoint with strong feature tests.

**Blocked by:** 05 (Admin shell + overview dashboard)

**Status:** ready-for-agent

- [ ] Appointment list endpoint enforces admin authorization, paginates (page, per_page 10/25/50), searches names, filters status/doctor/date range, returns enriched doctor/patient names, and orders newest-first
- [ ] Admin appointments page renders the data table with search, filters, pagination controls, and page-size selector
- [ ] Filter/search/pagination changes issue the expected query parameters and render returned rows
- [ ] Loading, empty, and error-with-retry states are handled
- [ ] Go feature tests cover auth, pagination, filters, enrichment, ordering; frontend tests cover table interactions and states
- [ ] Work is committed on the branch as a focused commit with this ticket updated
