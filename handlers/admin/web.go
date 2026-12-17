package admin

import (
	"strconv"
	"strings"

	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

func parseOptionalPositiveInt(raw string, name string) (int64, error) {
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
	doctorID, err := parseOptionalPositiveInt(q.Get("doctor_id"), "doctor_id")
	if err != nil {
		return apierr.Fail(err)
	}
	page, err := parseOptionalPositiveInt(q.Get("page"), "page")
	if err != nil {
		return apierr.Fail(err)
	}
	perPage, err := parseOptionalPositiveInt(q.Get("per_page"), "per_page")
	if err != nil {
		return apierr.Fail(err)
	}

	result, err := actions.ListAdminAppointments(r, actions.AdminAppointmentFilter{
		Query:    q.Get("q"),
		Status:   q.Get("status"),
		DoctorID: doctorID,
		DateFrom: q.Get("date_from"),
		DateTo:   q.Get("date_to"),
		Page:     int(page),
		PerPage:  int(perPage),
	})
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(result)
}

func DoctorsList(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	q := r.URL.Query()
	page, err := parseOptionalPositiveInt(q.Get("page"), "page")
	if err != nil {
		return apierr.Fail(err)
	}
	perPage, err := parseOptionalPositiveInt(q.Get("per_page"), "per_page")
	if err != nil {
		return apierr.Fail(err)
	}

	result, err := actions.ListAdminDoctors(r, actions.AdminDoctorFilter{
		Query:   q.Get("q"),
		Page:    int(page),
		PerPage: int(perPage),
	})
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(result)
}

func UsersList(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	q := r.URL.Query()
	page, err := parseOptionalPositiveInt(q.Get("page"), "page")
	if err != nil {
		return apierr.Fail(err)
	}
	perPage, err := parseOptionalPositiveInt(q.Get("per_page"), "per_page")
	if err != nil {
		return apierr.Fail(err)
	}

	result, err := actions.ListAdminUsers(r, actions.AdminUserFilter{
		Query:   q.Get("q"),
		Role:    q.Get("role"),
		Page:    int(page),
		PerPage: int(perPage),
	})
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(result)
}
