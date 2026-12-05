package doctors

import (
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
)

func Index(r *web.Request) *web.Response {
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{"doctors": doctors})
}

func Show(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	doctor, err := actions.GetDoctor(r, id)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(doctor)
}
