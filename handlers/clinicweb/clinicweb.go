package clinicweb

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"

	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/actions"
	"app/services"
)

func Index(r *web.Request) *web.Response {
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}
	patients, err := actions.ListPatients(r)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	today := date.Now(r).In(loc).Format("2006-01-02")

	return inertia.Render("Clinic/Index", inertia.Props{
		"doctors":   doctors,
		"patients":  patients,
		"todayDate": today,
		"clinicTz":  loc.String(),
	})
}

func ShowDoctor(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}

	doctor, err := actions.GetDoctor(r, id)
	if err != nil {
		return failWeb(r, err)
	}
	patients, err := actions.ListPatients(r)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	today := date.Now(r).In(loc).Format("2006-01-02")
	selectedDate := r.URL.Query().Get("date")
	if selectedDate == "" {
		selectedDate = today
	}

	slots, slotErr := actions.GetDoctorAvailability(r, id, selectedDate)
	var dateError string
	if slotErr != nil {
		var apiErr *actions.APIError
		if errors.As(slotErr, &apiErr) {
			dateError = apiErr.Message
		} else {
			return web.Fail(slotErr)
		}
		slots = []actions.Slot{}
	}

	return inertia.Render("Clinic/Doctor", inertia.Props{
		"doctor":    doctor,
		"patients":  patients,
		"date":      selectedDate,
		"todayDate": today,
		"slots":     slots,
		"dateError": dateError,
		"clinicTz":  loc.String(),
	})
}

type bookForm struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func Book(r *web.Request) *web.Response {
	form, err := r.Bind[bookForm]()
	if err != nil {
		return web.Fail(err)
	}

	appt, err := actions.BookAppointment(r, form.DoctorID, form.PatientID, form.AppointmentDate, form.StartTime)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", fmt.Sprintf("Booked %s–%s on %s.", appt.StartTime, appt.EndTime, appt.AppointmentDate))
	return web.Redirect(fmt.Sprintf("/patients/%d/appointments", appt.PatientID))
}

func PatientAppointments(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}

	patient, err := actions.GetPatient(r, id)
	if err != nil {
		return failWeb(r, err)
	}
	patients, err := actions.ListPatients(r)
	if err != nil {
		return web.Fail(err)
	}
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}

	includeCancelled := r.URL.Query().Get("include_cancelled") == "true"
	appts, err := actions.ListPatientAppointments(r, id, includeCancelled)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	today := date.Now(r).In(loc).Format("2006-01-02")

	return inertia.Render("Clinic/Appointments", inertia.Props{
		"patient":          patient,
		"patients":         patients,
		"doctors":          doctors,
		"appointments":     appts,
		"includeCancelled": includeCancelled,
		"todayDate":        today,
		"clinicTz":         loc.String(),
	})
}

type cancelForm struct {
	Reason string `json:"reason"`
}

func Cancel(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}

	form, _ := r.Bind[cancelForm]()
	var reason *string
	if form.Reason != "" {
		reason = &form.Reason
	}

	if _, err := actions.CancelAppointment(r, id, reason); err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", "Appointment cancelled. The slot is now open again.")
	return web.Back()
}

type rescheduleForm struct {
	NewAppointmentDate string `json:"new_appointment_date"`
	NewStartTime       string `json:"new_start_time"`
}

func Reschedule(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}

	form, err := r.Bind[rescheduleForm]()
	if err != nil {
		return web.Fail(err)
	}

	appt, err := actions.RescheduleAppointment(r, id, form.NewAppointmentDate, form.NewStartTime)
	if err != nil {
		return backWithError(r, err)
	}

	inertia.Flash(r, "success", fmt.Sprintf("Rescheduled to %s at %s–%s.", appt.AppointmentDate, appt.StartTime, appt.EndTime))
	return web.Back()
}

func failWeb(r *web.Request, err error) *web.Response {
	var apiErr *actions.APIError
	if errors.As(err, &apiErr) {
		return web.Abort(apiErr.Status)
	}
	return web.Fail(err)
}

func backWithError(r *web.Request, err error) *web.Response {
	var apiErr *actions.APIError
	if errors.As(err, &apiErr) {
		inertia.Flash(r, "error", apiErr.Message)
		return web.Back()
	}
	return web.Fail(err)
}
