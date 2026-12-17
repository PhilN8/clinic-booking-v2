package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"

	"go.laravel.com/db"

	"app/models"
	"app/tests"
)

func TestAdminDoctorsListAuthorization(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.GetJSON("/admin/data/doctors").AssertStatus(http.StatusUnauthorized)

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

			client.GetJSON("/admin/data/doctors").AssertStatus(http.StatusForbidden)
			client.Post("/logout", url.Values{}).AssertRedirect("/")
		})
	}
}

func TestAdminDoctorsSearchPaginationAndMutations(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")

	// Superseded Inertia doctor routes are removed.
	client.Post("/admin/doctors", url.Values{
		"name": {"Old Route"}, "start_working_hour": {"08:00"}, "end_working_hour": {"16:00"},
	}).AssertStatus(http.StatusMethodNotAllowed)
	client.Patch("/admin/doctors/1", url.Values{
		"name": {"Old Route"}, "start_working_hour": {"08:00"}, "end_working_hour": {"16:00"},
	}).AssertStatus(http.StatusNotFound)

	type doctorsResponse struct {
		Data []models.Doctor `json:"data"`
		Meta struct {
			CurrentPage int   `json:"current_page"`
			PerPage     int   `json:"per_page"`
			Total       int64 `json:"total"`
			LastPage    int   `json:"last_page"`
		} `json:"meta"`
	}
	decode := func(body string) doctorsResponse {
		var out doctorsResponse
		if err := json.Unmarshal([]byte(body), &out); err != nil {
			t.Fatalf("unmarshal doctors: %v (body=%s)", err, body)
		}
		return out
	}

	initial := decode(client.GetJSON("/admin/data/doctors").AssertOK().Body)
	if initial.Meta.Total != 5 || len(initial.Data) != 5 {
		t.Fatalf("expected 5 seeded doctors, got total=%d len=%d", initial.Meta.Total, len(initial.Data))
	}

	filtered := decode(client.GetJSON("/admin/data/doctors?q=Amina").AssertOK().Body)
	if filtered.Meta.Total != 1 || filtered.Data[0].Name != "Dr. Amina Okafor" {
		t.Fatalf("unexpected search result: %+v", filtered)
	}

	client.GetJSON("/admin/data/doctors?per_page=15").AssertStatus(http.StatusBadRequest)

	// Invalid working hours return 422.
	invalidHours := client.PostJSON("/admin/data/doctors", map[string]any{
		"name":               "Dr. Bad Hours",
		"email":              "badhours@clinic.local",
		"start_working_hour": "08:15",
		"end_working_hour":   "16:00",
		"create_user":        true,
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, invalidHours.Body, "INVALID_WORKING_HOURS")

	// Create doctor + user account.
	createdBody := client.PostJSON("/admin/data/doctors", map[string]any{
		"name":               "Dr. Wanjiku Njoroge",
		"email":              "wanjiku@clinic.local",
		"start_working_hour": "08:30",
		"end_working_hour":   "16:30",
		"create_user":        true,
	}).AssertCreated().Body
	var created models.Doctor
	if err := json.Unmarshal([]byte(createdBody), &created); err != nil {
		t.Fatalf("unmarshal created doctor: %v (body=%s)", err, createdBody)
	}
	if created.ID <= 0 || created.Name != "Dr. Wanjiku Njoroge" {
		t.Fatalf("unexpected created doctor: %+v", created)
	}
	client.AssertDatabaseHas("doctors", db.Values{"id": created.ID, "name": "Dr. Wanjiku Njoroge"})
	client.AssertDatabaseHas("users", db.Values{"email": "wanjiku@clinic.local", "role": models.RoleDoctor})

	// Duplicate email returns 409 conflict.
	conflict := client.PostJSON("/admin/data/doctors", map[string]any{
		"name":               "Dr. Duplicate",
		"email":              "wanjiku@clinic.local",
		"start_working_hour": "09:00",
		"end_working_hour":   "17:00",
		"create_user":        true,
	}).AssertStatus(http.StatusConflict)
	assertErrorCode(t, conflict.Body, "USER_EMAIL_TAKEN")

	// Update doctor name and working hours.
	updatedBody := client.PatchJSON("/admin/data/doctors/"+intStr(created.ID), map[string]any{
		"name":               "Dr. Wanjiku Updated",
		"start_working_hour": "09:00",
		"end_working_hour":   "17:00",
	}).AssertOK().Body
	var updated models.Doctor
	if err := json.Unmarshal([]byte(updatedBody), &updated); err != nil {
		t.Fatalf("unmarshal updated doctor: %v (body=%s)", err, updatedBody)
	}
	if updated.Name != "Dr. Wanjiku Updated" || updated.StartWorkingHour != "09:00" || updated.EndWorkingHour != "17:00" {
		t.Fatalf("unexpected updated doctor: %+v", updated)
	}
}
