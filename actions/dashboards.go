package actions

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"

	"app/models"
	"app/services"
)

type AppointmentGroups struct {
	All      []models.Appointment `json:"all"`
	Upcoming []models.Appointment `json:"upcoming"`
	Past     []models.Appointment `json:"past"`
}

func GroupAppointments(ctx context.Context, appts []models.Appointment) AppointmentGroups {
	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)

	groups := AppointmentGroups{
		All:      appts,
		Upcoming: make([]models.Appointment, 0, len(appts)),
		Past:     make([]models.Appointment, 0, len(appts)),
	}
	for _, appt := range appts {
		if appt.Status == models.StatusBooked && isUpcoming(appt, now, loc) {
			groups.Upcoming = append(groups.Upcoming, appt)
			continue
		}
		groups.Past = append(groups.Past, appt)
	}

	return groups
}

func isUpcoming(appt models.Appointment, now time.Time, loc *time.Location) bool {
	d, err := ParseDate(appt.AppointmentDate)
	if err != nil {
		return false
	}
	mins, err := ParseClockTime(appt.StartTime)
	if err != nil {
		return false
	}
	return !SlotInstant(d, mins, loc).Before(now)
}

func GetAppointment(ctx context.Context, id int64) (models.Appointment, error) {
	if id <= 0 {
		return models.Appointment{}, ErrInvalidRequest("appointment id must be a positive integer")
	}

	appt, err := db.SelectOne[models.Appointment](ctx, "SELECT "+appointmentColumns+" FROM appointments WHERE id = ?", id)
	if db.IsNotFound(err) {
		return models.Appointment{}, NewAPIError(http.StatusNotFound, CodeAppointmentNotFound, fmt.Sprintf("appointment %d not found", id), map[string]any{"appointment_id": id})
	}
	if err != nil {
		return models.Appointment{}, fmt.Errorf("get appointment %d: %w", id, err)
	}

	return appt, nil
}

func ListPatientAllAppointments(ctx context.Context, patientID int64) ([]models.Appointment, error) {
	if _, err := GetPatient(ctx, patientID); err != nil {
		return nil, err
	}
	return listAppointments(ctx, "patient_id", patientID)
}

func ListDoctorAppointments(ctx context.Context, doctorID int64) ([]models.Appointment, error) {
	if _, err := GetDoctor(ctx, doctorID); err != nil {
		return nil, err
	}
	return listAppointments(ctx, "doctor_id", doctorID)
}

func ListAllAppointments(ctx context.Context) ([]models.Appointment, error) {
	return listAppointments(ctx, "", 0)
}

func listAppointments(ctx context.Context, column string, id int64) ([]models.Appointment, error) {
	query := "SELECT " + appointmentColumns + " FROM appointments"
	if column != "" {
		query += " WHERE " + column + " = ?"
	}
	query += " ORDER BY appointment_date ASC, start_time ASC, id ASC"

	var (
		appts []models.Appointment
		err   error
	)
	if column == "" {
		appts, err = db.Select[models.Appointment](ctx, query)
	} else {
		appts, err = db.Select[models.Appointment](ctx, query, id)
	}
	if err != nil {
		return nil, fmt.Errorf("list appointments: %w", err)
	}
	if appts == nil {
		appts = []models.Appointment{}
	}

	return appts, nil
}

func PatientsForAppointments(ctx context.Context, appts []models.Appointment) ([]models.PatientContact, error) {
	seen := make(map[int64]bool)
	patients := make([]models.PatientContact, 0)
	for _, appt := range appts {
		if seen[appt.PatientID] {
			continue
		}
		seen[appt.PatientID] = true

		patient, err := GetPatient(ctx, appt.PatientID)
		if err != nil {
			return nil, err
		}
		patients = append(patients, models.PatientContact{
			ID: patient.ID, Name: patient.Name, Email: patient.Email, Phone: patient.Phone,
		})
	}

	return patients, nil
}
