package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/admin"
	admincancellations "app/handlers/admin/appointmentcancellations"
	adminreschedules "app/handlers/admin/appointmentreschedules"
	"app/handlers/clinicweb"
	"app/handlers/openapi"
	"app/handlers/registrations"
	"app/handlers/sessions"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", clinicweb.Index).Name("home")
	route.Get("/doctors", clinicweb.Doctors)
	route.Get("/doctors/{id}/availability", clinicweb.DoctorAvailability)
	route.Get("/doctors/{id}", clinicweb.ShowDoctor)
	route.Post("/appointments", clinicweb.Book)

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Patch("/appointments/{id}/cancel", clinicweb.Cancel)
		route.Patch("/appointments/{id}/reschedule", clinicweb.Reschedule)
		route.Get("/patients/{id}/appointments", clinicweb.PatientAppointments)

		route.Get("/my/appointments", clinicweb.MyAppointments)

		route.Get("/doctor/schedule", clinicweb.DoctorSchedule)
		route.Patch("/doctor/working-hours", clinicweb.UpdateWorkingHours)
		route.Post("/doctor/appointments", clinicweb.BookFollowUp)

		route.Get("/admin", clinicweb.AdminOverview)
		route.Get("/admin/appointments", clinicweb.AdminAppointmentsPage)
		route.Get("/admin/doctors", clinicweb.AdminDoctorsPage)
		route.Get("/admin/users", clinicweb.AdminUsersPage)
		route.Get("/admin/data/overview", admin.OverviewIndex)
		route.Get("/admin/data/appointments", admin.AppointmentsList)
		route.Post("/admin/data/appointments", admin.AppointmentsStore)
		route.Patch("/admin/data/appointments/{id}/reschedule", adminreschedules.Update)
		route.Patch("/admin/data/appointments/{id}/cancel", admincancellations.Update)
		route.Get("/admin/data/doctors", admin.DoctorsList)
		route.Post("/admin/data/doctors", admin.DoctorsStore)
		route.Patch("/admin/data/doctors/{id}", admin.DoctorsUpdate)
		route.Get("/admin/data/users", admin.UsersList)
		route.Patch("/admin/data/users/{id}/role", admin.UsersUpdateRole)
	})

	route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
		route.Get("/login", sessions.Create).Name("login")
		route.Post("/login", sessions.Store)
		route.Get("/register", registrations.Create).Name("register")
		route.Post("/register", registrations.Store)
	})
	route.Middleware(auth.Authenticate{}).Post("/logout", sessions.Destroy).Name("logout")

	route.Get("/openapi.json", openapi.Spec)
	route.Get("/docs", openapi.Docs)

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
