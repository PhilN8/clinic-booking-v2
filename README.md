# Clinic Booking System (Laravel for Go)

A clinic appointment booking system built with **Laravel for Go** (`go.laravel.com`), **PostgreSQL**, and an **Inertia v3 + React + TypeScript + Tailwind** patient interface.

## System Design

### Domain & Time Model
- The clinic operates in a single fixed timezone configured via `CLINIC_TZ` (default `Africa/Nairobi`, UTC+03:00, no DST), with `time/tzdata` embedded in the binary.
- Appointment dates and start/end times are stored as naive wall-clock `DATE` and `TIME` values in the clinic timezone. Audit columns (`created_at`, `cancelled_at`) are stored as `TIMESTAMPTZ` in UTC.
- Every appointment has a fixed 30-minute duration (`end_time = start_time + 30 minutes`).
- Slots are generated on a 30-minute grid anchored at each doctor's `start_working_hour`. Bookings and `GET /api/doctors/{id}/availability` both enforce a 1-hour minimum lead time (`start >= now + 1h`).

### Double-Booking & Concurrency
- **No read-then-write checks:** `POST /api/appointments` never runs a `SELECT` before `INSERT` to check availability. Instead, it attempts the `INSERT` directly and relies on the PostgreSQL partial unique index:
  `CREATE UNIQUE INDEX appointments_no_double_booking ON appointments (doctor_id, appointment_date, start_time) WHERE status <> 'cancelled'`.
  A unique-violation maps to HTTP `409 SLOT_TAKEN`.
- **Automatic slot release:** Cancelling sets `status = 'cancelled'`, which immediately removes the row from the partial unique index.
- **Atomic rescheduling:** `PATCH /api/appointments/{id}/reschedule` runs in one PostgreSQL transaction using `SELECT ... FROM appointments WHERE id = $1 FOR UPDATE`, re-checks status and start time under the row lock, cancels the original row (`cancellation_reason = 'rescheduled'`), and inserts the new row with `rescheduled_from_id`. Any failure rolls back so the original booking stays `booked`.

### Key Decisions & Trade-offs
- **Laravel for Go + Inertia React:** Uses `routes/api.go` under `/api/...` for the JSON API and `routes/web.go` for Inertia React pages, keeping business logic in `actions/` and HTTP concerns in lean resource `handlers/`.
- **Patient and guest flows:** Patient accounts use session authentication and role-based authorization; guest appointment booking remains public and collects contact details for appointment follow-up. The login page surfaces seeded patient credentials outside production without automatically signing users in.
- **7-day single shift:** Doctors work all 7 days with one daily window (`start_working_hour` to `end_working_hour`).
- **Booking windows:** Guests can book up to 7 days ahead; signed-in patients can book up to 30 days ahead and manage appointments online.

## API & OpenAPI
- JSON API endpoints live under `/api/...` (`/api/doctors`, `/api/doctors/{id}`, `/api/doctors/{id}/availability`, `/api/appointments`, `/api/appointments/{id}/cancel`, `/api/appointments/{id}/reschedule`, `/api/patients/{id}/appointments`, `/api/healthz`).
- Laravel's built-in health route is enabled at `GET /up` and is the **liveness** check: the framework answers it before any middleware runs, so it needs no session, touches no database, and returns 200 for as long as the process is up.
- `GET /api/healthz` is the **readiness** check: it runs `SELECT 1` against PostgreSQL and returns 503 when the database is unavailable.
- OpenAPI 3.1 specification is embedded and served at `/openapi.json`, with a browsable reference at `/docs`.

## Running Locally

1. Start PostgreSQL:
   ```sh
   docker compose up -d
   ```
2. Configure `.env` (copy from `.env.example`) with `DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/clinic_booking?sslmode=disable`.
3. Run migrations and start the server:
   ```sh
   go run . migrate
   npm run build
   go run . serve
   ```
4. Run unit, OpenAPI drift, and feature tests:
   ```sh
   go test ./...
   ```

## Deploying on Render

Create a Render Web Service from this repository and use its Dockerfile. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY`, and `DATABASE_URL` using your Render PostgreSQL connection details. Request logs are emitted as one JSON event; `APP_ENV` and Render's `RENDER_SERVICE_NAME`, `RENDER_GIT_COMMIT`, and `RENDER_REGION` values are included when available. Render's `PORT` is used automatically, and the container listens on `0.0.0.0`; set the service health check path to `/up` — the liveness route, which never touches the database. Do not point the platform health check at `/api/healthz`, whose readiness probe would fail the instance whenever PostgreSQL is briefly unreachable.

## CI/CD

GitHub Actions runs the checks on pull requests and pushes to `main`. Enable Render's built-in auto-deploy for the `main` branch so merges deploy automatically. Configure GitHub branch protection to require the CI checks before merging.
