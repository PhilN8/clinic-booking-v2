package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/admin"
	"app/handlers/apitokens"
	"app/handlers/appointmentcancellations"
	"app/handlers/appointmentreschedules"
	"app/handlers/appointments"
	"app/handlers/doctorappointments"
	"app/handlers/doctoravailability"
	"app/handlers/doctors"
	"app/handlers/doctorschedules"
	"app/handlers/doctorworkinghours"
	"app/handlers/health"
	"app/handlers/patientappointments"
	"app/handlers/patientdashboard"
	"app/logging"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)
	route.Get("/healthz", health.Show)

	route.Post("/auth/register", apitokens.Register)
	route.Post("/auth/login", apitokens.Store)

	route.Group(func(route *routing.Router) {
		route.Get("/doctors", doctors.Index)
		route.Get("/doctors/{id}", doctors.Show)
		route.Get("/doctors/{id}/availability", doctoravailability.Show)
		route.Post("/appointments", appointments.Store)
	})

	route.Middleware(auth.Via(apitokens.User), auth.Authenticate{}, logging.RecordActor{}).Group(func(route *routing.Router) {
		route.Get("/auth/me", apitokens.Show)
		route.Post("/auth/logout", apitokens.Destroy)

		route.Patch("/appointments/{id}/cancel", appointmentcancellations.Update)
		route.Patch("/appointments/{id}/reschedule", appointmentreschedules.Update)
		route.Get("/patients/{id}/appointments", patientappointments.Index)

		route.Get("/my/appointments", patientdashboard.Index)

		route.Get("/doctor/schedule", doctorschedules.Index)
		route.Patch("/doctor/working-hours", doctorworkinghours.Update)
		route.Post("/doctor/appointments", doctorappointments.Store)

		route.Get("/admin/doctors", admin.DoctorsIndex)
		route.Post("/admin/doctors", admin.DoctorsStore)
		route.Patch("/admin/doctors/{id}", admin.DoctorsUpdate)
		route.Get("/admin/appointments", admin.AppointmentsIndex)
		route.Post("/admin/appointments", admin.AppointmentsStore)
		route.Get("/admin/users", admin.UsersIndex)
		route.Patch("/admin/users/{id}/role", admin.UsersUpdateRole)
	})
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
