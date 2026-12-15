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

// loginToken logs in a seeded user (password "password") through the API and
// returns the Bearer token issued for the session.
func loginToken(t *testing.T, client *laraveltest.Client, email string) string {
	t.Helper()

	res := client.PostJSON("/api/auth/login", map[string]any{
		"email": email, "password": "password",
	}).AssertOK()

	var payload struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal([]byte(res.Body), &payload); err != nil {
		t.Fatalf("unmarshal login response: %v (body=%s)", err, res.Body)
	}
	if payload.Token == "" {
		t.Fatalf("expected a token for %s, got empty token", email)
	}

	return payload.Token
}

// postAppointment books through the API as the given user and returns the
// created appointment.
func postAppointment(t *testing.T, client *laraveltest.Client, token string, body map[string]any) models.Appointment {
	t.Helper()

	res := client.WithToken(token).PostJSON("/api/appointments", body).AssertCreated()

	var appt models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appt); err != nil {
		t.Fatalf("unmarshal created appointment: %v (body=%s)", err, res.Body)
	}

	return appt
}

func TestPatientDashboardAndMemberBookingWindow(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	patientToken := loginToken(t, client, "patient@clinic.local")
	patient := client.WithToken(patientToken)

	// A guest is limited to 7 days; the same date is fine for a logged-in patient.
	guestTooFar := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Late Guest", "patient_phone": "0712345678",
		"appointment_date": "2026-12-30", "start_time": "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, guestTooFar.Body, "BOOKING_WINDOW_EXCEEDED")

	// 2027-01-15 is 24 days ahead: within the 30-day member window. patient_id
	// is omitted, so the linked patient must be used.
	created := patient.PostJSON("/api/appointments", map[string]any{
		"doctor_id":        1,
		"appointment_date": "2027-01-15",
		"start_time":       "09:00",
	}).AssertCreated()
	var appt models.Appointment
	if err := json.Unmarshal([]byte(created.Body), &appt); err != nil {
		t.Fatalf("unmarshal booking: %v (body=%s)", err, created.Body)
	}
	if appt.PatientID != 1 || appt.DoctorID != 1 || appt.Status != models.StatusBooked {
		t.Fatalf("unexpected booking: %+v", appt)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": appt.ID, "doctor_id": 1, "patient_id": 1, "status": "booked",
	})

	// An explicit own patient_id is accepted too.
	patient.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2027-01-15", "start_time": "09:30",
	}).AssertCreated()

	// Claiming somebody else's patient_id is forbidden.
	patient.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 2,
		"appointment_date": "2027-01-15", "start_time": "10:00",
	}).AssertStatus(http.StatusForbidden)

	// Dashboard payload is scoped to the authenticated patient.
	body := patient.GetJSON("/api/my/appointments").AssertOK().Body
	var dashboard struct {
		Patient      models.Patient       `json:"patient"`
		Appointments []models.Appointment `json:"appointments"`
		Upcoming     []models.Appointment `json:"upcoming"`
		Past         []models.Appointment `json:"past"`
	}
	if err := json.Unmarshal([]byte(body), &dashboard); err != nil {
		t.Fatalf("unmarshal dashboard: %v (body=%s)", err, body)
	}
	if dashboard.Patient.ID != 1 || dashboard.Patient.Name != "Alice Muthoni" {
		t.Fatalf("dashboard patient = %+v, want linked patient 1", dashboard.Patient)
	}
	if len(dashboard.Appointments) != 2 || len(dashboard.Upcoming) != 2 || len(dashboard.Past) != 0 {
		t.Fatalf("unexpected dashboard groups: all=%d upcoming=%d past=%d",
			len(dashboard.Appointments), len(dashboard.Upcoming), len(dashboard.Past))
	}
	for _, item := range dashboard.Appointments {
		if item.PatientID != 1 || item.DoctorID != 1 {
			t.Fatalf("dashboard leaked another patient's/doctor's appointment: %+v", item)
		}
	}
	found := false
	for _, item := range dashboard.Upcoming {
		if item.ID == appt.ID {
			found = true
		}
	}
	if !found {
		t.Fatalf("dashboard upcoming does not include booked appointment %d", appt.ID)
	}
}

func TestPatientCanOnlyManageOwnAppointments(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	patientToken := loginToken(t, client, "patient@clinic.local")
	adminToken := loginToken(t, client, "admin@clinic.local")
	patient := client.WithToken(patientToken)

	// Admin books one appointment for patient 2 and two for patient 1.
	other := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	own := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	ownAgain := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:30",
	})

	patient.PatchJSON("/api/appointments/"+intStr(other.ID)+"/cancel", map[string]any{
		"reason": "not mine",
	}).AssertStatus(http.StatusForbidden)
	patient.PatchJSON("/api/appointments/"+intStr(other.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "09:00",
	}).AssertStatus(http.StatusForbidden)
	client.AssertDatabaseHas("appointments", db.Values{
		"id": other.ID, "status": "booked",
	})

	patient.PatchJSON("/api/appointments/"+intStr(own.ID)+"/cancel", map[string]any{
		"reason": "schedule changed",
	}).AssertOK()
	client.AssertDatabaseHas("appointments", db.Values{
		"id": own.ID, "status": "cancelled", "cancellation_reason": "schedule changed",
	})

	rescheduled := patient.PatchJSON("/api/appointments/"+intStr(ownAgain.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "09:00",
	}).AssertOK()
	var replacement models.Appointment
	if err := json.Unmarshal([]byte(rescheduled.Body), &replacement); err != nil {
		t.Fatalf("unmarshal reschedule: %v (body=%s)", err, rescheduled.Body)
	}
	if replacement.PatientID != 1 || replacement.RescheduledFromID == nil || *replacement.RescheduledFromID != ownAgain.ID {
		t.Fatalf("unexpected replacement: %+v", replacement)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": ownAgain.ID, "status": "cancelled",
	})
	client.AssertDatabaseHas("appointments", db.Values{
		"id": replacement.ID, "patient_id": 1, "status": "booked",
		"rescheduled_from_id": ownAgain.ID,
	})
}

func TestPatientAppointmentHistoryAccess(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	patientToken := loginToken(t, client, "patient@clinic.local")
	adminToken := loginToken(t, client, "admin@clinic.local")
	patient := client.WithToken(patientToken)
	admin := client.WithToken(adminToken)

	other := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})

	patient.GetJSON("/api/patients/2/appointments").AssertStatus(http.StatusForbidden)

	ownBody := patient.GetJSON("/api/patients/1/appointments").AssertOK().Body
	var own struct {
		PatientID    int64                `json:"patient_id"`
		Appointments []models.Appointment `json:"appointments"`
	}
	if err := json.Unmarshal([]byte(ownBody), &own); err != nil {
		t.Fatalf("unmarshal own appointments: %v (body=%s)", err, ownBody)
	}
	if own.PatientID != 1 || len(own.Appointments) != 1 || own.Appointments[0].PatientID != 1 {
		t.Fatalf("unexpected own history: %+v", own)
	}

	// The admin may inspect any patient's history.
	admin.GetJSON("/api/patients/2/appointments").AssertOK()
	otherBody := admin.GetJSON("/api/patients/2/appointments").AssertOK().Body
	var others struct {
		Appointments []models.Appointment `json:"appointments"`
	}
	if err := json.Unmarshal([]byte(otherBody), &others); err != nil {
		t.Fatalf("unmarshal patient 2 history: %v (body=%s)", err, otherBody)
	}
	found := false
	for _, item := range others.Appointments {
		if item.ID == other.ID {
			found = true
		}
	}
	if !found {
		t.Fatalf("patient 2 history does not include appointment %d", other.ID)
	}
}

func TestWebPatientDashboardAndCancelGuard(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")

	adminToken := loginToken(t, client, "admin@clinic.local")
	other := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})

	client.Get("/my/appointments").AssertOK().
		AssertInertia("Clinic/MyAppointments").
		AssertProp("patient.id", 1).
		AssertProp("patient.name", "Alice Muthoni")

	client.Patch("/appointments/"+intStr(other.ID)+"/cancel", url.Values{}).AssertStatus(http.StatusForbidden)
	client.AssertDatabaseHas("appointments", db.Values{
		"id": other.ID, "status": "booked",
	})
}

func TestRegisteredPatientBookingQueuesMail(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	emails := mailtest.New(client)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	patientToken := loginToken(t, client, "patient@clinic.local")
	patient := client.WithToken(patientToken)

	booked := postAppointment(t, client, patientToken, map[string]any{
		"doctor_id": 1, "appointment_date": "2026-12-22", "start_time": "09:00",
	})
	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "booked" && m.Appointment.ID == booked.ID && email.HasTo("patient@clinic.local")
	})

	patient.PatchJSON("/api/appointments/"+intStr(booked.ID)+"/cancel", map[string]any{
		"reason": "feeling better",
	}).AssertOK()
	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "cancelled" && m.Appointment.ID == booked.ID && email.HasTo("patient@clinic.local")
	})

	followUp := postAppointment(t, client, patientToken, map[string]any{
		"doctor_id": 1, "appointment_date": "2026-12-22", "start_time": "09:30",
	})
	patient.PatchJSON("/api/appointments/"+intStr(followUp.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "09:00",
	}).AssertOK()
	emails.AssertQueued(func(m mails.AppointmentNotification, email mail.QueuedEmail) bool {
		return m.Action == "rescheduled" && m.Appointment.PatientID == 1 && email.HasTo("patient@clinic.local")
	})

	emails.AssertQueuedTimes[mails.AppointmentNotification](4)
}

func TestGuestBookingQueuesNoMail(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	emails := mailtest.New(client)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Mail-Free Guest", "patient_phone": "0712345678",
		"appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertCreated()

	emails.AssertNothingSent()
}
