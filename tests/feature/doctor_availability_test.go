package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"app/actions"
	"app/tests"
)

type availabilityResponse struct {
	DoctorID int64          `json:"doctor_id"`
	Date     string         `json:"date"`
	Slots    []actions.Slot `json:"slots"`
}

func decodeAvailability(t *testing.T, body string) availabilityResponse {
	t.Helper()
	var avail availabilityResponse
	if err := json.Unmarshal([]byte(body), &avail); err != nil {
		t.Fatalf("unmarshal availability: %v (body=%s)", err, body)
	}
	return avail
}

func TestWebAvailabilityEnforcesBookingWindowsBySession(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	// Guest sees the doctor's full shift within the 7-day guest window.
	guestRes := client.GetJSON("/doctors/1/availability?date=2026-12-22").AssertOK()
	avail := decodeAvailability(t, guestRes.Body)
	if avail.DoctorID != 1 || avail.Date != "2026-12-22" {
		t.Fatalf("unexpected availability envelope: %+v", avail)
	}
	if len(avail.Slots) != 16 || avail.Slots[0].Start != "09:00" || avail.Slots[15].Start != "16:30" {
		t.Fatalf("unexpected doctor 1 slots: %+v", avail.Slots)
	}

	// Slots stay inside a shorter doctor's working hours (doctor 4 works 09:00-13:00).
	shortRes := client.GetJSON("/doctors/4/availability?date=2026-12-23").AssertOK()
	shortAvail := decodeAvailability(t, shortRes.Body)
	if len(shortAvail.Slots) != 8 || shortAvail.Slots[0].Start != "09:00" || shortAvail.Slots[7].End != "13:00" {
		t.Fatalf("unexpected doctor 4 slots: %+v", shortAvail.Slots)
	}

	// The guest window is exactly 7 days from today.
	client.GetJSON("/doctors/1/availability?date=2026-12-29").AssertOK()
	beyondGuest := client.GetJSON("/doctors/1/availability?date=2026-12-30").
		AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, beyondGuest.Body, actions.CodeBookingWindowExceeded)

	// Signed-in patients get the 30-day member window.
	patient := client.NewBrowser()
	patient.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")
	patientRes := patient.GetJSON("/doctors/1/availability?date=2027-01-10").AssertOK()
	patientAvail := decodeAvailability(t, patientRes.Body)
	if len(patientAvail.Slots) == 0 {
		t.Fatalf("expected patient availability within 30-day window, got %+v", patientAvail)
	}

	// Signed-in admins also get the 30-day member window.
	admin := client.NewBrowser()
	admin.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")
	adminRes := admin.GetJSON("/doctors/1/availability?date=2027-01-10").AssertOK()
	adminAvail := decodeAvailability(t, adminRes.Body)
	if len(adminAvail.Slots) == 0 {
		t.Fatalf("expected admin availability within 30-day window, got %+v", adminAvail)
	}
}

func TestWebAvailabilityReturnsStructuredErrors(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	invalidDate := client.GetJSON("/doctors/1/availability?date=2026-02-30").
		AssertStatus(http.StatusBadRequest)
	assertErrorCode(t, invalidDate.Body, actions.CodeInvalidDate)

	missingDate := client.GetJSON("/doctors/1/availability").
		AssertStatus(http.StatusBadRequest)
	assertErrorCode(t, missingDate.Body, actions.CodeInvalidDate)

	badID := client.GetJSON("/doctors/abc/availability?date=2026-12-22").
		AssertStatus(http.StatusBadRequest)
	assertErrorCode(t, badID.Body, actions.CodeInvalidRequest)

	unknown := client.GetJSON("/doctors/999/availability?date=2026-12-22").
		AssertStatus(http.StatusNotFound)
	assertErrorCode(t, unknown.Body, actions.CodeDoctorNotFound)

	// Past dates return 200 with an empty slot list, matching the token API.
	past := client.GetJSON("/doctors/1/availability?date=2026-12-21").AssertOK()
	if avail := decodeAvailability(t, past.Body); len(avail.Slots) != 0 {
		t.Fatalf("expected no slots for past date, got %+v", avail.Slots)
	}
}

func TestWebAvailabilityOmitsBookedSlots(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	email := "booked@example.com"
	if _, err := actions.BookAppointmentForGuest(client.Context(), 1, "Booked Guest", &email, nil, "2026-12-22", "10:00"); err != nil {
		t.Fatalf("book slot: %v", err)
	}

	res := client.GetJSON("/doctors/1/availability?date=2026-12-22").AssertOK()
	avail := decodeAvailability(t, res.Body)
	for _, slot := range avail.Slots {
		if slot.Start == "10:00" {
			t.Fatalf("booked slot 10:00 should not be available: %+v", avail.Slots)
		}
	}
	if len(avail.Slots) != 15 {
		t.Fatalf("expected 15 remaining slots, got %d", len(avail.Slots))
	}
}
