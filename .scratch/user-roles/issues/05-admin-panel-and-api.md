# 05: Admin doctor management, global appointments & user role management

**What to build:** Give Admins a management panel and API endpoints to create and edit doctors (including creating/linking their `doctor` user account), view all appointments across all doctors and patients, book/cancel/reschedule any appointment, and list/update user roles.

**Blocked by:** 02: Privacy-safe Guest booking & 7-day window

**Status:** ready-for-agent

- [ ] Admins can create and edit doctors (including provisioning or linking a `doctor` user account)
- [ ] Admins can view all appointments across all doctors and patients
- [ ] Admins can book, cancel, or reschedule any appointment on behalf of any patient/doctor
- [ ] Admins can list users and update user roles
- [ ] Non-admin users receive `403` on all admin endpoints and pages
- [ ] Feature tests verify all admin capabilities and non-admin `403` enforcement
