package doctoravailability

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/handlers/apitokens"
)

func Show(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	maxDays := actions.GuestBookingWindowDays
	if user, err := apitokens.User(r); err == nil && user != nil {
		maxDays = actions.MemberBookingWindowDays
	}

	dateStr := r.URL.Query().Get("date")
	slots, err := actions.GetDoctorAvailabilityWithWindow(r, id, dateStr, maxDays)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{
		"doctor_id": id,
		"date":      dateStr,
		"slots":     slots,
	})
}
