package appointmentcancellations

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

type cancelRequest struct {
	AppointmentID *int64  `json:"appointment_id"`
	Reason        *string `json:"reason"`
}

func Update(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	var req cancelRequest
	if err := apierr.DecodeJSON(r, &req, true); err != nil {
		return apierr.Fail(err)
	}

	if req.AppointmentID != nil && *req.AppointmentID != id {
		return apierr.Fail(actions.ErrInvalidRequest("appointment_id in body does not match path id"))
	}

	appt, err := actions.CancelAppointment(r, id, req.Reason)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}
