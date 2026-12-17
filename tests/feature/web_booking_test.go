package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"go.laravel.com/db"

	"app/models"
	"app/tests"
)

func TestWebBookingJSONGuestSuccess(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	res := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"patient_name":     "JSON Guest",
		"patient_email":    "json.guest@example.com",
		"appointment_date": "2026-12-22",
		"start_time":       "09:00",
	}).AssertCreated()

	var appt models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appt); err != nil {
		t.Fatalf("unmarshal booking: %v (body=%s)", err, res.Body)
	}
	if appt.ID <= 0 || appt.DoctorID != 1 || appt.AppointmentDate != "2026-12-22" || appt.StartTime != "09:00" || appt.EndTime != "09:30" {
		t.Fatalf("unexpected booked appointment: %+v", appt)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": appt.ID, "doctor_id": 1, "patient_id": appt.PatientID, "status": "booked",
	})

	patient, err := db.SelectOne[guestPatient](client.Context(),
		"SELECT user_id, name, email, phone FROM patients WHERE id = ?", appt.PatientID)
	if err != nil {
		t.Fatalf("load guest patient: %v", err)
	}
	if patient.UserID != nil || patient.Name != "JSON Guest" || patient.Email == nil || *patient.Email != "json.guest@example.com" {
		t.Fatalf("unexpected guest patient: %+v", patient)
	}

	// Booking the same slot again returns a structured JSON conflict error.
	conflict := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"patient_name":     "Another Guest",
		"patient_phone":    "0712345678",
		"appointment_date": "2026-12-22",
		"start_time":       "09:00",
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, conflict.Body, "SLOT_TAKEN")
}

func TestWebBookingJSONValidationAndDomainErrors(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	missing := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"appointment_date": "2026-12-22",
		"start_time":       "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	var invalid struct {
		Errors map[string][]string `json:"errors"`
	}
	if err := json.Unmarshal([]byte(missing.Body), &invalid); err != nil {
		t.Fatalf("unmarshal validation errors: %v (body=%s)", err, missing.Body)
	}
	for _, field := range []string{"patient_name", "patient_email", "patient_phone"} {
		if len(invalid.Errors[field]) == 0 {
			t.Fatalf("expected validation error for %s, got %s", field, missing.Body)
		}
	}

	badEmail := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"patient_name":     "Invalid Email",
		"patient_email":    "not-an-email",
		"appointment_date": "2026-12-22",
		"start_time":       "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	if err := json.Unmarshal([]byte(badEmail.Body), &invalid); err != nil {
		t.Fatalf("unmarshal email error: %v (body=%s)", err, badEmail.Body)
	}
	if len(invalid.Errors["patient_email"]) == 0 {
		t.Fatalf("expected patient_email validation error, got %s", badEmail.Body)
	}

	outside := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"patient_name":     "Late Guest",
		"patient_phone":    "0712345678",
		"appointment_date": "2026-12-22",
		"start_time":       "18:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, outside.Body, "OUTSIDE_WORKING_HOURS")

	tooFar := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"patient_name":     "Far Guest",
		"patient_phone":    "0712345678",
		"appointment_date": "2026-12-30",
		"start_time":       "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, tooFar.Body, "BOOKING_WINDOW_EXCEEDED")
}

func TestWebBookingJSONPatientUsesAccountAndMemberWindow(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")

	// 2027-01-10 is inside the 30-day member window but outside the guest window.
	res := client.PostJSON("/appointments", map[string]any{
		"doctor_id":        1,
		"appointment_date": "2027-01-10",
		"start_time":       "09:00",
	}).AssertCreated()
	var appt models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appt); err != nil {
		t.Fatalf("unmarshal patient booking: %v (body=%s)", err, res.Body)
	}
	if appt.PatientID != 1 {
		t.Fatalf("patient booking used patient_id %d, want 1", appt.PatientID)
	}
}

func TestWebBookingFormPostStillRedirects(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.From("/doctors/1").Post("/appointments", url.Values{
		"doctor_id":        {"1"},
		"patient_name":     {"Legacy Guest"},
		"patient_phone":    {"0712345678"},
		"appointment_date": {"2026-12-22"},
		"start_time":       {"10:00"},
	}).AssertRedirect("/doctors/1?date=2026-12-22")

	client.AssertDatabaseHas("appointments", db.Values{
		"doctor_id": 1, "appointment_date": "2026-12-22", "start_time": "10:00", "status": "booked",
	})

	// Domain failures from a legacy form post still flash back to the referring page.
	client.From("/doctors/1").Post("/appointments", url.Values{
		"doctor_id":        {"1"},
		"patient_name":     {"Late Legacy"},
		"patient_phone":    {"0712345678"},
		"appointment_date": {"2026-12-22"},
		"start_time":       {"18:00"},
	}).AssertRedirect("/doctors/1")
}
