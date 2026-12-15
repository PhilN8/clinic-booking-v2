package mails

import (
	"fmt"

	"go.laravel.com/mail"

	"app/models"
)

type AppointmentNotification struct {
	Action              string              `json:"action"`
	PatientName         string              `json:"patient_name"`
	DoctorName          string              `json:"doctor_name"`
	Appointment         models.Appointment  `json:"appointment"`
	PreviousAppointment *models.Appointment `json:"previous_appointment,omitempty"`
	CanManage           bool                `json:"can_manage"`
}

func (m AppointmentNotification) Build() mail.Message {
	subject := fmt.Sprintf("Appointment %s: %s at %s", m.Action, m.Appointment.AppointmentDate, m.Appointment.StartTime)
	switch m.Action {
	case "booked":
		subject = fmt.Sprintf("Appointment confirmed: %s at %s with %s", m.Appointment.AppointmentDate, m.Appointment.StartTime, m.DoctorName)
	case "cancelled":
		subject = fmt.Sprintf("Appointment cancelled: %s at %s", m.Appointment.AppointmentDate, m.Appointment.StartTime)
	case "rescheduled":
		subject = fmt.Sprintf("Appointment rescheduled: %s at %s with %s", m.Appointment.AppointmentDate, m.Appointment.StartTime, m.DoctorName)
	}

	return mail.Message{
		Subject: subject,
		View:    "mails.appointment-notification",
		Data:    m,
	}
}
