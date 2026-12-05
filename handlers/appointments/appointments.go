package appointments

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

type bookRequest struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func Store(r *web.Request) *web.Response {
	var req bookRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.BookAppointment(r, req.DoctorID, req.PatientID, req.AppointmentDate, req.StartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}
