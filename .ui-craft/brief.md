# Clinic Booking design brief

## 1. Product purpose

Lets clinic visitors find a doctor and book a 30-minute appointment, while clinic staff manage appointments, doctors, and accounts.

## 2. Primary user

A clinic patient or guest booking from a phone between errands, and a clinic admin on a desktop managing the day's schedule throughout working hours.

## 3. Principles

1. **Booking needs no account, but never loses its place.** Guest booking stays available, keeps date/search state in the URL, and always shows what is selected.
2. **Show the data, not the chrome.** Admin tables and overview metrics stay dense and scannable; decoration yields to readings, filters, and actions.
3. **One clear next step per screen.** Each page has a single primary action; empty states offer one recovery action.
4. **Reassure before commit.** Guests review details before confirming, destructive admin actions use dialogs, and pending states prevent duplicate submits.
5. **Calm, legible, keyboard-complete.** Slate surfaces with one sky accent, Instrument Sans, visible focus, and restrained motion.

## 4. Success metric

A guest completes a booking in under two minutes on a phone, and an admin finds and acts on an appointment in under 30 seconds.

## 5. Out of scope

- Dark mode or a theme switcher.
- Replacing Inertia, adding SSR, or changing `/api/*` token routes.
- Doctor bios, specialties, or other new profile fields.
- Real-time updates, offline support, i18n, or new chart/UI libraries.
- Optimistic updates or a wholesale visual rebrand.

## Design knobs

- `CRAFT_LEVEL`: 7
- `MOTION_INTENSITY`: 3 (hover/focus only; no entrance or scroll animation)
- `VISUAL_DENSITY`: 7 admin, ~4 public
- `DESIGN_VARIANCE`: 4 (safe product layouts, one focal action per view)

## 6. Learned constraints

- **2026-12-17** — Keep the existing slate/sky light palette and Instrument Sans as the brand system; sky is the product accent, not a default blue to replace. *Why:* the overhaul refines the existing clinic UI rather than rebranding it.
- **2026-12-17** — Use sentence case for UI headings, labels, and step markers; reserve uppercase + tracking for 11–13px table column headers and similar category labels. *Why:* sentence case reads calmer and avoids template-style eyebrow grammar above every section.
- **2026-12-17** — Icons are inline SVG from one Heroicons-style family; never use a text glyph as an icon. *Why:* consistent stroke geometry and predictable alignment across controls.
