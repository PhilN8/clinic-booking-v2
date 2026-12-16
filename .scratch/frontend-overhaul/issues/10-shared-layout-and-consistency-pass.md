# 10: Shared layout + consistency pass on remaining pages

**What to build:** The shared layout gains a responsive header with mobile navigation and consistent active-link/toast styling, and the remaining pages — patient appointments, patient detail appointments, doctor schedule, auth, and error pages — adopt the shared primitives and visual language without changing their behavior.

**Blocked by:** 04 (Guest booking flow), 07 (Admin appointment actions), 08 (Admin doctors page), 09 (Admin users page)

**Status:** ready-for-agent

- [ ] Shared layout has a responsive header/mobile navigation and consistent active link and flash/toast presentation
- [ ] Patient appointments, patient detail appointments, doctor schedule, auth, and error pages use shared primitives and match the updated visual language
- [ ] Existing behavior is unchanged and all existing Go feature tests pass
- [ ] Frontend consistency smoke tests cover the layout navigation where useful
- [ ] Work is committed on the branch as a focused commit with this ticket updated
