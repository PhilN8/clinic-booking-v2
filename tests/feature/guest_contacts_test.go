package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/mail"
	"go.laravel.com/mailtest"

	"app/mails"
	"app/models"
	"app/tests"
)

func TestGuestBookingRequiresAContactAndEmailsGuests(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	emails := mailtest.New(client)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest Contact",
		"appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest Contact", "patient_email": "not-an-email",
		"appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)

	res := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest Contact", "patient_email": "guest@example.com",
		"appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertCreated()
	var appt models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appt); err != nil {
		t.Fatalf("unmarshal guest appointment: %v", err)
	}

	patient, err := db.SelectOne[guestPatient](client.Context(),
		"SELECT user_id, name, email, phone FROM patients WHERE id = ?", appt.PatientID)
	if err != nil {
		t.Fatalf("load guest contact details: %v", err)
	}
	if patient.UserID != nil || patient.Name != "Guest Contact" || patient.Email == nil || *patient.Email != "guest@example.com" || patient.Phone != nil {
		t.Fatalf("unexpected guest patient: %+v", patient)
	}

	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "booked" && !m.CanManage && email.HasTo("guest@example.com")
	})
}

func TestPhoneOnlyGuestBookingDoesNotQueueMail(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	emails := mailtest.New(client)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	postGuestAppointment(t, client, "Phone Guest", "", "0712345678", "2026-12-22", "09:00")

	emails.AssertNothingSent()
}

func TestGuestEmailReceivesClinicInitiatedAppointmentUpdates(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	emails := mailtest.New(client)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	cancelled := postGuestAppointment(t, client, "Email Guest", "guest@example.com", "", "2026-12-22", "09:00")
	rescheduled := postGuestAppointment(t, client, "Email Guest", "guest@example.com", "", "2026-12-22", "09:30")
	adminToken := loginToken(t, client, "admin@clinic.local")
	admin := client.WithToken(adminToken)

	admin.PatchJSON("/api/appointments/"+intStr(cancelled.ID)+"/cancel", map[string]any{
		"reason": "Clinic unavailable",
	}).AssertOK()
	admin.PatchJSON("/api/appointments/"+intStr(rescheduled.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23",
		"new_start_time":       "09:30",
	}).AssertOK()

	emails.AssertQueuedTimes[mails.AppointmentNotification](4)
	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "cancelled" && !m.CanManage && email.HasTo("guest@example.com")
	})
	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "rescheduled" && !m.CanManage && email.HasTo("guest@example.com")
	})
}

func TestGuestContactDetailsAreVisibleOnlyToAssignedStaff(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))
	postGuestAppointment(t, client, "Private Guest", "private@example.com", "0712345678", "2026-12-22", "09:00")

	client.Post("/login", url.Values{
		"email": {"amina@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/doctor/schedule")
	client.Get("/doctor/schedule").AssertOK().AssertSee("private@example.com").AssertSee("0712345678")

	client.Post("/logout", url.Values{}).AssertRedirect("/")
	client.Post("/login", url.Values{
		"email": {"david@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/doctor/schedule")
	client.Get("/doctor/schedule").AssertOK().AssertDontSee("private@example.com").AssertDontSee("0712345678")

	client.Post("/logout", url.Values{}).AssertRedirect("/")
	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")
	client.Get("/admin").AssertOK()
	client.Get("/admin/appointments").AssertOK()
	adminToken := loginToken(t, client, "admin@clinic.local")
	client.WithToken(adminToken).GetJSON("/api/admin/appointments").
		AssertOK().
		AssertSee("private@example.com").
		AssertSee("0712345678")

	client.Post("/logout", url.Values{}).AssertRedirect("/")
	client.Get("/").AssertOK().AssertDontSee("private@example.com").AssertDontSee("0712345678")
	client.Get("/doctors/1").AssertOK().AssertDontSee("private@example.com").AssertDontSee("0712345678")
}

func TestGuestWebBookingRequiresNameAndAContact(t *testing.T) {
	client := tests.New(t)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.From("/doctors/1").Post("/appointments", url.Values{
		"doctor_id":        {"1"},
		"patient_name":     {"Web Guest"},
		"appointment_date": {"2026-12-22"},
		"start_time":       {"09:00"},
	}).AssertRedirectBackWithErrors("patient_email", "patient_phone")
}

func postGuestAppointment(t *testing.T, client *laraveltest.Client, name, email, phone, date, start string) models.Appointment {
	t.Helper()

	res := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": name, "patient_email": email, "patient_phone": phone,
		"appointment_date": date, "start_time": start,
	}).AssertCreated()
	var appt models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appt); err != nil {
		t.Fatalf("unmarshal guest appointment: %v", err)
	}
	return appt
}

type guestPatient struct {
	UserID *int64  `db:"user_id"`
	Name   string  `db:"name"`
	Email  *string `db:"email"`
	Phone  *string `db:"phone"`
}
