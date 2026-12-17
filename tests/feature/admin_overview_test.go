package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"app/tests"
)

func TestAdminOverviewAuthorization(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.GetJSON("/admin/data/overview").AssertStatus(http.StatusUnauthorized)

	accounts := []struct {
		name     string
		email    string
		redirect string
	}{
		{"patient", "patient@clinic.local", "/my/appointments"},
		{"doctor", "amina@clinic.local", "/doctor/schedule"},
	}

	for _, account := range accounts {
		t.Run(account.name, func(t *testing.T) {
			client.Post("/login", url.Values{
				"email": {account.email}, "password": {"password"},
			}).AssertRedirect(account.redirect)

			client.GetJSON("/admin/data/overview").AssertStatus(http.StatusForbidden)
			client.Get("/admin").AssertStatus(http.StatusForbidden)
			client.Get("/admin/appointments").AssertStatus(http.StatusForbidden)
			client.Get("/admin/doctors").AssertStatus(http.StatusForbidden)
			client.Get("/admin/users").AssertStatus(http.StatusForbidden)

			client.Post("/logout", url.Values{}).AssertRedirect("/")
		})
	}
}

func TestAdminOverviewData(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")

	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "10:00",
	})
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 2,
		"appointment_date": "2026-12-23", "start_time": "09:00",
	})
	cancelled := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 3, "patient_id": 1,
		"appointment_date": "2026-12-24", "start_time": "10:00",
	})
	client.WithToken(adminToken).PatchJSON("/api/appointments/"+intStr(cancelled.ID)+"/cancel", map[string]any{
		"reason": "patient request",
	}).AssertOK()
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 1,
		"appointment_date": "2027-01-04", "start_time": "08:00",
	})
	postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2027-01-10", "start_time": "09:00",
	})

	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")

	res := client.GetJSON("/admin/data/overview").AssertOK()
	var overview struct {
		Metrics struct {
			TodayAppointments  int `json:"today_appointments"`
			UpcomingBooked     int `json:"upcoming_booked"`
			CancelledLast7Days int `json:"cancelled_last_7_days"`
			Doctors            int `json:"doctors"`
			Patients           int `json:"patients"`
		} `json:"metrics"`
		Trend []struct {
			Date  string `json:"date"`
			Count int    `json:"count"`
		} `json:"trend"`
		TodaySchedule []struct {
			ID          int64  `json:"id"`
			DoctorName  string `json:"doctor_name"`
			PatientName string `json:"patient_name"`
			StartTime   string `json:"start_time"`
			EndTime     string `json:"end_time"`
		} `json:"today_schedule"`
		TodayDate string `json:"today_date"`
		ClinicTz  string `json:"clinic_tz"`
	}
	if err := json.Unmarshal([]byte(res.Body), &overview); err != nil {
		t.Fatalf("unmarshal overview: %v (body=%s)", err, res.Body)
	}

	if overview.TodayDate != "2026-12-22" || overview.ClinicTz != "Africa/Nairobi" {
		t.Fatalf("unexpected overview date/tz: %s / %s", overview.TodayDate, overview.ClinicTz)
	}
	if overview.Metrics.TodayAppointments != 2 ||
		overview.Metrics.UpcomingBooked != 5 ||
		overview.Metrics.CancelledLast7Days != 1 ||
		overview.Metrics.Doctors != 5 ||
		overview.Metrics.Patients != 2 {
		t.Fatalf("unexpected metrics: %+v", overview.Metrics)
	}

	if len(overview.Trend) != 14 {
		t.Fatalf("got %d trend points, want 14", len(overview.Trend))
	}
	if overview.Trend[0].Date != "2026-12-22" || overview.Trend[0].Count != 2 {
		t.Fatalf("unexpected first trend point: %+v", overview.Trend[0])
	}
	if overview.Trend[1].Date != "2026-12-23" || overview.Trend[1].Count != 1 {
		t.Fatalf("unexpected second trend point: %+v", overview.Trend[1])
	}
	if overview.Trend[13].Date != "2027-01-04" || overview.Trend[13].Count != 1 {
		t.Fatalf("unexpected last trend point: %+v", overview.Trend[13])
	}
	if overview.Trend[2].Count != 0 {
		t.Fatalf("expected zero bookings on 2026-12-24 (cancelled excluded), got %+v", overview.Trend[2])
	}

	if len(overview.TodaySchedule) != 2 {
		t.Fatalf("got %d today schedule rows, want 2", len(overview.TodaySchedule))
	}
	first := overview.TodaySchedule[0]
	if first.StartTime != "09:00" || first.EndTime != "09:30" || first.DoctorName != "Dr. Amina Okafor" || first.PatientName != "Alice Muthoni" {
		t.Fatalf("unexpected first schedule row: %+v", first)
	}
	second := overview.TodaySchedule[1]
	if second.StartTime != "10:00" || second.DoctorName != "Dr. David Kamau" || second.PatientName != "Brian Otieno" {
		t.Fatalf("unexpected second schedule row: %+v", second)
	}
}
