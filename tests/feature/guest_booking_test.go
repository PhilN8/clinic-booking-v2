package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"

	"app/actions"
	"app/models"
	"app/tests"
)

func TestGuestBookingPrivacyAndSevenDayWindow(t *testing.T) {
	client := tests.New(t)
	loc := nairobiLoc(t)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, loc))

	// Public pages must not expose the clinic's patient list.
	indexRes := client.Get("/").AssertOK()
	if strings.Contains(indexRes.Body, "Alice Muthoni") || strings.Contains(indexRes.Body, "Brian Otieno") {
		t.Fatalf("home page leaked patient names to guest")
	}
	docRes := client.Get("/doctors/1").AssertOK()
	if strings.Contains(docRes.Body, "Alice Muthoni") || strings.Contains(docRes.Body, "Brian Otieno") {
		t.Fatalf("doctor page leaked patient names to guest")
	}

	// Unauthenticated users cannot view patient history or cancel/reschedule.
	client.GetJSON("/api/patients/1/appointments").AssertStatus(http.StatusUnauthorized)
	client.PatchJSON("/api/appointments/1/cancel", map[string]any{}).AssertStatus(http.StatusUnauthorized)
	client.PatchJSON("/api/appointments/1/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23",
		"new_start_time":       "09:00",
	}).AssertStatus(http.StatusUnauthorized)
	client.Get("/patients/1/appointments").AssertRedirect("/login")

	// Guests cannot spoof an existing patient_id via API.
	client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1, "appointment_date": "2026-12-22", "start_time": "10:00",
	}).AssertStatus(http.StatusUnauthorized)

	// Guest booking 8 days ahead -> 422 BOOKING_WINDOW_EXCEEDED.
	tooFar := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest Walkin", "patient_phone": "0712345678", "appointment_date": "2026-12-30", "start_time": "10:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, tooFar.Body, "BOOKING_WINDOW_EXCEEDED")

	// Guest booking 7 days ahead -> 201 Created with user_id = NULL patient.
	okRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest Walkin", "patient_email": "walkin@example.com", "appointment_date": "2026-12-29", "start_time": "10:00",
	}).AssertCreated()

	var appt models.Appointment
	if err := json.Unmarshal([]byte(okRes.Body), &appt); err != nil {
		t.Fatalf("unmarshal guest appointment: %v", err)
	}
	patient, err := db.SelectOne[models.Patient](client.Context(), "SELECT id, user_id, name FROM patients WHERE id = ?", appt.PatientID)
	if err != nil {
		t.Fatalf("load guest patient: %v", err)
	}
	if patient.UserID != nil || patient.Name != "Guest Walkin" {
		t.Fatalf("expected guest patient with user_id=nil, got %+v", patient)
	}

	// Guest booking via Web form redirects back to the doctor page, not /patients/{id}/appointments.
	client.Post("/appointments", url.Values{
		"doctor_id":        {"1"},
		"patient_name":     {"Web Guest"},
		"patient_phone":    {"0712345678"},
		"appointment_date": {"2026-12-29"},
		"start_time":       {"10:30"},
	}).AssertRedirect("/doctors/1?date=2026-12-29")
}

func TestAvailabilityWindowDependsOnAuthentication(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	// 2027-01-10 is beyond the guest's 7-day window.
	guest := client.GetJSON("/api/doctors/1/availability?date=2027-01-10").
		AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, guest.Body, "BOOKING_WINDOW_EXCEEDED")

	// The same date is within a registered patient's 30-day window.
	patientToken := loginToken(t, client, "patient@clinic.local")
	body := client.WithToken(patientToken).
		GetJSON("/api/doctors/1/availability?date=2027-01-10").
		AssertOK().Body

	var availability struct {
		DoctorID int64          `json:"doctor_id"`
		Date     string         `json:"date"`
		Slots    []actions.Slot `json:"slots"`
	}
	if err := json.Unmarshal([]byte(body), &availability); err != nil {
		t.Fatalf("unmarshal availability: %v (body=%s)", err, body)
	}
	if availability.DoctorID != 1 || availability.Date != "2027-01-10" || len(availability.Slots) == 0 {
		t.Fatalf("unexpected availability: %+v", availability)
	}
}

func TestFailedGuestBookingLeavesNoOrphanPatient(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})

	const guestName = "Orphan Check Guest"
	before, err := db.SelectOne[int64](client.Context(),
		"SELECT count(*) FROM patients WHERE name = ?", guestName)
	if err != nil {
		t.Fatalf("count guest patients before: %v", err)
	}

	conflict := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": guestName, "patient_email": "orphan@example.com",
		"appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, conflict.Body, "SLOT_TAKEN")

	after, err := db.SelectOne[int64](client.Context(),
		"SELECT count(*) FROM patients WHERE name = ?", guestName)
	if err != nil {
		t.Fatalf("count guest patients after: %v", err)
	}
	if after != before {
		t.Fatalf("failed guest booking left %d orphan patient rows, want %d", after, before)
	}
}
