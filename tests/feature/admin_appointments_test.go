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

func TestAdminAppointmentsListAuthorization(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.GetJSON("/admin/data/appointments").AssertStatus(http.StatusUnauthorized)

	for _, account := range []struct {
		name     string
		email    string
		redirect string
	}{
		{"patient", "patient@clinic.local", "/my/appointments"},
		{"doctor", "amina@clinic.local", "/doctor/schedule"},
	} {
		t.Run(account.name, func(t *testing.T) {
			client.Post("/login", url.Values{
				"email": {account.email}, "password": {"password"},
			}).AssertRedirect(account.redirect)

			client.GetJSON("/admin/data/appointments").AssertStatus(http.StatusForbidden)
			client.Post("/logout", url.Values{}).AssertRedirect("/")
		})
	}
}

func TestAdminAppointmentsListPaginationFiltersAndOrdering(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")

	// Create 12 appointments across doctors, patients, dates, and statuses.
	type seedAppt struct {
		doctorID  int64
		patientID int64
		date      string
		start     string
		cancel    bool
	}
	seeds := []seedAppt{
		{1, 1, "2026-12-22", "09:00", false},
		{1, 2, "2026-12-22", "10:00", false},
		{2, 1, "2026-12-23", "08:00", true},
		{2, 2, "2026-12-23", "09:00", false},
		{3, 1, "2026-12-24", "10:00", false},
		{3, 2, "2026-12-25", "11:00", false},
		{1, 1, "2026-12-26", "09:00", false},
		{1, 2, "2026-12-27", "10:00", true},
		{2, 1, "2026-12-28", "08:00", false},
		{2, 2, "2026-12-29", "09:00", false},
		{3, 1, "2026-12-30", "10:00", false},
		{1, 2, "2026-12-31", "11:00", false},
	}

	for _, s := range seeds {
		appt := postAppointment(t, client, adminToken, map[string]any{
			"doctor_id":        s.doctorID,
			"patient_id":       s.patientID,
			"appointment_date": s.date,
			"start_time":       s.start,
		})
		if s.cancel {
			client.WithToken(adminToken).PatchJSON("/api/appointments/"+intStr(appt.ID)+"/cancel", map[string]any{
				"reason": "schedule change",
			}).AssertOK()
		}
	}

	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")

	type listResponse struct {
		Data []struct {
			ID                 int64   `json:"id"`
			DoctorID           int64   `json:"doctor_id"`
			DoctorName         string  `json:"doctor_name"`
			PatientID          int64   `json:"patient_id"`
			PatientName        string  `json:"patient_name"`
			AppointmentDate    string  `json:"appointment_date"`
			StartTime          string  `json:"start_time"`
			EndTime            string  `json:"end_time"`
			Status             string  `json:"status"`
			CancellationReason *string `json:"cancellation_reason"`
		} `json:"data"`
		Meta struct {
			CurrentPage int   `json:"current_page"`
			PerPage     int   `json:"per_page"`
			Total       int64 `json:"total"`
			LastPage    int   `json:"last_page"`
		} `json:"meta"`
	}

	decode := func(body string) listResponse {
		var out listResponse
		if err := json.Unmarshal([]byte(body), &out); err != nil {
			t.Fatalf("unmarshal appointments list: %v (body=%s)", err, body)
		}
		return out
	}

	// Default pagination (page=1, per_page=10), newest-first ordering, enriched names.
	page1 := decode(client.GetJSON("/admin/data/appointments").AssertOK().Body)
	if page1.Meta.CurrentPage != 1 || page1.Meta.PerPage != 10 || page1.Meta.Total != 12 || page1.Meta.LastPage != 2 {
		t.Fatalf("unexpected page 1 meta: %+v", page1.Meta)
	}
	if len(page1.Data) != 10 {
		t.Fatalf("got %d rows on page 1, want 10", len(page1.Data))
	}
	if page1.Data[0].AppointmentDate != "2026-12-31" || page1.Data[0].StartTime != "11:00" {
		t.Fatalf("expected newest appointment first, got %+v", page1.Data[0])
	}
	if page1.Data[0].DoctorName != "Dr. Amina Okafor" || page1.Data[0].PatientName != "Brian Otieno" {
		t.Fatalf("expected enriched names on first row, got doctor=%q patient=%q", page1.Data[0].DoctorName, page1.Data[0].PatientName)
	}
	if page1.Data[9].AppointmentDate != "2026-12-23" || page1.Data[9].Status != "cancelled" {
		t.Fatalf("expected cancelled 2026-12-23 row ordered with booked rows, got %+v", page1.Data[9])
	}

	// Page 2 + per_page=25 check.
	page2 := decode(client.GetJSON("/admin/data/appointments?page=2&per_page=10").AssertOK().Body)
	if len(page2.Data) != 2 || page2.Data[0].AppointmentDate != "2026-12-22" {
		t.Fatalf("unexpected page 2 rows: %+v", page2.Data)
	}
	all25 := decode(client.GetJSON("/admin/data/appointments?per_page=25").AssertOK().Body)
	if len(all25.Data) != 12 || all25.Meta.LastPage != 1 {
		t.Fatalf("unexpected per_page=25 result: len=%d meta=%+v", len(all25.Data), all25.Meta)
	}

	// Invalid per_page returns 400.
	client.GetJSON("/admin/data/appointments?per_page=15").AssertStatus(http.StatusBadRequest)

	// Search by patient name and doctor name.
	byPatient := decode(client.GetJSON("/admin/data/appointments?q=Alice").AssertOK().Body)
	if byPatient.Meta.Total != 6 {
		t.Fatalf("expected 6 Alice appointments, got %d", byPatient.Meta.Total)
	}
	byDoctor := decode(client.GetJSON("/admin/data/appointments?q=Kamau").AssertOK().Body)
	if byDoctor.Meta.Total != 4 {
		t.Fatalf("expected 4 Dr. David Kamau appointments, got %d", byDoctor.Meta.Total)
	}

	// Filter by status, doctor_id, and date range.
	cancelledOnly := decode(client.GetJSON("/admin/data/appointments?status=cancelled").AssertOK().Body)
	if cancelledOnly.Meta.Total != 2 {
		t.Fatalf("expected 2 cancelled appointments, got %d", cancelledOnly.Meta.Total)
	}

	ranged := decode(client.GetJSON("/admin/data/appointments?doctor_id=1&date_from=2026-12-26&date_to=2026-12-31").AssertOK().Body)
	if ranged.Meta.Total != 3 {
		t.Fatalf("expected 3 doctor 1 appointments in date range, got %d", ranged.Meta.Total)
	}
}

func TestAdminAppointmentsMutations(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	// Unauthenticated requests are denied.
	client.PostJSON("/admin/data/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1, "appointment_date": "2026-12-23", "start_time": "09:00",
	}).AssertStatus(http.StatusUnauthorized)
	client.PatchJSON("/admin/data/appointments/1/reschedule", map[string]any{
		"new_appointment_date": "2026-12-24", "new_start_time": "10:00",
	}).AssertStatus(http.StatusUnauthorized)
	client.PatchJSON("/admin/data/appointments/1/cancel", map[string]any{}).AssertStatus(http.StatusUnauthorized)

	// Old Inertia booking route is removed.
	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")
	client.Post("/admin/appointments", url.Values{
		"doctor_id": {"1"}, "patient_id": {"1"}, "appointment_date": {"2026-12-23"}, "start_time": {"09:00"},
	}).AssertStatus(http.StatusMethodNotAllowed)

	// Admin can book within the 30-day window.
	bookedBody := client.PostJSON("/admin/data/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2027-01-10", "start_time": "09:00",
	}).AssertCreated().Body
	var booked models.Appointment
	if err := json.Unmarshal([]byte(bookedBody), &booked); err != nil {
		t.Fatalf("unmarshal booked: %v (body=%s)", err, bookedBody)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": booked.ID, "doctor_id": 1, "patient_id": 1, "status": "booked",
	})

	// Booking the same slot again returns conflict.
	conflict := client.PostJSON("/admin/data/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 2,
		"appointment_date": "2027-01-10", "start_time": "09:00",
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, conflict.Body, "SLOT_TAKEN")

	// Reschedule to another open slot within 30 days.
	reschedBody := client.PatchJSON("/admin/data/appointments/"+intStr(booked.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2027-01-11", "new_start_time": "10:00",
	}).AssertOK().Body
	var replacement models.Appointment
	if err := json.Unmarshal([]byte(reschedBody), &replacement); err != nil {
		t.Fatalf("unmarshal reschedule: %v (body=%s)", err, reschedBody)
	}
	if replacement.ID == booked.ID || replacement.StartTime != "10:00" {
		t.Fatalf("unexpected rescheduled appointment: %+v", replacement)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": booked.ID, "status": "cancelled",
	})
	client.AssertDatabaseHas("appointments", db.Values{
		"id": replacement.ID, "status": "booked",
	})

	// Cancel with an optional reason.
	client.PatchJSON("/admin/data/appointments/"+intStr(replacement.ID)+"/cancel", map[string]any{
		"reason": "Doctor unavailable",
	}).AssertOK()
	client.AssertDatabaseHas("appointments", db.Values{
		"id": replacement.ID, "status": "cancelled", "cancellation_reason": "Doctor unavailable",
	})
}
