package migrations

import (
	"context"

	"go.laravel.com/db"
)

func createClinicTables(ctx context.Context) error {
	stmts := []string{
		`CREATE TABLE doctors (
			id                 BIGSERIAL PRIMARY KEY,
			name               TEXT NOT NULL,
			start_working_hour TIME NOT NULL,
			end_working_hour   TIME NOT NULL,
			CONSTRAINT doctors_hours_ordered
				CHECK (end_working_hour > start_working_hour),
			CONSTRAINT doctors_hours_on_half_hour
				CHECK (EXTRACT(MINUTE FROM start_working_hour) % 30 = 0
				   AND EXTRACT(SECOND FROM start_working_hour)   = 0
				   AND EXTRACT(MINUTE FROM end_working_hour)   % 30 = 0
				   AND EXTRACT(SECOND FROM end_working_hour)     = 0)
		)`,
		`CREATE TABLE patients (
			id   BIGSERIAL PRIMARY KEY,
			name TEXT NOT NULL
		)`,
		`CREATE TABLE appointments (
			id                  BIGSERIAL PRIMARY KEY,
			doctor_id           BIGINT NOT NULL REFERENCES doctors(id),
			patient_id          BIGINT NOT NULL REFERENCES patients(id),
			appointment_date    DATE   NOT NULL,
			start_time          TIME   NOT NULL,
			end_time            TIME   NOT NULL,
			status              TEXT   NOT NULL DEFAULT 'booked',
			cancellation_reason TEXT,
			cancelled_at        TIMESTAMPTZ,
			created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
			rescheduled_from_id BIGINT REFERENCES appointments(id),
			CONSTRAINT appointments_status_valid
				CHECK (status IN ('booked', 'cancelled')),
			CONSTRAINT appointments_duration_valid
				CHECK (end_time = start_time + INTERVAL '30 minutes')
		)`,
		// Partial unique index is the concurrency backstop: cancelled rows leave the index automatically.
		`CREATE UNIQUE INDEX appointments_no_double_booking
			ON appointments (doctor_id, appointment_date, start_time)
			WHERE status <> 'cancelled'`,
		`CREATE INDEX appointments_doctor_date_booked_idx
			ON appointments (doctor_id, appointment_date)
			WHERE status = 'booked'`,
		`CREATE INDEX appointments_patient_date_idx
			ON appointments (patient_id, appointment_date, start_time)`,
	}

	for _, stmt := range stmts {
		if _, err := db.Exec(ctx, stmt); err != nil {
			return err
		}
	}

	return nil
}
