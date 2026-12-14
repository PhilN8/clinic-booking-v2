package patientdashboard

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
	if err := auth.Authorize(r, policies.RequirePatient()); err != nil {
		return web.Fail(err)
	}

	_, patientID, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return apierr.Fail(err)
	}
	if patientID == nil {
		return web.Abort(http.StatusForbidden)
	}

	patient, err := actions.GetPatient(r, *patientID)
	if err != nil {
		return apierr.Fail(err)
	}
	appts, err := actions.ListPatientAllAppointments(r, *patientID)
	if err != nil {
		return apierr.Fail(err)
	}
	groups := actions.GroupAppointments(r, appts)

	return web.JSON(map[string]any{
		"patient":      patient,
		"appointments": groups.All,
		"upcoming":     groups.Upcoming,
		"past":         groups.Past,
	})
}
