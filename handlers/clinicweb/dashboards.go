package clinicweb

import (
	"net/http"
	"strconv"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/policies"
	"app/services"
)

func MyAppointments(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequirePatient()); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	_, patientID, err := actions.UserLinks(r, user)
	if err != nil {
		return web.Fail(err)
	}
	if patientID == nil {
		return web.Abort(http.StatusForbidden)
	}

	patient, err := actions.GetPatient(r, *patientID)
	if err != nil {
		return failWeb(r, err)
	}
	appts, err := actions.ListPatientAllAppointments(r, *patientID)
	if err != nil {
		return web.Fail(err)
	}
	groups := actions.GroupAppointments(r, appts)
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	now := date.Now(r).In(loc)

	return inertia.Render("Clinic/MyAppointments", inertia.Props{
		"patient":        patient,
		"appointments":   groups.All,
		"upcoming":       groups.Upcoming,
		"past":           groups.Past,
		"doctors":        doctors,
		"todayDate":      now.Format("2006-01-02"),
		"maxBookingDate": now.AddDate(0, 0, actions.MemberBookingWindowDays).Format("2006-01-02"),
		"clinicTz":       loc.String(),
	})
}

func DoctorSchedule(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireDoctor()); err != nil {
		return web.Fail(err)
	}

	doctorID, _, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return web.Fail(err)
	}
	if doctorID == nil {
		return web.Abort(http.StatusForbidden)
	}

	doctor, err := actions.GetDoctor(r, *doctorID)
	if err != nil {
		return failWeb(r, err)
	}
	appts, err := actions.ListDoctorAppointments(r, *doctorID)
	if err != nil {
		return web.Fail(err)
	}
	groups := actions.GroupAppointments(r, appts)
	patients, err := actions.PatientsForAppointments(r, appts)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	now := date.Now(r).In(loc)

	return inertia.Render("Doctor/Schedule", inertia.Props{
		"doctor":         doctor,
		"appointments":   groups.All,
		"upcoming":       groups.Upcoming,
		"past":           groups.Past,
		"patients":       patients,
		"todayDate":      now.Format("2006-01-02"),
		"maxBookingDate": now.AddDate(0, 0, actions.MemberBookingWindowDays).Format("2006-01-02"),
		"clinicTz":       loc.String(),
	})
}

type workingHoursForm struct {
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
}

func UpdateWorkingHours(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireDoctor()); err != nil {
		return web.Fail(err)
	}

	doctorID, _, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return web.Fail(err)
	}
	if doctorID == nil {
		return web.Abort(http.StatusForbidden)
	}

	form, err := r.Bind[workingHoursForm]()
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.ManageDoctor(*doctorID)); err != nil {
		return web.Fail(err)
	}
	if _, err := actions.UpdateWorkingHours(r, *doctorID, form.StartWorkingHour, form.EndWorkingHour); err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Working hours updated.")
	return web.Back()
}

type followUpForm struct {
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func BookFollowUp(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireDoctor()); err != nil {
		return web.Fail(err)
	}

	doctorID, _, err := actions.UserLinks(r, models.CurrentUser(r))
	if err != nil {
		return web.Fail(err)
	}
	if doctorID == nil {
		return web.Abort(http.StatusForbidden)
	}

	form, err := r.Bind[followUpForm]()
	if err != nil {
		return web.Fail(err)
	}
	appt, err := actions.BookAppointment(r, *doctorID, form.PatientID, form.AppointmentDate, form.StartTime)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Follow-up booked for "+appt.AppointmentDate+" at "+appt.StartTime+".")
	return web.Redirect("/doctor/schedule")
}

func AdminDashboard(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}
	users, err := actions.ListUsers(r)
	if err != nil {
		return web.Fail(err)
	}
	appts, err := actions.ListAllAppointments(r)
	if err != nil {
		return web.Fail(err)
	}
	patients, err := actions.ListPatients(r)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	now := date.Now(r).In(loc)

	return inertia.Render("Admin/Dashboard", inertia.Props{
		"doctors":      doctors,
		"users":        users,
		"appointments": appts,
		"patients":     patients,
		"todayDate":    now.Format("2006-01-02"),
		"clinicTz":     loc.String(),
	})
}

type adminDoctorForm struct {
	Name             string `json:"name"`
	Email            string `json:"email"`
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
	CreateUser       bool   `json:"create_user"`
}

func AdminDoctorStore(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[adminDoctorForm]()
	if err != nil {
		return web.Fail(err)
	}
	hashed, err := hash.Make(r, "password")
	if err != nil {
		return web.Fail(err)
	}
	doctor, err := actions.CreateDoctor(r, form.Name, form.Email, form.StartWorkingHour, form.EndWorkingHour, form.CreateUser, hashed)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Doctor "+doctor.Name+" created.")
	return web.Back()
}

func AdminDoctorUpdate(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}
	form, err := r.Bind[adminDoctorForm]()
	if err != nil {
		return web.Fail(err)
	}
	doctor, err := actions.UpdateDoctor(r, id, form.Name, form.StartWorkingHour, form.EndWorkingHour)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Doctor "+doctor.Name+" updated.")
	return web.Back()
}

type userRoleForm struct {
	Role string `json:"role"`
}

func AdminUserRoleUpdate(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}
	form, err := r.Bind[userRoleForm]()
	if err != nil {
		return web.Fail(err)
	}
	if _, err := actions.UpdateUserRole(r, id, form.Role); err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "User role updated.")
	return web.Back()
}

type adminBookingForm struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func AdminBookAppointment(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[adminBookingForm]()
	if err != nil {
		return web.Fail(err)
	}
	appt, err := actions.BookAppointment(r, form.DoctorID, form.PatientID, form.AppointmentDate, form.StartTime)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Appointment booked for "+appt.AppointmentDate+" at "+appt.StartTime+".")
	return web.Back()
}
