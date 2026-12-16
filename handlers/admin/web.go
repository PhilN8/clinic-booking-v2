package admin

import (
	"strconv"
	"strings"

	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

func parseOptionalInt64(raw string, name string) (int64, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0, nil
	}
	val, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || val <= 0 {
		return 0, actions.ErrInvalidRequest(name + " must be a positive integer")
	}
	return val, nil
}

func parseOptionalInt(raw string, name string) (int, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0, nil
	}
	val, err := strconv.Atoi(raw)
	if err != nil || val <= 0 {
		return 0, actions.ErrInvalidRequest(name + " must be a positive integer")
	}
	return val, nil
}

func OverviewIndex(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	overview, err := actions.GetAdminOverview(r)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(overview)
}

func AppointmentsList(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	q := r.URL.Query()
	doctorID, err := parseOptionalInt64(q.Get("doctor_id"), "doctor_id")
	if err != nil {
		return apierr.Fail(err)
	}
	page, err := parseOptionalInt(q.Get("page"), "page")
	if err != nil {
		return apierr.Fail(err)
	}
	perPage, err := parseOptionalInt(q.Get("per_page"), "per_page")
	if err != nil {
		return apierr.Fail(err)
	}

	result, err := actions.ListAdminAppointments(r, actions.AdminAppointmentFilter{
		Query:    q.Get("q"),
		Status:   q.Get("status"),
		DoctorID: doctorID,
		DateFrom: q.Get("date_from"),
		DateTo:   q.Get("date_to"),
		Page:     page,
		PerPage:  perPage,
	})
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(result)
}

type bookAppointmentWebRequest struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func AppointmentsBook(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	var req bookAppointmentWebRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.BookAppointment(r, req.DoctorID, req.PatientID, req.AppointmentDate, req.StartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}

type cancelAppointmentWebRequest struct {
	Reason *string `json:"reason"`
}

func AppointmentsCancel(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	var req cancelAppointmentWebRequest
	if err := apierr.DecodeJSON(r, &req, true); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.CancelAppointment(r, id, req.Reason)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}

type rescheduleAppointmentWebRequest struct {
	NewAppointmentDate string `json:"new_appointment_date"`
	NewStartTime       string `json:"new_start_time"`
}

func AppointmentsReschedule(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	var req rescheduleAppointmentWebRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.RescheduleAppointment(r, id, req.NewAppointmentDate, req.NewStartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(appt)
}

func DoctorsList(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	q := r.URL.Query()
	page, err := parseOptionalInt(q.Get("page"), "page")
	if err != nil {
		return apierr.Fail(err)
	}
	perPage, err := parseOptionalInt(q.Get("per_page"), "per_page")
	if err != nil {
		return apierr.Fail(err)
	}

	result, err := actions.ListAdminDoctors(r, actions.AdminDoctorFilter{
		Query:   q.Get("q"),
		Page:    page,
		PerPage: perPage,
	})
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(result)
}
