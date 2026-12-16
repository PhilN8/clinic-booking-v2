# 04: Guest booking details → review → confirm flow

**What to build:** Guest booking becomes a clear, focused flow on the doctor page: pick a slot, enter details (name plus email or phone, with plain guidance and inline validation), review a persistent booking summary, and confirm. Submission goes through the JSON mode of the existing booking route using a TanStack Query mutation; success shows an inline confirmation panel with the booking details and a "Book another" action, and the booked slot disappears from availability. Signed-in patients see their account identity instead of guest fields. Existing non-JSON Inertia form posts still flash and redirect as before.

**Blocked by:** 03 (Live doctor availability via TanStack Query)

**Status:** ready-for-agent

- [ ] Booking route supports JSON mode (created appointment on success, structured validation/domain errors on failure) while preserving Inertia redirect/flash for non-JSON posts
- [ ] Guest flow guides pick-slot → details → review/confirm with the existing rule: name required and at least one of email or phone
- [ ] Inline field validation and mapped server errors are shown without losing entered details
- [ ] Successful booking shows an inline confirmation panel with details and a Book another action; availability refreshes so the slot disappears
- [ ] Pending state prevents duplicate submissions; layout is touch-friendly on mobile
- [ ] Signed-in patients see account identity instead of guest contact fields
- [ ] Go feature tests cover JSON booking mode and legacy fallback; frontend tests cover the guest booking flow
- [ ] Work is committed on the branch as a focused commit with this ticket updated
