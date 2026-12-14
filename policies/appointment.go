package policies

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/db"

	"app/models"
)

func ViewPatientAppointments(patientID int64) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if user.IsAdmin() {
			return nil
		}
		if !user.IsPatient() {
			return auth.Allow(false)
		}

		linkedID, err := db.SelectOne[int64](ctx, "SELECT id FROM patients WHERE user_id = ?", user.ID)
		if err != nil {
			return auth.Allow(false)
		}

		return auth.Allow(linkedID == patientID)
	}
}

func ManageAppointment(appt *models.Appointment) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if user.IsAdmin() {
			return nil
		}

		if user.IsPatient() {
			linkedID, err := db.SelectOne[int64](ctx, "SELECT id FROM patients WHERE user_id = ?", user.ID)
			return auth.Allow(err == nil && linkedID == appt.PatientID)
		}

		if user.IsDoctor() {
			linkedID, err := db.SelectOne[int64](ctx, "SELECT id FROM doctors WHERE user_id = ?", user.ID)
			return auth.Allow(err == nil && linkedID == appt.DoctorID)
		}

		return auth.Allow(false)
	}
}
