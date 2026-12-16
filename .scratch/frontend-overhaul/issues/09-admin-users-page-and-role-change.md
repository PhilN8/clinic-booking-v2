# 09: Admin users page + role change

**What to build:** Admins manage accounts on a dedicated page with a searchable, role-filterable, paginated users table and a role-change action (admin/doctor/patient) with toast feedback and query refresh. Backed by session-authenticated admin JSON read/update endpoints. The superseded admin role Inertia mutation route is removed and existing tests retargeted.

**Blocked by:** 05 (Admin shell + overview dashboard), 06 (Admin appointments table — reuses table/dialog/pagination primitives)

**Status:** ready-for-agent

- [ ] Admin user list endpoint enforces admin authorization, supports name/email search, role filter, and pagination; role update validates roles
- [ ] Users page has search, role filter, pagination, and loading/empty/error-retry states
- [ ] Role change action shows clear pending/success/error feedback and refreshes the table
- [ ] Superseded admin user-role Inertia route removed; Go feature tests retargeted/extended; frontend tests cover table/filter/role change
- [ ] Work is committed on the branch as a focused commit with this ticket updated
