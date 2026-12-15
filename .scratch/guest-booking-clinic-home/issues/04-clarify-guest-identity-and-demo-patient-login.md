# 04: Clarify guest identity and demo patient login

**What to build:** Visitors can tell they are using the site as a guest, while signed-in users can identify the active account. Testers can conveniently use the seeded patient account outside production without automatic sign-in or production credential disclosure.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Unauthenticated visitors are explicitly identified as guests
- [x] Signed-in users continue to see their name and role
- [x] Outside production, the login page displays the seeded patient's credentials and offers a button to fill the login form
- [x] The demo login helper is absent in production and never signs a user in automatically
