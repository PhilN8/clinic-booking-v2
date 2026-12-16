# 08: Admin doctors page + create/edit dialogs

**What to build:** Admins manage doctors on a dedicated searchable, paginated page. They can search by name and create or edit doctors through dialogs with working-hours validation feedback. Mutations use session-authenticated admin JSON endpoints with toasts and query invalidation. Superseded admin doctor Inertia mutation routes are removed and existing tests retargeted.

**Blocked by:** 05 (Admin shell + overview dashboard), 06 (Admin appointments table — reuses table/dialog/pagination primitives)

**Status:** done

- [x] Admin doctor list endpoint supports search and pagination with admin authorization; JSON create/update mutations handle validation and conflicts
- [x] Doctors page has search, pagination, and loading/empty/error-retry states
- [x] Create and edit dialogs capture name, email, working hours, and create-user option with field validation feedback
- [x] Toasts report success/errors and queries refresh after mutation
- [x] Superseded admin doctor Inertia mutation routes removed; Go feature tests retargeted/extended; frontend tests cover dialogs/table
- [x] Work is committed on the branch as a focused commit with this ticket updated
