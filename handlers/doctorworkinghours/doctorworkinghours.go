package doctorworkinghours

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/models"
	"app/policies"
)

type updateRequest struct {
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
}

func Update(r *web.Request) *web.Response {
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
	if err := auth.Authorize(r, policies.ManageDoctor(*doctorID)); err != nil {
		return web.Fail(err)
	}

	var req updateRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	doctor, err := actions.UpdateWorkingHours(r, *doctorID, req.StartWorkingHour, req.EndWorkingHour)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(doctor)
}
