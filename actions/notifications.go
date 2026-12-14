package actions

import (
	"context"
	"fmt"

	"go.laravel.com/db"
	"go.laravel.com/mail"

	"app/mails"
	"app/models"
)

type AppointmentChange string

const (
	AppointmentBooked      AppointmentChange = "booked"
	AppointmentCancelled   AppointmentChange = "cancelled"
	AppointmentRescheduled AppointmentChange = "rescheduled"
)

func NotifyAppointmentChange(ctx context.Context, appt models.Appointment, change AppointmentChange, previous *models.Appointment) error {
	patient, err := db.SelectOne[models.Patient](ctx, "SELECT id, user_id, name FROM patients WHERE id = ?", appt.PatientID)
	if err != nil {
		return fmt.Errorf("load patient %d for notification: %w", appt.PatientID, err)
	}
	if patient.UserID == nil {
		return nil
	}

	user, err := db.SelectOne[models.User](ctx, "SELECT id, name, email, role FROM users WHERE id = ?", *patient.UserID)
	if err != nil {
		return fmt.Errorf("load user %d for notification: %w", *patient.UserID, err)
	}
	doctor, err := GetDoctor(ctx, appt.DoctorID)
	if err != nil {
		return err
	}

	notification := mails.AppointmentNotification{
		Action:              string(change),
		PatientName:         patient.Name,
		DoctorName:          doctor.Name,
		Appointment:         appt,
		PreviousAppointment: previous,
	}

	return mail.To(mail.Addr(user.Email, user.Name)).Queue(ctx, notification)
}
