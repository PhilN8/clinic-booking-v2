package appointmentreschedules

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

type rescheduleRequest struct {
	NewAppointmentDate string `json:"new_appointment_date"`
	NewStartTime       string `json:"new_start_time"`
}

func Update(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	var req rescheduleRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.RescheduleAppointment(r, id, req.NewAppointmentDate, req.NewStartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}
