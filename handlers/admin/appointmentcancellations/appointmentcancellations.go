package appointmentcancellations

import (
	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/policies"
)

type request struct {
	Reason *string `json:"reason"`
}

func Update(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	var req request
	if err := apierr.DecodeJSON(r, &req, true); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.CancelAppointment(r, id, req.Reason)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}
