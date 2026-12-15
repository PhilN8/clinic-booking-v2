package feature_test

import (
	"encoding/json"
	"net/http"
	"sync"
	"testing"
	"time"

	"go.laravel.com/db"

	"app/actions"
	"app/models"
	"app/tests"
)

func nairobiLoc(t *testing.T) *time.Location {
	t.Helper()
	loc, err := time.LoadLocation("Africa/Nairobi")
	if err != nil {
		t.Fatalf("load Africa/Nairobi: %v", err)
	}
	return loc
}

func assertErrorCode(t *testing.T, body, wantCode string) {
	t.Helper()
	var env struct {
		Error struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.Unmarshal([]byte(body), &env); err != nil {
		t.Fatalf("unmarshal error envelope: %v (body=%s)", err, body)
	}
	if env.Error.Code != wantCode {
		t.Fatalf("error code = %q, want %q (message=%q)", env.Error.Code, wantCode, env.Error.Message)
	}
}

func TestClinicHealthAndDoctorsEndpoints(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/healthz").AssertOK().AssertJSON(map[string]string{"status": "ok"})

	res := client.GetJSON("/api/doctors").AssertOK()
	var list struct {
		Doctors []models.Doctor `json:"doctors"`
	}
	if err := json.Unmarshal([]byte(res.Body), &list); err != nil {
		t.Fatalf("unmarshal doctors: %v", err)
	}
	if len(list.Doctors) != 5 {
		t.Fatalf("got %d doctors, want 5", len(list.Doctors))
	}

	client.GetJSON("/api/doctors/1").AssertOK()
	errRes := client.GetJSON("/api/doctors/999").AssertStatus(http.StatusNotFound)
	assertErrorCode(t, errRes.Body, "DOCTOR_NOT_FOUND")
}

func TestAvailabilityRespectsOneHourRuleAndPastDates(t *testing.T) {
	client := tests.New(t)
	loc := nairobiLoc(t)
	client.TravelTo(time.Date(2026, 12, 22, 15, 0, 0, 0, loc))

	// Doctor 1 works 09:00-17:00; at 15:00, cutoff is 16:00 -> 16:00 and 16:30 remain.
	res := client.GetJSON("/api/doctors/1/availability?date=2026-12-22").AssertOK()
	var avail struct {
		Slots []struct {
			Start string `json:"start"`
			End   string `json:"end"`
		} `json:"slots"`
	}
	if err := json.Unmarshal([]byte(res.Body), &avail); err != nil {
		t.Fatalf("unmarshal availability: %v", err)
	}
	if len(avail.Slots) != 2 || avail.Slots[0].Start != "16:00" || avail.Slots[1].Start != "16:30" {
		t.Fatalf("unexpected slots: %+v", avail.Slots)
	}

	// Past date returns 200 with empty slice.
	pastRes := client.GetJSON("/api/doctors/1/availability?date=2026-12-21").AssertOK()
	if err := json.Unmarshal([]byte(pastRes.Body), &avail); err != nil {
		t.Fatalf("unmarshal past availability: %v", err)
	}
	if len(avail.Slots) != 0 {
		t.Fatalf("expected 0 slots for past date, got %d", len(avail.Slots))
	}

	badDate := client.GetJSON("/api/doctors/1/availability?date=2026-02-30").AssertStatus(http.StatusBadRequest)
	assertErrorCode(t, badDate.Body, "INVALID_DATE")
}

func TestBookingValidationAndDoubleBookingProtection(t *testing.T) {
	client := tests.New(t)
	loc := nairobiLoc(t)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, loc))

	// Unknown JSON field rejected
	unknownRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest A", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "09:30", "extra": true,
	}).AssertStatus(http.StatusBadRequest)
	assertErrorCode(t, unknownRes.Body, "INVALID_JSON")

	// Outside working hours
	outsideRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest A", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "17:00",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, outsideRes.Body, "OUTSIDE_WORKING_HOURS")

	// Off-grid
	offGridRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest A", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "09:15",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, offGridRes.Body, "SLOT_NOT_ALIGNED")

	// Inside 1-hour window (at 08:00, 08:30 is <1h away; doctor 2 starts at 08:00)
	tooSoonRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 2, "patient_name": "Guest A", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "08:30",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, tooSoonRes.Body, "TOO_SOON")

	// Valid booking at exactly 60 minutes away (09:00)
	createdRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest A", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertCreated()

	var appt models.Appointment
	if err := json.Unmarshal([]byte(createdRes.Body), &appt); err != nil {
		t.Fatalf("unmarshal created appointment: %v", err)
	}
	if appt.EndTime != "09:30" || appt.Status != models.StatusBooked {
		t.Fatalf("unexpected created appointment: %+v", appt)
	}

	// Sequential double booking -> 409 SLOT_TAKEN
	dupRes := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Guest B", "patient_email": "guest@example.com", "appointment_date": "2026-12-22", "start_time": "09:00",
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, dupRes.Body, "SLOT_TAKEN")
}

func TestConcurrentDoubleBookingAllowsOnlyOne(t *testing.T) {
	client := tests.New(t)
	loc := nairobiLoc(t)
	client.TravelTo(time.Date(2026, 12, 22, 7, 0, 0, 0, loc))

	var wg sync.WaitGroup
	statuses := make([]int, 2)
	for i := range 2 {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			res := client.PostJSON("/api/appointments", map[string]any{
				"doctor_id":        1,
				"patient_name":     "Concurrent Guest",
				"patient_email":    "concurrent@example.com",
				"appointment_date": "2026-12-22",
				"start_time":       "11:00",
			})
			statuses[idx] = res.Status
		}(i)
	}
	wg.Wait()

	created, conflicted := 0, 0
	for _, s := range statuses {
		switch s {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			conflicted++
		}
	}
	if created != 1 || conflicted != 1 {
		t.Fatalf("concurrent statuses = %v, want one 201 and one 409", statuses)
	}
}

func TestCancelAndRescheduleLifecycle(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	admin, err := db.SelectOne[models.User](client.Context(), "SELECT * FROM users WHERE email = ?", "admin@clinic.local")
	if err != nil {
		t.Fatalf("load seeded admin: %v", err)
	}
	token, err := actions.IssueAPIToken(client.Context(), admin.ID)
	if err != nil {
		t.Fatalf("issue admin api token: %v", err)
	}
	adminClient := client.WithHeader("Authorization", "Bearer "+token)

	loc := nairobiLoc(t)
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, loc))

	// Book slot 10:00 and slot 10:30
	res1 := adminClient.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1, "appointment_date": "2026-12-22", "start_time": "10:00",
	}).AssertCreated()
	var appt1 models.Appointment
	_ = json.Unmarshal([]byte(res1.Body), &appt1)

	adminClient.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 2, "appointment_date": "2026-12-22", "start_time": "10:30",
	}).AssertCreated()

	// Reschedule appt1 to occupied 10:30 -> 409, and appt1 remains booked!
	reschedFail := adminClient.PatchJSON("/api/appointments/"+intStr(appt1.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-22",
		"new_start_time":       "10:30",
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, reschedFail.Body, "SLOT_TAKEN")

	client.AssertDatabaseHas("appointments", db.Values{
		"id":     appt1.ID,
		"status": "booked",
	})

	// Reschedule appt1 to open 11:30 -> 200, original cancelled, new row linked
	reschedOK := adminClient.PatchJSON("/api/appointments/"+intStr(appt1.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-22",
		"new_start_time":       "11:30",
	}).AssertOK()
	var appt2 models.Appointment
	_ = json.Unmarshal([]byte(reschedOK.Body), &appt2)
	if appt2.RescheduledFromID == nil || *appt2.RescheduledFromID != appt1.ID {
		t.Fatalf("expected rescheduled_from_id=%d, got %v", appt1.ID, appt2.RescheduledFromID)
	}

	// Patient 1 upcoming appointments: 1 without cancelled, 2 with include_cancelled=true
	upcomingRes := adminClient.GetJSON("/api/patients/1/appointments").AssertOK()
	var pAppts struct {
		Appointments []models.Appointment `json:"appointments"`
	}
	_ = json.Unmarshal([]byte(upcomingRes.Body), &pAppts)
	if len(pAppts.Appointments) != 1 || pAppts.Appointments[0].ID != appt2.ID {
		t.Fatalf("expected 1 upcoming appointment (%d), got %+v", appt2.ID, pAppts.Appointments)
	}

	allRes := adminClient.GetJSON("/api/patients/1/appointments?include_cancelled=true").AssertOK()
	_ = json.Unmarshal([]byte(allRes.Body), &pAppts)
	if len(pAppts.Appointments) != 2 {
		t.Fatalf("expected 2 total appointments with cancelled, got %d", len(pAppts.Appointments))
	}

	// Cancel appt2 -> frees 11:30 for rebooking
	adminClient.PatchJSON("/api/appointments/"+intStr(appt2.ID)+"/cancel", map[string]any{
		"reason": "schedule changed",
	}).AssertOK()

	// Re-cancelling -> 409
	again := adminClient.PatchJSON("/api/appointments/"+intStr(appt2.ID)+"/cancel", map[string]any{}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, again.Body, "APPOINTMENT_ALREADY_CANCELLED")

	// Slot 11:30 is bookable again
	adminClient.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 2, "appointment_date": "2026-12-22", "start_time": "11:30",
	}).AssertCreated()
}

func intStr(id int64) string {
	b, _ := json.Marshal(id)
	return string(b)
}
