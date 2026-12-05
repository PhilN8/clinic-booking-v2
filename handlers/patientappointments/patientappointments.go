package patientappointments

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

func Index(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	includeCancelled := r.URL.Query().Get("include_cancelled") == "true"
	appts, err := actions.ListPatientAppointments(r, id, includeCancelled)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{
		"patient_id":   id,
		"appointments": appts,
	})
}
