package actions

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	netmail "net/mail"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"

	"app/logging"
	"app/models"
	"app/services"
)

const appointmentColumns = `id, doctor_id, patient_id,
	to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date,
	to_char(start_time, 'HH24:MI') AS start_time,
	to_char(end_time, 'HH24:MI') AS end_time,
	status, cancellation_reason, cancelled_at, created_at, rescheduled_from_id`

const doctorColumns = `id, name,
	to_char(start_working_hour, 'HH24:MI') AS start_working_hour,
	to_char(end_working_hour, 'HH24:MI') AS end_working_hour`

func ListDoctors(ctx context.Context) ([]models.Doctor, error) {
	doctors, err := db.Select[models.Doctor](ctx, "SELECT "+doctorColumns+" FROM doctors ORDER BY id")
	if err != nil {
		return nil, fmt.Errorf("list doctors: %w", err)
	}
	return doctors, nil
}

func ListPatients(ctx context.Context) ([]models.PatientContact, error) {
	patients, err := db.Select[models.PatientContact](ctx, "SELECT id, name, email, phone FROM patients ORDER BY id")
	if err != nil {
		return nil, fmt.Errorf("list patients: %w", err)
	}
	return patients, nil
}

func GetDoctor(ctx context.Context, id int64) (models.Doctor, error) {
	if id <= 0 {
		return models.Doctor{}, ErrInvalidRequest("doctor id must be a positive integer")
	}

	doctor, err := db.SelectOne[models.Doctor](ctx, "SELECT "+doctorColumns+" FROM doctors WHERE id = ?", id)
	if db.IsNotFound(err) {
		return models.Doctor{}, NewAPIError(http.StatusNotFound, CodeDoctorNotFound, fmt.Sprintf("doctor %d not found", id), map[string]any{"doctor_id": id})
	}
	if err != nil {
		return models.Doctor{}, fmt.Errorf("get doctor %d: %w", id, err)
	}

	return doctor, nil
}

func GetPatient(ctx context.Context, id int64) (models.Patient, error) {
	if id <= 0 {
		return models.Patient{}, ErrInvalidRequest("patient id must be a positive integer")
	}

	patient, err := db.SelectOne[models.Patient](ctx, "SELECT id, user_id, name, email, phone FROM patients WHERE id = ?", id)
	if db.IsNotFound(err) {
		return models.Patient{}, NewAPIError(http.StatusNotFound, CodePatientNotFound, fmt.Sprintf("patient %d not found", id), map[string]any{"patient_id": id})
	}
	if err != nil {
		return models.Patient{}, fmt.Errorf("get patient %d: %w", id, err)
	}

	return patient, nil
}

func GetDoctorAvailability(ctx context.Context, doctorID int64, dateStr string) ([]Slot, error) {
	return GetDoctorAvailabilityWithWindow(ctx, doctorID, dateStr, 0)
}

func GetDoctorAvailabilityWithWindow(ctx context.Context, doctorID int64, dateStr string, maxDays int) ([]Slot, error) {
	if doctorID <= 0 {
		return nil, ErrInvalidRequest("doctor id must be a positive integer")
	}
	if dateStr == "" {
		return nil, NewAPIError(http.StatusBadRequest, CodeInvalidDate, "date query parameter is required", nil)
	}

	parsedDate, err := ParseDate(dateStr)
	if err != nil {
		return nil, err
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	if maxDays > 0 {
		if err := ValidateBookingWindow(parsedDate, now, maxDays); err != nil {
			return nil, err
		}
	}

	doctor, err := GetDoctor(ctx, doctorID)
	if err != nil {
		return nil, err
	}

	shiftStart, err := ParseClockTime(doctor.StartWorkingHour)
	if err != nil {
		return nil, fmt.Errorf("parse doctor shift start: %w", err)
	}
	shiftEnd, err := ParseClockTime(doctor.EndWorkingHour)
	if err != nil {
		return nil, fmt.Errorf("parse doctor shift end: %w", err)
	}

	type startRow struct {
		StartTime string `db:"start_time"`
	}
	rows, err := db.Select[startRow](
		ctx,
		"SELECT to_char(start_time, 'HH24:MI') AS start_time FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND status = 'booked'",
		doctorID, dateStr,
	)
	if err != nil {
		return nil, fmt.Errorf("query booked slots: %w", err)
	}

	booked := make(map[string]bool, len(rows))
	for _, row := range rows {
		booked[row.StartTime] = true
	}

	return AvailableSlots(parsedDate, shiftStart, shiftEnd, booked, now, loc), nil
}

func BookAppointment(ctx context.Context, doctorID, patientID int64, dateStr, startTimeStr string) (models.Appointment, error) {
	return BookAppointmentWithWindow(ctx, doctorID, patientID, dateStr, startTimeStr, MemberBookingWindowDays)
}

func BookAppointmentWithWindow(ctx context.Context, doctorID, patientID int64, dateStr, startTimeStr string, maxDays int) (models.Appointment, error) {
	return bookAppointmentWithWindow(ctx, doctorID, patientID, dateStr, startTimeStr, maxDays, true)
}

func bookAppointmentWithWindow(ctx context.Context, doctorID, patientID int64, dateStr, startTimeStr string, maxDays int, recordPatient bool) (models.Appointment, error) {
	attrs := []slog.Attr{
		slog.Int64("doctor_id", doctorID),
		slog.String("appointment_date", dateStr),
		slog.String("start_time", startTimeStr),
	}
	if recordPatient {
		attrs = append(attrs, slog.Int64("patient_id", patientID))
	}
	logging.Add(ctx, attrs...)

	if doctorID <= 0 {
		return models.Appointment{}, ErrInvalidRequest("doctor_id must be a positive integer")
	}
	if patientID <= 0 {
		return models.Appointment{}, ErrInvalidRequest("patient_id must be a positive integer")
	}

	parsedDate, err := ParseDate(dateStr)
	if err != nil {
		return models.Appointment{}, err
	}
	startMins, err := ParseClockTime(startTimeStr)
	if err != nil {
		return models.Appointment{}, err
	}

	doctor, err := GetDoctor(ctx, doctorID)
	if err != nil {
		return models.Appointment{}, err
	}
	if _, err := GetPatient(ctx, patientID); err != nil {
		return models.Appointment{}, err
	}

	shiftStart, err := ParseClockTime(doctor.StartWorkingHour)
	if err != nil {
		return models.Appointment{}, fmt.Errorf("parse doctor shift start: %w", err)
	}
	shiftEnd, err := ParseClockTime(doctor.EndWorkingHour)
	if err != nil {
		return models.Appointment{}, fmt.Errorf("parse doctor shift end: %w", err)
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)

	if err := ValidateSlot(parsedDate, startMins, shiftStart, shiftEnd, now, loc); err != nil {
		return models.Appointment{}, err
	}
	if maxDays > 0 {
		if err := ValidateBookingWindow(parsedDate, now, maxDays); err != nil {
			return models.Appointment{}, err
		}
	}

	endTimeStr := FormatMinutes(startMins + 30)
	appt, err := db.SelectOne[models.Appointment](
		ctx,
		`INSERT INTO appointments (doctor_id, patient_id, appointment_date, start_time, end_time, status)
		 VALUES (?, ?, ?, ?, ?, 'booked')
		 RETURNING `+appointmentColumns,
		doctorID, patientID, dateStr, startTimeStr, endTimeStr,
	)
	if db.IsUniqueViolation(err) {
		return models.Appointment{}, NewAPIError(
			http.StatusConflict,
			CodeSlotTaken,
			fmt.Sprintf("slot %s on %s is already booked for doctor %d", startTimeStr, dateStr, doctorID),
			map[string]any{"doctor_id": doctorID, "appointment_date": dateStr, "start_time": startTimeStr},
		)
	}
	if err != nil {
		return models.Appointment{}, fmt.Errorf("insert appointment: %w", err)
	}

	logging.Add(ctx, slog.Int64("appointment_id", appt.ID))

	if err := NotifyAppointmentChange(ctx, appt, AppointmentBooked, nil); err != nil {
		return models.Appointment{}, fmt.Errorf("notify booking: %w", err)
	}

	return appt, nil
}

func BookAppointmentForGuest(ctx context.Context, doctorID int64, patientName string, patientEmail, patientPhone *string, dateStr, startTimeStr string) (models.Appointment, error) {
	return BookAppointmentForGuestWithWindow(ctx, doctorID, patientName, patientEmail, patientPhone, dateStr, startTimeStr, GuestBookingWindowDays)
}

func BookAppointmentForGuestWithWindow(ctx context.Context, doctorID int64, patientName string, patientEmail, patientPhone *string, dateStr, startTimeStr string, maxDays int) (models.Appointment, error) {
	logging.Add(ctx,
		slog.Int64("doctor_id", doctorID),
		slog.String("appointment_date", dateStr),
		slog.String("start_time", startTimeStr),
	)

	name, email, phone, err := normalizeGuestContact(patientName, patientEmail, patientPhone)
	if err != nil {
		return models.Appointment{}, err
	}

	parsedDate, err := ParseDate(dateStr)
	if err != nil {
		return models.Appointment{}, err
	}
	startMins, err := ParseClockTime(startTimeStr)
	if err != nil {
		return models.Appointment{}, err
	}

	doctor, err := GetDoctor(ctx, doctorID)
	if err != nil {
		return models.Appointment{}, err
	}
	shiftStart, err := ParseClockTime(doctor.StartWorkingHour)
	if err != nil {
		return models.Appointment{}, fmt.Errorf("parse doctor shift start: %w", err)
	}
	shiftEnd, err := ParseClockTime(doctor.EndWorkingHour)
	if err != nil {
		return models.Appointment{}, fmt.Errorf("parse doctor shift end: %w", err)
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	if err := ValidateSlot(parsedDate, startMins, shiftStart, shiftEnd, now, loc); err != nil {
		return models.Appointment{}, err
	}
	if err := ValidateBookingWindow(parsedDate, now, maxDays); err != nil {
		return models.Appointment{}, err
	}

	patient, err := db.SelectOne[models.Patient](ctx,
		`INSERT INTO patients (name, user_id, email, phone)
		 VALUES (?, NULL, ?, ?)
		 RETURNING id, user_id, name, email, phone`,
		name, email, phone,
	)
	if err != nil {
		return models.Appointment{}, fmt.Errorf("create guest patient: %w", err)
	}

	appt, err := bookAppointmentWithWindow(ctx, doctorID, patient.ID, dateStr, startTimeStr, maxDays, false)
	if err != nil {
		if _, cleanupErr := db.Exec(ctx, "DELETE FROM patients WHERE id = ?", patient.ID); cleanupErr != nil {
			return models.Appointment{}, fmt.Errorf("remove unused guest patient: %w", cleanupErr)
		}
		return models.Appointment{}, err
	}
	logging.Add(ctx, slog.Int64("patient_id", patient.ID), slog.Int64("appointment_id", appt.ID))

	return appt, nil
}

func normalizeGuestContact(name string, email, phone *string) (string, *string, *string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "patient_name is required for guest booking", map[string]any{"field": "patient_name"})
	}
	if len(name) > 255 {
		return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "patient_name must be 255 characters or fewer", map[string]any{"field": "patient_name"})
	}

	if email != nil {
		value := strings.ToLower(strings.TrimSpace(*email))
		if value == "" {
			email = nil
		} else {
			address, err := netmail.ParseAddress(value)
			if err != nil || address.Address != value {
				return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "patient_email must be a valid email address", map[string]any{"field": "patient_email"})
			}
			if len(value) > 255 {
				return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "patient_email must be 255 characters or fewer", map[string]any{"field": "patient_email"})
			}
			email = &value
		}
	}

	if phone != nil {
		value := strings.TrimSpace(*phone)
		if value == "" {
			phone = nil
		} else {
			if len(value) > 50 {
				return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "patient_phone must be 50 characters or fewer", map[string]any{"field": "patient_phone"})
			}
			phone = &value
		}
	}

	if email == nil && phone == nil {
		return "", nil, nil, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRequest, "provide a patient_email or patient_phone for guest booking", map[string]any{"fields": []string{"patient_email", "patient_phone"}})
	}
	return name, email, phone, nil
}

func CancelAppointment(ctx context.Context, id int64, reason *string) (models.Appointment, error) {
	attrs := []slog.Attr{slog.Int64("appointment_id", id)}
	if reason != nil {
		attrs = append(attrs, slog.String("cancellation_reason", *reason))
	}
	logging.Add(ctx, attrs...)

	if id <= 0 {
		return models.Appointment{}, ErrInvalidRequest("appointment id must be a positive integer")
	}

	existing, err := db.SelectOne[models.Appointment](
		ctx,
		"SELECT "+appointmentColumns+" FROM appointments WHERE id = ?",
		id,
	)
	if db.IsNotFound(err) {
		return models.Appointment{}, NewAPIError(http.StatusNotFound, CodeAppointmentNotFound, fmt.Sprintf("appointment %d not found", id), map[string]any{"appointment_id": id})
	}
	if err != nil {
		return models.Appointment{}, fmt.Errorf("get appointment %d: %w", id, err)
	}

	if existing.Status == models.StatusCancelled {
		return models.Appointment{}, NewAPIError(http.StatusConflict, CodeAppointmentAlreadyCancelled, fmt.Sprintf("appointment %d is already cancelled", id), map[string]any{"appointment_id": id})
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	if err := ensureNotStarted(existing, now, loc); err != nil {
		return models.Appointment{}, err
	}

	updated, err := db.SelectOne[models.Appointment](
		ctx,
		`UPDATE appointments
		 SET status = 'cancelled', cancellation_reason = ?, cancelled_at = ?
		 WHERE id = ? AND status = 'booked'
		 RETURNING `+appointmentColumns,
		reason, now.UTC(), id,
	)
	if db.IsNotFound(err) {
		return models.Appointment{}, NewAPIError(http.StatusConflict, CodeAppointmentAlreadyCancelled, fmt.Sprintf("appointment %d is already cancelled", id), map[string]any{"appointment_id": id})
	}
	if err != nil {
		return models.Appointment{}, fmt.Errorf("cancel appointment %d: %w", id, err)
	}

	if err := NotifyAppointmentChange(ctx, updated, AppointmentCancelled, &existing); err != nil {
		return models.Appointment{}, fmt.Errorf("notify cancellation: %w", err)
	}

	return updated, nil
}

func RescheduleAppointment(ctx context.Context, id int64, newDateStr, newStartTimeStr string) (models.Appointment, error) {
	logging.Add(ctx,
		slog.Int64("appointment_id", id),
		slog.String("new_appointment_date", newDateStr),
		slog.String("new_start_time", newStartTimeStr),
	)

	if id <= 0 {
		return models.Appointment{}, ErrInvalidRequest("appointment id must be a positive integer")
	}

	newDate, err := ParseDate(newDateStr)
	if err != nil {
		return models.Appointment{}, err
	}
	newStartMins, err := ParseClockTime(newStartTimeStr)
	if err != nil {
		return models.Appointment{}, err
	}

	// Pre-check outside transaction so cancelled appointments surface 409 rather than new-slot 422.
	existing, err := db.SelectOne[models.Appointment](
		ctx,
		"SELECT "+appointmentColumns+" FROM appointments WHERE id = ?",
		id,
	)
	if db.IsNotFound(err) {
		return models.Appointment{}, NewAPIError(http.StatusNotFound, CodeAppointmentNotFound, fmt.Sprintf("appointment %d not found", id), map[string]any{"appointment_id": id})
	}
	if err != nil {
		return models.Appointment{}, fmt.Errorf("get appointment %d: %w", id, err)
	}
	logging.Add(ctx,
		slog.Int64("doctor_id", existing.DoctorID),
		slog.Int64("patient_id", existing.PatientID),
		slog.String("original_appointment_date", existing.AppointmentDate),
		slog.String("original_start_time", existing.StartTime),
	)
	if existing.Status == models.StatusCancelled {
		return models.Appointment{}, NewAPIError(http.StatusConflict, CodeAppointmentAlreadyCancelled, fmt.Sprintf("appointment %d is already cancelled", id), map[string]any{"appointment_id": id})
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	if err := ensureNotStarted(existing, now, loc); err != nil {
		return models.Appointment{}, err
	}

	var replacement models.Appointment
	err = db.Transaction(ctx, func(txCtx context.Context) error {
		locked, err := db.SelectOne[models.Appointment](
			txCtx,
			"SELECT "+appointmentColumns+" FROM appointments WHERE id = ? FOR UPDATE",
			id,
		)
		if db.IsNotFound(err) {
			return NewAPIError(http.StatusNotFound, CodeAppointmentNotFound, fmt.Sprintf("appointment %d not found", id), map[string]any{"appointment_id": id})
		}
		if err != nil {
			return fmt.Errorf("lock appointment %d: %w", id, err)
		}

		if locked.Status == models.StatusCancelled {
			return NewAPIError(http.StatusConflict, CodeAppointmentAlreadyCancelled, fmt.Sprintf("appointment %d is already cancelled", id), map[string]any{"appointment_id": id})
		}
		if err := ensureNotStarted(locked, now, loc); err != nil {
			return err
		}

		doctor, err := GetDoctor(txCtx, locked.DoctorID)
		if err != nil {
			return err
		}
		shiftStart, err := ParseClockTime(doctor.StartWorkingHour)
		if err != nil {
			return fmt.Errorf("parse doctor shift start: %w", err)
		}
		shiftEnd, err := ParseClockTime(doctor.EndWorkingHour)
		if err != nil {
			return fmt.Errorf("parse doctor shift end: %w", err)
		}

		if err := ValidateSlot(newDate, newStartMins, shiftStart, shiftEnd, now, loc); err != nil {
			return err
		}

		if _, err := db.Exec(
			txCtx,
			`UPDATE appointments
			 SET status = 'cancelled', cancellation_reason = 'rescheduled', cancelled_at = ?
			 WHERE id = ? AND status = 'booked'`,
			now.UTC(), id,
		); err != nil {
			return fmt.Errorf("cancel original appointment %d: %w", id, err)
		}

		newEndTimeStr := FormatMinutes(newStartMins + 30)
		inserted, err := db.SelectOne[models.Appointment](
			txCtx,
			`INSERT INTO appointments (doctor_id, patient_id, appointment_date, start_time, end_time, status, rescheduled_from_id)
			 VALUES (?, ?, ?, ?, ?, 'booked', ?)
			 RETURNING `+appointmentColumns,
			locked.DoctorID, locked.PatientID, newDateStr, newStartTimeStr, newEndTimeStr, id,
		)
		if db.IsUniqueViolation(err) {
			return NewAPIError(
				http.StatusConflict,
				CodeSlotTaken,
				fmt.Sprintf("slot %s on %s is already booked for doctor %d", newStartTimeStr, newDateStr, locked.DoctorID),
				map[string]any{"doctor_id": locked.DoctorID, "appointment_date": newDateStr, "start_time": newStartTimeStr},
			)
		}
		if err != nil {
			return fmt.Errorf("insert rescheduled appointment: %w", err)
		}

		replacement = inserted
		return nil
	})
	if err != nil {
		return models.Appointment{}, err
	}
	logging.Add(ctx, slog.Int64("resulting_appointment_id", replacement.ID))

	if err := NotifyAppointmentChange(ctx, replacement, AppointmentRescheduled, &existing); err != nil {
		return models.Appointment{}, fmt.Errorf("notify reschedule: %w", err)
	}

	return replacement, nil
}

func ListPatientAppointments(ctx context.Context, patientID int64, includeCancelled bool) ([]models.Appointment, error) {
	if _, err := GetPatient(ctx, patientID); err != nil {
		return nil, err
	}

	query := "SELECT " + appointmentColumns + " FROM appointments WHERE patient_id = ?"
	if !includeCancelled {
		query += " AND status = 'booked'"
	}
	query += " ORDER BY appointment_date ASC, start_time ASC, id ASC"

	rows, err := db.Select[models.Appointment](ctx, query, patientID)
	if err != nil {
		return nil, fmt.Errorf("list patient %d appointments: %w", patientID, err)
	}

	if includeCancelled {
		return rows, nil
	}

	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	upcoming := make([]models.Appointment, 0, len(rows))
	for _, appt := range rows {
		d, err := ParseDate(appt.AppointmentDate)
		if err != nil {
			continue
		}
		m, err := ParseClockTime(appt.StartTime)
		if err != nil {
			continue
		}
		if !SlotInstant(d, m, loc).Before(now) {
			upcoming = append(upcoming, appt)
		}
	}

	return upcoming, nil
}

func ensureNotStarted(appt models.Appointment, now time.Time, loc *time.Location) error {
	d, err := ParseDate(appt.AppointmentDate)
	if err != nil {
		return fmt.Errorf("parse appointment date %q: %w", appt.AppointmentDate, err)
	}
	m, err := ParseClockTime(appt.StartTime)
	if err != nil {
		return fmt.Errorf("parse appointment start time %q: %w", appt.StartTime, err)
	}
	if SlotInstant(d, m, loc).Before(now) {
		return NewAPIError(
			http.StatusUnprocessableEntity,
			CodeAppointmentInPast,
			fmt.Sprintf("appointment %d at %s %s has already started", appt.ID, appt.AppointmentDate, appt.StartTime),
			map[string]any{"appointment_id": appt.ID},
		)
	}
	return nil
}
