package appointmentcancellations

import (
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/logging"
	"app/policies"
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
	logging.Add(r, slog.Int64("appointment_id", id))

	var req cancelRequest
	if err := apierr.DecodeJSON(r, &req, true); err != nil {
		return apierr.Fail(err)
	}

	if req.AppointmentID != nil && *req.AppointmentID != id {
		return apierr.Fail(actions.ErrInvalidRequest("appointment_id in body does not match path id"))
	}
	if req.Reason != nil {
		logging.Add(r, slog.String("cancellation_reason", *req.Reason))
	}

	existing, err := actions.GetAppointment(r, id)
	if err != nil {
		return apierr.Fail(err)
	}
	logging.Add(r,
		slog.Int64("doctor_id", existing.DoctorID),
		slog.Int64("patient_id", existing.PatientID),
	)
	if err := auth.Authorize(r, policies.ManageAppointment(&existing)); err != nil {
		return web.Fail(err)
	}

	appt, err := actions.CancelAppointment(r, id, req.Reason)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}
