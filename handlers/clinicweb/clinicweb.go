package clinicweb

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/logging"
	"app/models"
	"app/policies"
	"app/services"
)

func Index(r *web.Request) *web.Response {
	loc := services.From(r).ClinicLoc

	return inertia.Render("Clinic/Home", inertia.Props{
		"clinicTz": loc.String(),
	})
}

func Doctors(r *web.Request) *web.Response {
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}

	loc := services.From(r).ClinicLoc
	today := date.Now(r).In(loc).Format("2006-01-02")

	return inertia.Render("Clinic/Index", inertia.Props{
		"doctors":   doctors,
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

	loc := services.From(r).ClinicLoc
	now := date.Now(r).In(loc)
	today := now.Format("2006-01-02")
	selectedDate := r.URL.Query().Get("date")
	if selectedDate == "" {
		selectedDate = today
	}

	maxDays := actions.GuestBookingWindowDays
	if models.CurrentUser(r) != nil {
		maxDays = actions.MemberBookingWindowDays
	}
	maxDate := now.AddDate(0, 0, maxDays).Format("2006-01-02")

	return inertia.Render("Clinic/Doctor", inertia.Props{
		"doctor":         doctor,
		"date":           selectedDate,
		"todayDate":      today,
		"maxBookingDays": maxDays,
		"maxBookingDate": maxDate,
		"clinicTz":       loc.String(),
	})
}

func DoctorAvailability(r *web.Request) *web.Response {
	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}

	maxDays := actions.GuestBookingWindowDays
	if models.CurrentUser(r) != nil {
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

type bookForm struct {
	DoctorID        int64   `json:"doctor_id"`
	PatientID       int64   `json:"patient_id"`
	PatientName     string  `json:"patient_name"`
	PatientEmail    *string `json:"patient_email" transform:"lowercase"`
	PatientPhone    *string `json:"patient_phone"`
	AppointmentDate string  `json:"appointment_date"`
	StartTime       string  `json:"start_time"`
}

func (f *bookForm) Rules(r *web.Request) (validation.Rules, error) {
	user := models.CurrentUser(r)
	guestBooking := user == nil || (!user.IsPatient() && f.PatientID <= 0)
	if guestBooking {
		return validation.For(f,
			rule.Field(&f.DoctorID, rule.Required),
			rule.Field(&f.PatientName, rule.Required, rule.Max(255)),
			rule.Field(&f.PatientEmail,
				rule.When(f.PatientPhone == nil, rule.Required),
				rule.Email,
				rule.Max(255),
			),
			rule.Field(&f.PatientPhone,
				rule.When(f.PatientEmail == nil, rule.Required),
				rule.Max(50),
			),
			rule.Field(&f.AppointmentDate, rule.Required),
			rule.Field(&f.StartTime, rule.Required),
		), nil
	}

	return validation.For(f,
		rule.Field(&f.DoctorID, rule.Required),
		rule.Field(&f.AppointmentDate, rule.Required),
		rule.Field(&f.StartTime, rule.Required),
	), nil
}

func Book(r *web.Request) *web.Response {
	wantsJSON := r.WantsJSON()
	form, err := r.Validate[bookForm]()
	if err != nil {
		return web.Fail(err)
	}
	attrs := []slog.Attr{
		slog.Int64("doctor_id", form.DoctorID),
		slog.String("appointment_date", form.AppointmentDate),
		slog.String("start_time", form.StartTime),
	}
	if form.PatientID > 0 {
		attrs = append(attrs, slog.Int64("patient_id", form.PatientID))
	}
	logging.Add(r, attrs...)

	user := models.CurrentUser(r)
	if user == nil {
		appt, err := actions.BookAppointmentForGuest(r, form.DoctorID, form.PatientName, form.PatientEmail, form.PatientPhone, form.AppointmentDate, form.StartTime)
		if err != nil {
			return bookError(r, err, wantsJSON)
		}
		if wantsJSON {
			return web.Created(appt)
		}
		inertia.Flash(r, "success", fmt.Sprintf("Booked %s–%s on %s for %s.", appt.StartTime, appt.EndTime, appt.AppointmentDate, form.PatientName))
		return web.Redirect(fmt.Sprintf("/doctors/%d?date=%s", appt.DoctorID, appt.AppointmentDate))
	}

	if user.IsPatient() {
		_, patientID, err := actions.UserLinks(r, user)
		if err != nil {
			if wantsJSON {
				return apierr.Fail(err)
			}
			return web.Fail(err)
		}
		if patientID == nil {
			return web.Abort(http.StatusForbidden)
		}
		appt, err := actions.BookAppointment(r, form.DoctorID, *patientID, form.AppointmentDate, form.StartTime)
		if err != nil {
			return bookError(r, err, wantsJSON)
		}
		if wantsJSON {
			return web.Created(appt)
		}
		inertia.Flash(r, "success", fmt.Sprintf("Booked %s–%s on %s.", appt.StartTime, appt.EndTime, appt.AppointmentDate))
		return web.Redirect("/my/appointments")
	}

	var appt models.Appointment
	if form.PatientID > 0 {
		appt, err = actions.BookAppointment(r, form.DoctorID, form.PatientID, form.AppointmentDate, form.StartTime)
	} else {
		appt, err = actions.BookAppointmentForGuestWithWindow(r, form.DoctorID, form.PatientName, form.PatientEmail, form.PatientPhone, form.AppointmentDate, form.StartTime, actions.MemberBookingWindowDays)
	}
	if err != nil {
		return bookError(r, err, wantsJSON)
	}
	if wantsJSON {
		return web.Created(appt)
	}

	inertia.Flash(r, "success", fmt.Sprintf("Booked %s–%s on %s.", appt.StartTime, appt.EndTime, appt.AppointmentDate))
	return web.Redirect(fmt.Sprintf("/patients/%d/appointments", appt.PatientID))
}

func PatientAppointments(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return web.Abort(http.StatusNotFound)
	}
	if err := auth.Authorize(r, policies.ViewPatientAppointments(id)); err != nil {
		return web.Fail(err)
	}

	patient, err := actions.GetPatient(r, id)
	if err != nil {
		return failWeb(r, err)
	}
	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return web.Fail(err)
	}

	includeCancelled := r.URL.Query().Get("include_cancelled") == "true"
	var appts []models.Appointment
	if includeCancelled {
		appts, err = actions.ListPatientAllAppointments(r, id)
	} else {
		appts, err = actions.ListPatientAppointments(r, id, false)
	}
	if err != nil {
		return web.Fail(err)
	}
	groups := actions.GroupAppointments(r, appts)

	loc := services.From(r).ClinicLoc
	today := date.Now(r).In(loc).Format("2006-01-02")

	return inertia.Render("Clinic/Appointments", inertia.Props{
		"patient":          patient,
		"doctors":          doctors,
		"appointments":     groups.All,
		"upcoming":         groups.Upcoming,
		"past":             groups.Past,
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
	logging.Add(r, slog.Int64("appointment_id", id))

	existing, err := actions.GetAppointment(r, id)
	if err != nil {
		return failWeb(r, err)
	}
	logging.Add(r,
		slog.Int64("doctor_id", existing.DoctorID),
		slog.Int64("patient_id", existing.PatientID),
	)
	if err := auth.Authorize(r, policies.ManageAppointment(&existing)); err != nil {
		return web.Fail(err)
	}

	form, _ := r.Bind[cancelForm]()
	var reason *string
	if form.Reason != "" {
		reason = &form.Reason
		logging.Add(r, slog.String("cancellation_reason", form.Reason))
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
	logging.Add(r, slog.Int64("appointment_id", id))

	existing, err := actions.GetAppointment(r, id)
	if err != nil {
		return failWeb(r, err)
	}
	logging.Add(r,
		slog.Int64("doctor_id", existing.DoctorID),
		slog.Int64("patient_id", existing.PatientID),
		slog.String("original_appointment_date", existing.AppointmentDate),
		slog.String("original_start_time", existing.StartTime),
	)
	if err := auth.Authorize(r, policies.ManageAppointment(&existing)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[rescheduleForm]()
	if err != nil {
		return web.Fail(err)
	}
	logging.Add(r,
		slog.String("new_appointment_date", form.NewAppointmentDate),
		slog.String("new_start_time", form.NewStartTime),
	)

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

func bookError(r *web.Request, err error, wantsJSON bool) *web.Response {
	if wantsJSON {
		return apierr.Fail(err)
	}
	return backWithError(r, err)
}
