package doctoravailability

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

func Show(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	dateStr := r.URL.Query().Get("date")
	slots, err := actions.GetDoctorAvailability(r, id, dateStr)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{
		"doctor_id": id,
		"date":      dateStr,
		"slots":     slots,
	})
}
