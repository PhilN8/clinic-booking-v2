package appointmentreschedules

import (
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/logging"
	"app/policies"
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
	logging.Add(r, slog.Int64("appointment_id", id))

	var req rescheduleRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}
	logging.Add(r,
		slog.String("new_appointment_date", req.NewAppointmentDate),
		slog.String("new_start_time", req.NewStartTime),
	)

	existing, err := actions.GetAppointment(r, id)
	if err != nil {
		return apierr.Fail(err)
	}
	logging.Add(r,
		slog.Int64("doctor_id", existing.DoctorID),
		slog.Int64("patient_id", existing.PatientID),
		slog.String("original_appointment_date", existing.AppointmentDate),
		slog.String("original_start_time", existing.StartTime),
	)
	if err := auth.Authorize(r, policies.ManageAppointment(&existing)); err != nil {
		return web.Fail(err)
	}

	appt, err := actions.RescheduleAppointment(r, id, req.NewAppointmentDate, req.NewStartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}
