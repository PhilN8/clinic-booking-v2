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

func TestDoctorScheduleIsScopedToOwnDoctor(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")
	aminaToken := loginToken(t, client, "amina@clinic.local")

	amina := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	david := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})

	body := client.WithToken(aminaToken).GetJSON("/api/doctor/schedule").AssertOK().Body
	var schedule struct {
		Doctor       models.Doctor        `json:"doctor"`
		Appointments []models.Appointment `json:"appointments"`
		Upcoming     []models.Appointment `json:"upcoming"`
		Past         []models.Appointment `json:"past"`
		Patients     []models.Patient     `json:"patients"`
	}
	if err := json.Unmarshal([]byte(body), &schedule); err != nil {
		t.Fatalf("unmarshal doctor schedule: %v (body=%s)", err, body)
	}
	if schedule.Doctor.ID != 1 || schedule.Doctor.Name != "Dr. Amina Okafor" {
		t.Fatalf("schedule doctor = %+v, want doctor 1", schedule.Doctor)
	}
	if len(schedule.Appointments) != 1 || schedule.Appointments[0].ID != amina.ID {
		t.Fatalf("schedule appointments = %+v, want only appointment %d", schedule.Appointments, amina.ID)
	}
	if len(schedule.Upcoming) != 1 || len(schedule.Past) != 0 {
		t.Fatalf("unexpected groups: upcoming=%d past=%d", len(schedule.Upcoming), len(schedule.Past))
	}
	for _, item := range schedule.Appointments {
		if item.DoctorID != 1 {
			t.Fatalf("schedule leaked doctor %d appointment: %+v", item.DoctorID, item)
		}
	}
	if len(schedule.Patients) != 1 || schedule.Patients[0].ID != 1 {
		t.Fatalf("schedule patients = %+v, want only patient 1", schedule.Patients)
	}
	foundDavid := false
	for _, item := range schedule.Appointments {
		if item.ID == david.ID {
			foundDavid = true
		}
	}
	if foundDavid {
		t.Fatalf("schedule leaked doctor 2 appointment %d", david.ID)
	}
}

func TestDoctorCanOnlyManageOwnAppointments(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")
	aminaToken := loginToken(t, client, "amina@clinic.local")
	amina := client.WithToken(aminaToken)

	other := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	own := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	ownAgain := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:30",
	})

	amina.PatchJSON("/api/appointments/"+intStr(other.ID)+"/cancel", map[string]any{}).AssertStatus(http.StatusForbidden)
	amina.PatchJSON("/api/appointments/"+intStr(other.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "09:00",
	}).AssertStatus(http.StatusForbidden)
	client.AssertDatabaseHas("appointments", db.Values{
		"id": other.ID, "status": "booked",
	})

	amina.PatchJSON("/api/appointments/"+intStr(own.ID)+"/cancel", map[string]any{
		"reason": "doctor unavailable",
	}).AssertOK()
	client.AssertDatabaseHas("appointments", db.Values{
		"id": own.ID, "status": "cancelled",
	})

	rescheduled := amina.PatchJSON("/api/appointments/"+intStr(ownAgain.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "09:00",
	}).AssertOK()
	var replacement models.Appointment
	if err := json.Unmarshal([]byte(rescheduled.Body), &replacement); err != nil {
		t.Fatalf("unmarshal reschedule: %v (body=%s)", err, rescheduled.Body)
	}
	if replacement.DoctorID != 1 || replacement.PatientID != 2 || replacement.RescheduledFromID == nil {
		t.Fatalf("unexpected replacement: %+v", replacement)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": replacement.ID, "doctor_id": 1, "patient_id": 2, "status": "booked",
	})
}

func TestDoctorWorkingHoursAPI(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	aminaToken := loginToken(t, client, "amina@clinic.local")
	patientToken := loginToken(t, client, "patient@clinic.local")
	adminToken := loginToken(t, client, "admin@clinic.local")
	amina := client.WithToken(aminaToken)

	body := amina.PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "08:00", "end_working_hour": "16:00",
	}).AssertOK().Body
	var doctor models.Doctor
	if err := json.Unmarshal([]byte(body), &doctor); err != nil {
		t.Fatalf("unmarshal working-hours response: %v (body=%s)", err, body)
	}
	if doctor.ID != 1 || doctor.StartWorkingHour != "08:00" || doctor.EndWorkingHour != "16:00" {
		t.Fatalf("updated doctor = %+v, want 08:00-16:00", doctor)
	}
	start, err := db.SelectOne[string](client.Context(),
		"SELECT to_char(start_working_hour, 'HH24:MI') FROM doctors WHERE id = 1")
	if err != nil || start != "08:00" {
		t.Fatalf("DB start_working_hour = %q, err = %v, want 08:00", start, err)
	}
	end, err := db.SelectOne[string](client.Context(),
		"SELECT to_char(end_working_hour, 'HH24:MI') FROM doctors WHERE id = 1")
	if err != nil || end != "16:00" {
		t.Fatalf("DB end_working_hour = %q, err = %v, want 16:00", end, err)
	}

	offGrid := amina.PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "08:15", "end_working_hour": "16:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, offGrid.Body, "INVALID_WORKING_HOURS")

	wrongOrder := amina.PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "17:00", "end_working_hour": "09:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, wrongOrder.Body, "INVALID_WORKING_HOURS")

	start, err = db.SelectOne[string](client.Context(),
		"SELECT to_char(start_working_hour, 'HH24:MI') FROM doctors WHERE id = 1")
	if err != nil || start != "08:00" {
		t.Fatalf("invalid input changed DB start_working_hour to %q (err=%v)", start, err)
	}

	client.WithToken(patientToken).PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "08:00", "end_working_hour": "16:00",
	}).AssertStatus(http.StatusForbidden)
	client.WithToken(adminToken).PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "08:00", "end_working_hour": "16:00",
	}).AssertStatus(http.StatusForbidden)
}

func TestDoctorFollowUpBooking(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	aminaToken := loginToken(t, client, "amina@clinic.local")
	patientToken := loginToken(t, client, "patient@clinic.local")
	adminToken := loginToken(t, client, "admin@clinic.local")
	amina := client.WithToken(aminaToken)

	body := amina.PostJSON("/api/doctor/appointments", map[string]any{
		"patient_id": 2, "appointment_date": "2026-12-23", "start_time": "09:00",
	}).AssertCreated().Body
	var appt models.Appointment
	if err := json.Unmarshal([]byte(body), &appt); err != nil {
		t.Fatalf("unmarshal follow-up: %v (body=%s)", err, body)
	}
	if appt.DoctorID != 1 || appt.PatientID != 2 || appt.Status != models.StatusBooked {
		t.Fatalf("unexpected follow-up: %+v", appt)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": appt.ID, "doctor_id": 1, "patient_id": 2, "status": "booked",
	})

	client.WithToken(patientToken).PostJSON("/api/doctor/appointments", map[string]any{
		"patient_id": 1, "appointment_date": "2026-12-24", "start_time": "09:00",
	}).AssertStatus(http.StatusForbidden)
	client.WithToken(adminToken).PostJSON("/api/doctor/appointments", map[string]any{
		"patient_id": 1, "appointment_date": "2026-12-24", "start_time": "09:00",
	}).AssertStatus(http.StatusForbidden)
}

func TestDoctorWebScheduleAndNonDoctorAccess(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.Post("/login", url.Values{
		"email": {"amina@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/doctor/schedule")

	client.Get("/doctor/schedule").AssertOK().
		AssertInertia("Doctor/Schedule").
		AssertProp("doctor.id", 1).
		AssertProp("doctor.name", "Dr. Amina Okafor")

	// A patient session cannot open the doctor's schedule.
	client.Post("/logout", url.Values{}).AssertRedirect("/")
	client.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")
	client.Get("/doctor/schedule").AssertStatus(http.StatusForbidden)
}
