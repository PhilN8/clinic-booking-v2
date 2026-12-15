package appointments

import (
	"log/slog"
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/handlers/apitokens"
	"app/logging"
	"app/models"
)

type bookRequest struct {
	DoctorID        int64   `json:"doctor_id"`
	PatientID       int64   `json:"patient_id"`
	PatientName     string  `json:"patient_name"`
	PatientEmail    *string `json:"patient_email"`
	PatientPhone    *string `json:"patient_phone"`
	AppointmentDate string  `json:"appointment_date"`
	StartTime       string  `json:"start_time"`
}

func Store(r *web.Request) *web.Response {
	var req bookRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}
	attrs := []slog.Attr{
		slog.Int64("doctor_id", req.DoctorID),
		slog.String("appointment_date", req.AppointmentDate),
		slog.String("start_time", req.StartTime),
	}
	if req.PatientID > 0 {
		attrs = append(attrs, slog.Int64("patient_id", req.PatientID))
	}
	logging.Add(r, attrs...)

	var user *models.User
	if r.BearerToken() != "" {
		u, err := apitokens.User(r)
		if err != nil {
			return apierr.Fail(err)
		}
		if u == nil {
			return web.Abort(http.StatusUnauthorized)
		}
		user = u
	} else if auth.ID(r) != "" {
		user = models.CurrentUser(r)
	}
	if user == nil {
		if req.PatientID > 0 && req.PatientName == "" {
			return web.Abort(http.StatusUnauthorized)
		}
		appt, err := actions.BookAppointmentForGuest(r, req.DoctorID, req.PatientName, req.PatientEmail, req.PatientPhone, req.AppointmentDate, req.StartTime)
		if err != nil {
			return apierr.Fail(err)
		}
		return web.Created(appt)
	}
	logging.Add(r, slog.Int64("user_id", user.ID), slog.String("user_role", user.Role))

	if user.IsPatient() {
		_, patientID, err := actions.UserLinks(r, user)
		if err != nil {
			return apierr.Fail(err)
		}
		if patientID == nil {
			return web.Abort(http.StatusForbidden)
		}
		if req.PatientID > 0 && req.PatientID != *patientID {
			return web.Abort(http.StatusForbidden)
		}
		appt, err := actions.BookAppointment(r, req.DoctorID, *patientID, req.AppointmentDate, req.StartTime)
		if err != nil {
			return apierr.Fail(err)
		}
		return web.Created(appt)
	}

	var appt models.Appointment
	var err error
	if req.PatientID > 0 {
		appt, err = actions.BookAppointment(r, req.DoctorID, req.PatientID, req.AppointmentDate, req.StartTime)
	} else {
		appt, err = actions.BookAppointmentForGuest(r, req.DoctorID, req.PatientName, req.PatientEmail, req.PatientPhone, req.AppointmentDate, req.StartTime)
	}
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}
