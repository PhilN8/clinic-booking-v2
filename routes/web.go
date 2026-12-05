package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/clinicweb"
	"app/handlers/openapi"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", clinicweb.Index)
	route.Get("/doctors/{id}", clinicweb.ShowDoctor)
	route.Post("/appointments", clinicweb.Book)
	route.Patch("/appointments/{id}/cancel", clinicweb.Cancel)
	route.Patch("/appointments/{id}/reschedule", clinicweb.Reschedule)
	route.Get("/patients/{id}/appointments", clinicweb.PatientAppointments)

	route.Get("/openapi.json", openapi.Spec)
	route.Get("/docs", openapi.Docs)

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
