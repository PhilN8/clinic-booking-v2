package admin

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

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
