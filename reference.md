# Clinic Booking System — Reference

## Local Walkthrough (`curl`)

Assuming the server is running on `http://localhost:8000` with seeded doctors (IDs 1–5) and patients (IDs 1–2):

```sh
# 1. Health check
curl -s http://localhost:8000/api/healthz

# 2. List doctors
curl -s http://localhost:8000/api/doctors

# 3. Check availability for Doctor 1 on a future date
curl -s "http://localhost:8000/api/doctors/1/availability?date=2026-12-22"

# 4. Book a 30-minute slot
curl -s -X POST http://localhost:8000/api/appointments \
  -H "Content-Type: application/json" \
  -d '{"doctor_id":1,"patient_id":1,"appointment_date":"2026-12-22","start_time":"09:30"}'

# 5. List upcoming appointments for Patient 1
curl -s http://localhost:8000/api/patients/1/appointments

# 6. Reschedule appointment #1 atomically
curl -s -X PATCH http://localhost:8000/api/appointments/1/reschedule \
  -H "Content-Type: application/json" \
  -d '{"new_appointment_date":"2026-12-23","new_start_time":"10:00"}'

# 7. Cancel appointment #2
curl -s -X PATCH http://localhost:8000/api/appointments/2/cancel \
  -H "Content-Type: application/json" \
  -d '{"reason":"Schedule conflict"}'
```

## Error Vocabulary

All non-2xx JSON API responses return:

```json
{
  "error": {
    "code": "OUTSIDE_WORKING_HOURS",
    "message": "start time 18:30 is outside the doctor's working hours (10:00-18:00)",
    "details": { "start_time": "18:30", "shift_start": "10:00", "shift_end": "18:00" }
  }
}
```

| Status | Codes | Meaning |
|---|---|---|
| `400` | `INVALID_JSON`, `INVALID_REQUEST`, `INVALID_DATE`, `INVALID_TIME` | Malformed JSON, unknown fields, invalid date/time, or bad path/query param |
| `404` | `DOCTOR_NOT_FOUND`, `PATIENT_NOT_FOUND`, `APPOINTMENT_NOT_FOUND` | Resource does not exist |
| `409` | `SLOT_TAKEN`, `APPOINTMENT_ALREADY_CANCELLED` | Concurrency or state conflict |
| `422` | `OUTSIDE_WORKING_HOURS`, `SLOT_NOT_ALIGNED`, `TOO_SOON`, `APPOINTMENT_IN_PAST` | Well-formed request violating domain rules |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

## Known Limitations
- Doctors work all 7 days of the week with a single daily shift window.
- No pagination or SMS notifications. Guest booking is public; guest email addresses receive appointment confirmations and clinic-initiated cancellation/reschedule updates.
- Wall-clock `DATE`/`TIME` storage assumes `CLINIC_TZ` has a fixed UTC offset without DST transitions (such as `Africa/Nairobi`).
