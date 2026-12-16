# Frontend overhaul: admin dashboard, TanStack Query, searchable doctors, and guest booking

**Status:** ready-for-agent
**Branch:** `feat/frontend-overhaul`

## Problem Statement

The backend of the clinic booking app is in good shape, but the frontend and UI/UX lag behind it. The admin page stacks every dataset — doctors, users, appointment booking, and the full appointment history — into one long single-column page with unpaginated, unsearchable tables and inline forms, so finding and acting on a record is slow and the page does not read as a dashboard. Public doctor discovery has no search, so visitors must scan the whole directory. Guest booking asks for personal details in one long inline block beneath the slot grid with weak grouping, no review step, and a full-page reload for date changes, which makes keying in details error-prone, especially on mobile. Every page re-implements its own buttons, inputs, tables, cards, and layout tweaks, and the frontend has no server-state layer (TanStack Query), no shared API fetching/error handling, no reusable primitives, no frontend tests, and a failing formatting check — so each change is slower and more inconsistent than it should be.

## Solution

Keep Inertia as the page router and auth shell, and introduce TanStack Query as the server-state layer for dynamic data and mutations fed by session-authenticated JSON endpoints. Turn the admin area into a real dashboard with a persistent sidebar and separate pages for an overview, appointments, doctors, and users; each table becomes server-paginated, searchable, and filterable, with dialogs and toasts for creating, editing, cancelling, rescheduling, and changing roles. Make the public doctor directory searchable with an instant, URL-synced filter and a helpful empty state. Restructure guest booking on the doctor page into a clear pick-a-slot → enter-details → review-and-confirm flow with inline validation, a persistent booking summary, live slot fetching without full page reloads, and an inline confirmation panel after booking. Establish shared layout, UI primitives, a typed fetch client, a `@/` path alias, and a frontend test setup with CI gates, and finish with a `ui-craft` critique/polish pass. During the same branch, upgrade the framework to Laravel for Go `v0.4.0` and remove deprecated React `FormEvent` usage.

## User Stories

1. As a clinic visitor, I want to search doctors by name on the doctor directory, so that I can find the doctor I want without scanning every card.
2. As a clinic visitor, I want doctor search results to update instantly as I type, so that filtering feels responsive and does not require a page load.
3. As a clinic visitor, I want my doctor search query kept in the URL, so that refreshing, sharing the link, or navigating back preserves my search.
4. As a clinic visitor, I want a clear empty state with a clear-search action when no doctor matches, so that I know the search worked and can recover in one click.
5. As a clinic visitor, I want the doctor directory to stay accurate and consistent with the rest of the site's styling, so that I trust the clinic's booking experience.
6. As a guest visitor, I want to choose a doctor appointment date and see live available slots without a full-page reload, so that browsing times feels fast and keeps my place on the page.
7. As a guest visitor, I want the selected date reflected in the URL, so that refreshing or sharing the doctor page opens the same date's availability.
8. As a guest visitor, I want clear loading, empty, and error states while availability loads or fails, so that I understand what is happening and can retry.
9. As a guest visitor, I want to pick a slot, then enter my details in a focused step, so that keying in my name and contact details is simple and not tangled with the slot grid.
10. As a guest visitor, I want my selected doctor, date, and time summarized persistently while I enter details, so that I can confirm I am booking the right slot before submitting.
11. As a guest visitor, I want clear inline validation on each field with helpful messages, so that I can fix mistakes without guessing which field is wrong.
12. As a guest visitor, I want to be told plainly that I must provide an email address or a phone number (at least one), so that I do not get stuck wondering why submit is blocked.
13. As a guest visitor, I want a review-and-confirm summary before the booking is sent, so that I can double-check my details and slot before committing.
14. As a guest visitor, I want a visible pending state while my booking is submitted, so that I do not submit duplicates by clicking twice.
15. As a guest visitor, I want an inline confirmation panel showing my booking details after a successful booking, so that I know it worked without being bounced to another page.
16. As a guest visitor, I want to be able to book another appointment from the confirmation panel, so that I can book for another slot or person easily.
17. As a guest visitor, I want the slot I just booked to disappear from availability after booking, so that I do not try to book it again.
18. As a guest visitor, I want booking errors (slot taken, too soon, outside hours, validation) shown clearly and mapped to the right place, so that I can resolve them without losing my details.
19. As a guest visitor on a phone, I want the booking flow to be touch-friendly and readable on a small screen, so that I can complete a booking one-handed.
20. As a signed-in patient, I want the same polished booking flow with my account identity shown instead of guest contact fields, so that booking under my account is fast and clear.
21. As a signed-in patient, I want my appointment management pages to share the new layout and visual primitives, so that the app feels consistent wherever I go.
22. As a clinic admin, I want a dedicated admin dashboard overview with key metrics at a glance, so that I can quickly understand today's load and recent activity.
23. As a clinic admin, I want the overview to show today's schedule with quick actions, so that I can act on today's appointments immediately.
24. As a clinic admin, I want the overview to show a booking trend for the next 14 days without requiring a heavy chart library, so that I can spot busy and quiet periods.
25. As a clinic admin, I want quick actions to book an appointment or add a doctor from the overview, so that common tasks are one click away.
26. As a clinic admin, I want the admin area split into separate pages for overview, appointments, doctors, and users with a persistent sidebar, so that each page is focused and easy to deep-link.
27. As a clinic admin on mobile, I want the admin navigation to collapse into a usable mobile menu, so that I can manage the clinic from a small screen.
28. As a clinic admin, I want the appointments table paginated server-side with page-size choices, so that large appointment histories stay fast and readable.
29. As a clinic admin, I want to search appointments by patient or doctor name, so that I can find a specific appointment quickly.
30. As a clinic admin, I want to filter appointments by status, doctor, and date range, so that I can focus on upcoming, cancelled, or a doctor's appointments.
31. As a clinic admin, I want appointment rows to show readable doctor and patient names, so that I do not have to cross-reference raw IDs.
32. As a clinic admin, I want to book an appointment from a dialog with doctor, patient, date, and selectable open slots, so that I can schedule accurately without typing times blind.
33. As a clinic admin, I want to reschedule an appointment from a dialog using real open slots for the chosen doctor and date, so that I can move it to a valid time in one step.
34. As a clinic admin, I want to cancel an appointment from a dialog with an optional reason, so that the cancellation is intentional and recorded.
35. As a clinic admin, I want the doctors table searchable and paginated, so that finding and editing a doctor is quick.
36. As a clinic admin, I want create-doctor and edit-doctor dialogs with validation feedback, so that I can manage the doctor roster without scrolling inline forms.
37. As a clinic admin, I want the users table searchable and filterable by role, so that I can locate accounts and adjust their roles.
38. As a clinic admin, I want to change a user's role from the users page with clear feedback, so that permissions can be maintained easily.
39. As a clinic admin, I want toasts confirming successful mutations and surfacing errors, so that I know the outcome of every action.
40. As a clinic admin, I want tables to refresh automatically after a mutation, so that I see the new state without reloading the page.
41. As a clinic admin, I want loading, empty, and error states with retry for every table and query, so that the dashboard is robust when data is slow or unavailable.
42. As a clinic admin, I want dialogs to use accessible native dialog behavior with keyboard focus, Escape to close, and labelled controls, so that I can use the admin area with keyboard or assistive tech.
43. As a clinic doctor or patient, I want existing schedule, availability, cancel, and reschedule behavior to keep working with the new visual primitives, so that the redesign causes no regressions.
44. As a signed-in or guest user, I want auth and error pages to match the shared layout and primitives, so that there are no orphan pages that look unfinished.
45. As a developer, I want a working `@/` path alias in Vite and TypeScript, so that imports are clean and predictable.
46. As a developer, I want a typed fetch client that attaches JSON and CSRF headers and normalizes success and error responses, so that all TanStack Query calls handle auth, validation, and API errors consistently.
47. As a developer, I want shared UI primitives for buttons, inputs, fields, selects, dialogs, tables, badges, cards, empty/error states, search inputs, pagination, and toasts, so that new pages are composed quickly without re-styling Tailwind classes each time.
48. As a developer, I want TanStack Query configured once with sensible defaults and dev-only devtools, so that caching, retries, and invalidation behave predictably.
49. As a developer, I want TanStack Query mutations for admin actions that invalidate related queries on success, so that UI data stays fresh.
50. As a developer, I want frontend unit/integration tests with a test runner script and CI step, so that booking, search, and admin table behavior is protected against regressions.
51. As a developer, I want the Prettier/format check to pass cleanly and be enforced in CI, so that formatting is never a source of noise.
52. As a developer, I want deprecated React `FormEvent` usages replaced with the proper `SubmitEvent` type, so that types stay current with React 19.
53. As a developer, I want a `ui-craft` critique/polish pass and anti-slop scan at the end of the work with its findings addressed, so that the finished UI is held to a higher design bar.
54. As a developer, I want project design decisions recorded in a concise design brief and tokens (slate/sky + Instrument Sans, restrained motion, admin density), so that future UI work stays consistent.
55. As a maintainer, I want existing Inertia form posts to keep redirect-with-flash behavior when not calling the JSON mode, so that existing tests and non-JS fallbacks remain valid.
56. As a maintainer, I want the session-authenticated admin JSON endpoints to enforce admin authorization on every read and write, so that the new browser data surface is not a security regression.
57. As a maintainer, I want guest, patient, and admin booking windows preserved (7 days guests, 30 days patients and admins), so that booking rules are unchanged.
58. As a maintainer, I want the old superseded admin Inertia mutation routes removed once the new UI uses JSON endpoints, so that there is a single admin mutation surface.

## Implementation Decisions

### Framework upgrade and type cleanup

- Upgrade `go.laravel.com` from `v0.2.0` to `v0.4.0` (already committed on this branch as a chore). Applied migration: `models.User` implements `auth.Authenticatable` (`AuthIdentifier`, `AuthPassword`, `AuthRememberToken`), using `strconv.FormatInt` for the identifier. No other breaking API items applied (no relationship tag renames, no maintenance mode, no CSRF `419` handlers, no ULIDs, no cache/storage/redis/db.Writer renames). Deployment-relevant default changes to review: CSRF mismatch now returns `403` with `X-CSRF-Error: token-mismatch`; fallbacks only handle `GET`/`HEAD`; sticky DB connections default `true` (`DB_STICKY=false` to opt out); `TRUSTED_PROXIES="*"` trusts only the immediate peer.
- Replace all deprecated `FormEvent` usages with React's `SubmitEvent<HTMLFormElement>` (matching `onSubmit` typing). Do not use `FormEventHandler`; use `SubmitEventHandler` if a handler type is needed.
- Add installed/generated frontend files (`.agents/**`, `skills-lock.json`, `handlers/openapi/openapi.json`, plus generated build/storage paths) to the formatter ignore list, normalize repository line endings to LF so Windows checkouts match CI, and make the pre-existing formatting baseline pass in a separate chore commit before feature changes.

### Frontend architecture (Inertia + TanStack Query)

- Inertia remains the page router, auth/session shell, and page navigation mechanism. TanStack Query owns server state for dynamic data on admin pages, doctor directory/availability fetching, and mutations.
- Add `@tanstack/react-query` as the only new runtime dependency; add `@tanstack/react-query-devtools` as a dev-only dependency. No UI component library and no chart library.
- QueryClient defaults: `staleTime: 30_000`, `retry: 1`, `refetchOnWindowFocus: false`. Query keys are structured by resource and include active filters/pagination. Successful mutations invalidate related query keys; no optimistic updates in this pass. Failed queries render an inline error state with Retry. Mutation success/errors surface through toasts; existing Inertia flash messages remain for Inertia form flows.
- Add a typed fetch client that always sends JSON headers and the CSRF token (from the cookie/meta mechanism available to the app), parses JSON responses, and normalizes errors into a shape the UI can map to field errors or toast messages. It returns typed data or throws a structured API error.
- Add a working `@/` path alias in Vite (TypeScript already has the path mapping). Use it for new code; avoid a mass import rewrite of untouched files.
- Add a lightweight toast provider/rendering layer driven by mutation callbacks.

### Backend JSON surfaces

- Add session-authenticated JSON endpoints in the web route group (same session + CSRF protection as existing web routes, reusing existing actions) under `/admin/data/*`:
  - Reads: overview (metrics + 14-day booking trend + today's schedule), appointments (paginated/filterable/searchable), doctors (paginated/searchable), users (paginated/searchable/filterable by role).
  - Writes: create doctor, update doctor, update user role, book appointment, cancel appointment, reschedule appointment. Each returns the changed record (or appropriate result) as JSON, with consistent error responses (including field errors where validation fails).
  - Enforce admin authorization on every endpoint; unauthenticated users are denied per existing web behavior; non-admin users receive forbidden.
- Add a session-aware web JSON availability endpoint `GET /doctors/{id}/availability?date=YYYY-MM-DD` that returns slots for the doctor/date and uses the booking window appropriate to the caller: guest 7 days, signed-in patient 30 days, admin 30 days (matching booking rules). Return structured errors for invalid dates/windows/working-hours cases.
- Add JSON mode to the existing web booking submission (`POST /appointments`) when the request asks for JSON (`Accept: application/json`): return the created appointment as JSON on success and structured validation/domain errors on failure, without an Inertia redirect. Plain Inertia/HTML form posts continue to flash and redirect as today. Signed-in patients and admins use their existing identity/patient resolution rules through this path.
- Fix admin booking/reschedule consistency: admin availability lookups use the 30-day member window so the UI slot picker matches what the backend accepts for admin bookings.
- Pagination contract for admin lists: `page` (1-based) and `per_page` (default 10, allowed 10/25/50), plus resource-specific query filters. Responses include the rows and pagination metadata (current page, per page, total, last page) sufficient for previous/next and page counts.
- Admin appointment rows include enriched readable doctor and patient names alongside IDs so tables do not rely on client-side ID maps. Patient contact details stay limited to what the existing authorization rules allow for admins.
- Admin appointments default ordering shows newest appointment date/time first across all statuses unless filters narrow it; filters support search across doctor/patient names, status, doctor, and date range.
- Admin doctors list supports name search; users list supports name/email search and role filter.
- Actions layer gains filtered/paginated query functions and overview aggregate data (today's count, upcoming booked count, cancelled in last 7 days, doctor/patient totals, 14-day daily booking trend, today's schedule rows), preserving existing actions for `/api` token endpoints.
- Remove superseded Inertia admin mutation routes and their handlers once the admin UI uses the JSON endpoints; update existing feature tests to the new endpoints. Keep patient/doctor web mutation routes (cancel/reschedule, working hours, follow-up booking) as Inertia flows. Leave `/api/*` token routes and their OpenAPI contract unchanged (the new browser endpoints are session web endpoints, not added to the token API surface).
- Keep `GET /api/doctors` unchanged for external clients; doctor directory search is client-side on the web page.

### Admin UI structure

- Admin pages become separate Inertia pages: overview at `/admin`, appointments, doctors, and users each at their own route, rendered inside a shared admin shell with a persistent sidebar on desktop and a collapsible mobile menu. Each page provides only minimal boot props (such as clinic timezone/today) and fetches its data via TanStack Query from the session JSON endpoints.
- Overview: metric cards (today's appointments, upcoming booked, cancelled last 7 days, doctors/patients counts), a 14-day bookings trend rendered with hand-rolled HTML/SVG (area/line style, no chart dependency), today's schedule list with quick actions, and quick actions to book an appointment or add a doctor.
- Appointments page: a data table with search, status filter, doctor filter, date-range filters, pagination (10/25/50), row actions for reschedule/cancel, and a primary Book appointment action. Book and reschedule dialogs use doctor, patient, date, and slot selection populated from the availability endpoint (admin window: 30 days). Cancel dialog accepts an optional reason.
- Doctors page: searchable table with create and edit dialogs (name, email, working hours, create-user option for creation); working-hours validation feedback from the API.
- Users page: searchable, role-filterable table with a role-change action/dialog showing admin/doctor/patient.
- Dialogs use the native `<dialog>` element with Tailwind styling, labelled controls, Escape/backdrop close, and focus-visible styles.
- All tables/queries render loading (skeleton or spinner), empty, and error-with-retry states; mutations show pending states and disable duplicate submits.

### Public doctor directory and booking flow

- Doctor directory gets an instant client-side name filter, synced to `?q=` in the URL using Inertia `router.replace` with `preserveState` and `preserveScroll`, a clear button, and an empty state with a clear-search action. No new doctor profile fields (no specialty/bio) are added.
- Doctor detail page keeps availability as the primary surface. Date selection triggers a TanStack Query fetch of the availability JSON endpoint rather than a full page reload; loading/empty/error states and retry are shown; the selected date syncs to `?date=` (replacing URL state without losing the flow); initial availability may be seeded from page props or fetched immediately.
- Guest booking flow within the doctor page: pick date/slot → focused "Your details" section/step with name, email, phone, clear "provide email or phone (at least one)" guidance and inline field errors → persistent selected-booking summary → explicit confirm step/button → inline confirmation panel on success with doctor, date, time, patient name, and a "Book another" action. The existing validation rule (name required; at least one of email or phone) is preserved.
- Booking submission uses a TanStack Query mutation against the JSON mode of `POST /appointments`; success invalidates availability so the booked slot disappears; validation/domain errors are mapped to fields or a visible message. Signed-in patients see account identity instead of guest fields, as today.
- Mobile-first layout: usable on small screens, 44px minimum touch targets for primary controls, proper input types/autocomplete for contact fields.
- Shared layout (ClinicLayout) gets a responsive header/mobile navigation, consistent active link styles, and shared flash/toast presentation.

### Design direction, DX, and quality

- Keep the existing slate/sky + Instrument Sans light look as the brand system; build shared Tailwind v4 primitives (Button, Input, Field, Select, Dialog, Table, Badge, Card, EmptyState, ErrorState, SearchInput, Pagination, Toast) with consistent spacing, radii, focus states, and restrained motion (specific properties only, ~120–200ms hover/focus, ~150–250ms dialog transitions, honoring `prefers-reduced-motion`). No `transition: all`, no purple/cyan gradients, no emoji icons; sentence case; use tabular numbers for data where relevant.
- Implement a light consistency pass on patient appointment pages, doctor schedule page, and auth/error pages using the shared layout and primitives without changing their behavior.
- Frontend tests: use Vite+'s integrated test runner (Vitest via `vp test`) with Testing Library (`@testing-library/react`, `@testing-library/user-event`) and `jsdom`. Mock network with `vi.stubGlobal` fetch stubs; do not add MSW. Add `npm run test` and CI steps for `npm run test` and `npm run check`.
- End-of-pass design quality: install `educlopez/ui-craft` via `npx skills add educlopez/ui-craft` (committed to the repo skills config), record a concise `.ui-craft/brief.md` and `.ui-craft/tokens.md` encoding the slate/sky/Instrument Sans decisions and knobs (CRAFT_LEVEL 7, MOTION_INTENSITY 3, VISUAL_DENSITY 7 admin / ~4 public, DESIGN_VARIANCE 4), then run its critique/harden/polish checklist and `npx ui-craft-detect ./resources/js --scope changed` at the end, fixing genuine findings rather than redesigning mid-build. `ui-craft` does not override the existing brand color as "default blue".

## Testing Decisions

- A good test asserts externally observable behavior at the highest seam available, not implementation details: HTTP status/JSON/authorization/persistence at the route seam for backend changes, and user-visible rendering, interaction, and resulting requests/state for frontend components. Avoid testing Tailwind classes, internal helper names, or query-library internals.
- Preferred existing seams: Go feature tests in the existing `tests/feature` suite (pattern: `tests.New(t)` with HTTP client requests, database reset/migrations/factories) already cover auth, guest booking, clinic routes, admin panel, doctor schedule, and patient dashboard; extend that pattern for the new session JSON endpoints and JSON booking mode. Keep those tests at the route seam rather than unit-testing new pagination plumbing separately.
- Backend test coverage to add/update:
  - Admin overview, appointments, doctors, and users JSON reads: require authentication and admin role; return expected shapes, enriched names, pagination metadata, search/filter behavior, and ordering.
  - Admin JSON mutations: create/update doctor, role update, book/cancel/reschedule appointment; validation errors and domain errors (slot taken, outside working hours, booking window) return structured errors; effects persist; non-admin/guest are denied.
  - Availability JSON endpoint: guest vs patient vs admin booking windows; invalid date/working-hours errors; slot results.
  - `POST /appointments` JSON mode: guest and patient success and validation errors; existing Inertia redirect/flash behavior still works for non-JSON posts.
  - Existing admin panel tests retargeted to the new JSON endpoints after the old routes are removed; patient/doctor flow tests remain passing.
- Frontend tests at page/component seams (Vitest + Testing Library + jsdom, fetch stubbed):
  - Guest booking flow: selecting a slot, entering details, validation errors (missing name/contact, invalid email), reviewing summary, submitting, success confirmation, "Book another", and the booked slot disappearing after availability refetches.
  - Doctor directory: typing filters cards, URL/query sync behavior where practical, empty state and clear action.
  - Admin appointments table: search/filter/pagination changes issue the expected query parameters and render returned rows; empty/error/loading states and retry; cancel/reschedule/book dialogs render validation and trigger mutations that refetch.
  - Admin doctors and users pages: search/filter interactions, create/edit/role-change dialogs, mutation success/error toasts.
  - Toast provider shows success/error messages; shared primitives behave accessibly where tested via roles and labels.
- Verification gates: `gofmt -w .`, `go vet ./...`, `go test ./...`, `npm run check`, `npm run types:check`, `npm run test`, `npm run build`, and a route/CLI smoke check. CI runs `npm run check` and `npm run test` in addition to the existing typecheck/build/go vet/test steps.
- Since the business rules (slot validation, booking windows, notifications) live in the backend actions and are covered at the HTTP seam, do not duplicate them in frontend component tests beyond testing that errors are surfaced properly.

## Out of Scope

- Replacing Inertia with an SPA/TanStack Router, or enabling SSR.
- Adding doctor specialty/department/bio fields or any new schema/product fields.
- Changing booking rules, slots, lead-time, booking windows, cancellation/reschedule business semantics, notification behavior, or auth/API token models.
- Adding new `/api/*` token endpoints or changing the OpenAPI contract; the new browser endpoints are session web endpoints.
- Optimistic UI updates, offline support, i18n, dark mode, real-time/websockets, or charts/dataviz beyond the simple hand-rolled 14-day booking trend.
- Guest self-service appointment management, SMS, or marketing communications.
- Adding UI component libraries, chart libraries, MSW, or `ui-craft` MCP/review agents/CLI beyond the skill install and detector scan.
- Migrating non-admin patient/doctor Inertia mutation flows to TanStack Query/JSON this pass (they get only the consistency/primitive pass).
- Fixing unrelated backend or logging behavior.

## Further Notes

- The `ui-craft` skill is intentionally installed and used at the end as a critique/polish gate; its Discovery prompt is pre-answered by the slate/sky + Instrument Sans brand decision and knob values above. It should not trigger a wholesale visual rebrand, but its findings on accessibility, motion, state design, anti-slop patterns, and component anatomy should be addressed.
- `ui-craft-detect` can run diff-scoped (`--scope changed`) so pre-existing patterns outside changed lines do not block the branch; consider making it advisory or wiring it to CI only after evaluating its findings.
- Formatting baseline failures are pre-existing; isolate the formatting/ignore-list fix in its own chore commit before feature commits so diffs stay reviewable. Installed skill files and generated OpenAPI output should not be reformatted by `vp check --fix`.
- Keep commit history organized by workstream (chore/upgrade already committed; backend endpoints; frontend foundation; admin; public booking/search; consistency pass; ui-craft polish).
- Existing `ClinicLayout` reads flash messages; new toast semantics for TanStack Query mutations live alongside, not replacing, the Inertia flash mechanism.
