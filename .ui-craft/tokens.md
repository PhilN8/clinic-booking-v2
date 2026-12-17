# Token spine

Implementation: Tailwind v4 utilities over the existing slate/sky palette, with Instrument Sans set in `resources/css/app.css`. There is no dark-mode variant in this pass.

## Knobs

`CRAFT_LEVEL 7` · `MOTION_INTENSITY 3` · `VISUAL_DENSITY 7 admin / ~4 public` · `DESIGN_VARIANCE 4`

## Layer 1 — Primitives

- **Neutral ramp:** Tailwind `slate` (`50, 100, 200, 300, 400, 500, 600, 700, 800, 900`).
- **Accent ramp:** Tailwind `sky` (`50, 100, 200, 600, 700, 800, 900`).
- **Semantic bases:** `emerald` success/booked, `amber` attention/admin, `red` errors/destructive, slate for cancelled/neutral.
- **Type:** Instrument Sans (`--font-sans`), Instrument Serif (`--font-serif`, reserved/display). Sizes `text-xs` through `text-4xl`; weights 400/500/600/700; headings `tracking-tight`.
- **Spacing:** 4px/8px Tailwind scale; dense admin uses `gap-3`/`p-4`, public pages use `gap-6`/`py-8`.
- **Radii:** inputs/buttons `rounded-lg` (8px), cards/panels `rounded-xl` (12px), dialogs `rounded-2xl` (16px), badges/pills `rounded-full`. Nested children stay at or below parent radius.
- **Shadows:** cards `shadow-xs`; toasts `shadow-md`; dialogs `shadow-xl`.
- **Motion:** `duration-150` (hover/focus), `animate-pulse` for loading skeletons only; `prefers-reduced-motion: reduce` collapses animation/transition durations.

## Layer 2 — Semantic tokens (Tailwind role mapping)

- **Surfaces:** canvas `bg-slate-50`; raised `bg-white`; sunken `bg-slate-100`; caller flash/success `bg-sky-50`.
- **Text:** primary `text-slate-900`; secondary `text-slate-600`; tertiary `text-slate-500`; disabled `text-slate-400`.
- **Borders:** subtle `border-slate-200`; control `border-slate-300`; error `border-red-400`.
- **Accent:** action `bg-sky-700`, hover `bg-sky-800`, soft `bg-sky-50`, border `border-sky-200`, text `text-sky-700`/`text-sky-800`.
- **Focus:** `focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none` on interactive controls; destructive controls use `ring-red-200`.
- **Status:** success/confirmation `sky`/`emerald`; warning `amber`; error `red` with `border-red-200 bg-red-50 text-red-800`.
- **Numbers:** dates, times, counts, and table figures use `tabular-nums`.

## Layer 3 — Component tokens

- **Button:** `primary` (`bg-sky-700`), `secondary` (white with slate border), `danger` (`bg-red-700`), `ghost` (slate text, hover only). Min target 44px on mobile, compact on `sm+`.
- **Input / Select / SearchInput:** white field, `rounded-lg`, `min-h-11 sm:min-h-10`, `text-sm`, sky focus ring, red `aria-invalid` border.
- **Card:** white raised surface, `rounded-xl border border-slate-200 shadow-xs`.
- **Dialog:** native `<dialog>`, `rounded-2xl`, max-height with internal scroll, slate backdrop `bg-slate-900/40`.
- **Table:** `bg-slate-50` header, uppercase 12px column labels, white rows with hover/focus-within tint, horizontal overflow wrapper.
- **Badge:** pill with semantic soft background + border + text.
- **Toast:** fixed bottom-right, success white/sky border, error red soft, auto-dismiss 4.5s, dismiss button.
- **Empty / Error:** dashed slate empty state with one action; red inline error state with Retry.

Off-system values are limited to layout geometry (`max-w-*`, viewport calculations, SVG coordinates). New UI should compose shared primitives in `resources/js/components/ui/` before adding utilities.
