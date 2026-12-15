# Clinic landing, guest booking, and demo identity

**Status:** Implemented
**Branch:** `feat/guest-booking-clinic-home`

## Summary

Make the clinic's first-visit experience clear, preserve guest appointment booking while collecting usable contact details, and add a clinic landing page distinct from the doctor directory. Keep visitors logged out by default and make the seeded patient account easy to use in non-production environments.

## Existing behavior

- `/` currently renders the doctor directory; doctor details are at `/doctors/{id}`.
- Guest booking is supported by the web handler and currently asks for a name, but guest records have no email or phone.
- Guest bookings are limited to 7 days ahead. Signed-in patients can book 30 days ahead and manage appointments online.
- Appointment email notifications are sent to linked patient accounts, not guest records.
- The seeder already creates `patient@clinic.local` with password `password`.
- The shared header displays the signed-in user's name and role, but represents a visitor only with login/register links.
- The repository does not define a clinic specialty, address, service list, or mission.

## Requirements

### Identity and demo account

- A fresh visitor remains unauthenticated; do not automatically log users in as the shared demo patient.
- Clearly label the unauthenticated state as **Guest**.
- Continue displaying the signed-in user's name and role.
- Outside production, the login page displays the seeded patient's email and password and offers a button to fill the login form. It must not bypass login or sign the user in automatically.
- Do not display shared demo credentials in production.

### Guest appointment booking

- Keep guest booking available without registration.
- Require the guest's name and at least one contact method: email or phone.
- Persist guest email and phone with the guest patient/appointment record. Do not create or link a user account for a guest.
- Send an email confirmation when the guest provides an email address. Send email updates for clinic-initiated cancellations and reschedules when an email address is on file.
- A phone number is for authorized clinic follow-up only; do not add SMS.
- Guest contact details are available to the assigned doctor and clinic admins on their appointment views only. Do not expose them on public pages or to unrelated patients/doctors.
- Use contact details only for appointment-related communications and follow-up. Do not use them for marketing. Retain them according to the existing appointment-record retention behavior; no new deletion period is introduced.
- Guests do not receive self-service cancellation/rescheduling links or account-like appointment management.
- Preserve the existing booking windows: 7 days for guests and 30 days for signed-in patients.

### Clinic landing page

- `/` renders a neutral clinic introduction, distinct from the doctor directory.
- Move the doctor directory to `/doctors`; preserve doctor detail pages at `/doctors/{id}`.
- Make **Browse doctors** the primary action and registration a secondary action. Guest booking remains available from doctor pages.
- Explain the difference between guest and patient-account booking:
  - Guests can book up to 7 days ahead and receive email updates if they provide an email address.
  - Patient accounts can book up to 30 days ahead and manage appointments online.
- Use the generic **Clinic Booking** identity and only known information. Do not invent clinic specialties, address, services, mission, testimonials, or other claims.

## Acceptance criteria

- A visitor can identify the current state as Guest; after login, the header identifies the user by name and role.
- The seeded patient credentials can be surfaced and filled into the login form outside production, but are absent in production and never cause automatic login.
- A guest cannot submit a booking without a name and at least one of email or phone; valid guest bookings store the submitted contact data.
- An email-providing guest receives booking confirmation and later clinic-initiated cancellation/reschedule updates. A phone-only guest does not trigger email or SMS.
- Assigned doctors and admins can see guest contact details in their appointment views; public pages and unrelated users cannot.
- `/` renders the clinic landing page, `/doctors` renders the directory, and `/doctors/{id}` continues to render availability.
- Landing-page copy describes only the agreed account benefits and verified clinic information.
- Focused feature tests cover validation, persistence, notification behavior, visibility boundaries, routes, and environment-specific demo credentials.

## Out of scope

- Automatic demo login, guest accounts, guest self-service appointment management, SMS, marketing communications, new clinic-profile facts, or a new contact-data retention policy.
- Removing the existing API authentication requirements for guest booking.

## Implementation note

The current doctor page already contains a guest-name field, and the web handler already accepts a guest name. During implementation, reproduce and fix the reported frontend-to-backend failure rather than adding a duplicate guest-booking path.
