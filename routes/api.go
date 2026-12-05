package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/appointmentcancellations"
	"app/handlers/appointmentreschedules"
	"app/handlers/appointments"
	"app/handlers/doctoravailability"
	"app/handlers/doctors"
	"app/handlers/health"
	"app/handlers/patientappointments"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)
	route.Get("/healthz", health.Show)

	route.Get("/doctors", doctors.Index)
	route.Get("/doctors/{id}", doctors.Show)
	route.Get("/doctors/{id}/availability", doctoravailability.Show)

	route.Post("/appointments", appointments.Store)
	route.Patch("/appointments/{id}/cancel", appointmentcancellations.Update)
	route.Patch("/appointments/{id}/reschedule", appointmentreschedules.Update)

	route.Get("/patients/{id}/appointments", patientappointments.Index)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
