# 02: Searchable doctor directory + frontend test harness

**What to build:** Visitors can search doctors by name instantly on the directory page. The filter updates as they type, syncs to `?q=` in the URL so refresh/back/sharing keeps it, offers a clear action, and shows a helpful empty state with a clear-search button when nothing matches. This slice also establishes the frontend test setup (test runner script, Testing Library + jsdom, CI step) and the working `@/` path alias used by new frontend code.

**Blocked by:** 01 (Clean toolchain baseline)

**Status:** ready-for-agent

- [ ] Doctor directory filters cards instantly by name as the visitor types
- [ ] Search query syncs to `?q=` using Inertia replace semantics with state and scroll preserved
- [ ] Empty state explains no matches and offers a one-click clear-search action
- [ ] `@/` path alias resolves in Vite and TypeScript
- [ ] Frontend test runner script and CI test step are wired with Testing Library and jsdom
- [ ] Directory search, URL sync, and empty-state behavior are covered by frontend tests
- [ ] Work is committed on the branch as a focused commit with this ticket updated
