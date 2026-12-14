package doctorappointments

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/models"
	"app/policies"
)

type bookRequest struct {
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func Store(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireDoctor()); err != nil {
		return web.Fail(err)
	}

	doctorID, _, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return apierr.Fail(err)
	}
	if doctorID == nil {
		return web.Abort(http.StatusForbidden)
	}

	var req bookRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.BookAppointment(r, *doctorID, req.PatientID, req.AppointmentDate, req.StartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}
