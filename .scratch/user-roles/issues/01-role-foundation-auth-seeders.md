# 01: Role foundation, auth (Web + API), and seeders

**What to build:** Add `admin`, `doctor`, and `patient` user roles (`users.role`), nullable unique `user_id` links on `doctors` and `patients`, seeded default accounts (Admin, Doctor accounts linked to seeded doctors, and a demo Patient), Inertia web login/register/logout with shared auth props, and Bearer API token auth. Public registration creates `patient` accounts with an automatically linked patient record.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `users` table has `role` (`admin`, `doctor`, `patient`, default `patient`) and `api_token` (nullable unique hash)
- [ ] `doctors` and `patients` tables have nullable unique `user_id` FKs to `users(id)`
- [ ] Seeders provision a default Admin, Doctor users linked to seeded doctors, and a demo Patient
- [ ] Web login, patient registration, and logout work via Inertia + session auth, sharing `auth.user` (with role, `doctor_id`, `patient_id`)
- [ ] API token auth endpoints (`POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`) and Bearer request guard work
- [ ] Feature tests verify registration, login, logout, shared props, and Bearer token auth
