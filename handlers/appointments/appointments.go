package appointments

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/handlers/apitokens"
	"app/models"
)

type bookRequest struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	PatientName     string `json:"patient_name"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func Store(r *web.Request) *web.Response {
	var req bookRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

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
		appt, err := actions.BookAppointmentForGuest(r, req.DoctorID, req.PatientName, req.AppointmentDate, req.StartTime)
		if err != nil {
			return apierr.Fail(err)
		}
		return web.Created(appt)
	}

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
		appt, err = actions.BookAppointmentForGuest(r, req.DoctorID, req.PatientName, req.AppointmentDate, req.StartTime)
	}
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}
