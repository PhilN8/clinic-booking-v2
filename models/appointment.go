package models

import "time"

type AppointmentStatus string

const (
	StatusBooked    AppointmentStatus = "booked"
	StatusCancelled AppointmentStatus = "cancelled"
)

type Appointment struct {
	ID                 int64             `json:"id"`
	DoctorID           int64             `json:"doctor_id"`
	PatientID          int64             `json:"patient_id"`
	AppointmentDate    string            `json:"appointment_date"`
	StartTime          string            `json:"start_time"`
	EndTime            string            `json:"end_time"`
	Status             AppointmentStatus `json:"status"`
	CancellationReason *string           `json:"cancellation_reason"`
	CancelledAt        *time.Time        `json:"cancelled_at"`
	CreatedAt          time.Time         `json:"created_at"`
	RescheduledFromID  *int64            `json:"rescheduled_from_id"`
}
