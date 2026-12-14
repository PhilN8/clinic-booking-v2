package doctorschedules

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/models"
	"app/policies"
)

func Index(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireDoctor()); err != nil {
		return web.Fail(err)
	}

	doctorID, _, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return apierr.Fail(err)
	}
	if doctorID == nil {
		return web.Abort(http.StatusForbidden)
	}

	doctor, err := actions.GetDoctor(r, *doctorID)
	if err != nil {
		return apierr.Fail(err)
	}
	appts, err := actions.ListDoctorAppointments(r, *doctorID)
	if err != nil {
		return apierr.Fail(err)
	}
	groups := actions.GroupAppointments(r, appts)
	patients, err := actions.PatientsForAppointments(r, appts)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{
		"doctor":       doctor,
		"appointments": groups.All,
		"upcoming":     groups.Upcoming,
		"past":         groups.Past,
		"patients":     patients,
	})
}
