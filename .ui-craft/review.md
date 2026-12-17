# ui-craft finish pass — Craft Report

Scope: frontend overhaul surfaces in `resources/js` (shared layout and UI primitives, admin overview/appointments/doctors/users, public doctor directory, guest booking, patient/doctor pages, auth and error pages). Brand and knobs follow `.ui-craft/brief.md` and `.ui-craft/tokens.md`.

## Checked

- Anti-slop detector: `npx ui-craft-detect ./resources/js --scope changed`
- Critique pass: anti-slop patterns, hierarchy, state coverage, responsive layout, iconography, microcopy voice
- Accessibility: focus visibility, keyboard menus/dialogs, touch targets, reduced motion
- Verification gates: `gofmt`, `go vet ./...`, `go test ./...`, `npm run check`, `npm run types:check`, `npm run test`, `npm run build`

## Passed

- Admin queries expose loading skeletons, empty states with recovery, and inline error states with Retry; mutations expose pending labels, toasts, and query invalidation.
- Guest booking has explicit loading, empty, error, review, pending, and confirmation states; selected slot/date state survives detail edits.
- One accent (sky) on slate surfaces; status badges reserve red for cancelled/error/destructive; sentence-case headings and controls.
- Native `<dialog>` modal with labelled title/description, Escape and backdrop close, scroll containment, and focus restoration.
- Mobile nav toggles expose `aria-expanded`/`aria-controls`, label desktop/mobile navs, mark active links with `aria-current="page"`, and close on Escape or navigation.
- Tables wrap in a scroll container with a sticky header; data cells use `tabular-nums`.

## Changed

- `resources/js/components/ui/Icon.tsx` + `Dialog.tsx`, `Toast.tsx`, `SearchInput.tsx` — replaced text `×` glyphs with one inline SVG `CloseIcon`, enlarged close/clear/dismiss targets to 44px on mobile, made toasts fit small viewports.
- `resources/js/components/ui/Input.tsx`, `Pagination.tsx`, `SearchInput.tsx`, layouts and pages — standardized visible focus rings on `focus-visible` and removed bare `focus:outline-none`.
- `resources/js/components/ui/Dialog.tsx` — capped dialog height with internal scroll/overscroll containment and restored focus to the trigger on close.
- `resources/js/components/ui/Table.tsx` — scrollable card table with sticky header and keyboard focus-within row tint.
- `resources/js/components/ui/ErrorState.tsx` — extracted shared `FormError`; reused `ErrorState` in admin overview.
- `resources/js/layouts/ClinicLayout.tsx`, `AdminLayout.tsx` — Escape closes mobile navigation; added focus-visible styles to remaining links.
- `resources/js/pages/Clinic/*`, `Doctor/Schedule.tsx`, `Auth/*`, `Error.tsx` — shared button classes on home CTA, focus-visible links/actions, sentence-case labels/step markers, 44px checkbox rows.
- `resources/css/app.css` — `prefers-reduced-motion: reduce` collapses animation and transition duration.
- Tests updated for sentence-case labels; added Escape-close coverage in `clinic-layout.test.tsx`.

## Left alone

- `resources/js/lib/api.ts` — detector warns "data-fetching hook/call with no empty or error branch in file". It is a typed fetch client, not a component; it throws structured `ApiError`s and consuming pages render loading/empty/error states explicitly. No change needed.
- Detector reports 0 errors and this 1 advisory warning after the fixes above.
- Enlarging text or changing the slate/sky palette was skipped — brand direction is locked by the spec and `.ui-craft/brief.md`.

## Verdict

Ship it: all user-visible detector findings were fixed, accessibility and motion contracts are explicit, and the full verification suite passes.
