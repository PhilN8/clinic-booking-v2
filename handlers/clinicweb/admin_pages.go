package clinicweb

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/actions"
	"app/policies"
	"app/services"
)

func adminBootProps(r *web.Request) inertia.Props {
	loc := services.From(r).ClinicLoc
	now := date.Now(r).In(loc)
	return inertia.Props{
		"todayDate":      now.Format("2006-01-02"),
		"maxBookingDate": now.AddDate(0, 0, actions.MemberBookingWindowDays).Format("2006-01-02"),
		"maxBookingDays": actions.MemberBookingWindowDays,
		"clinicTz":       loc.String(),
	}
}

func AdminOverview(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}
	return inertia.Render("Admin/Overview", adminBootProps(r))
}

func AdminAppointmentsPage(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}
	return inertia.Render("Admin/Appointments", adminBootProps(r))
}

func AdminDoctorsPage(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}
	return inertia.Render("Admin/Doctors", adminBootProps(r))
}

func AdminUsersPage(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}
	return inertia.Render("Admin/Users", adminBootProps(r))
}
