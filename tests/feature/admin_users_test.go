package feature_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"go.laravel.com/db"

	"app/models"
	"app/tests"
)

func TestAdminUsersAuthorization(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.GetJSON("/admin/data/users").AssertStatus(http.StatusUnauthorized)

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

			client.GetJSON("/admin/data/users").AssertStatus(http.StatusForbidden)
			client.PatchJSON("/admin/data/users/1/role", map[string]any{
				"role": models.RoleAdmin,
			}).AssertStatus(http.StatusForbidden)
			client.Post("/logout", url.Values{}).AssertRedirect("/")
		})
	}
}

func TestAdminUsersListAndRoleUpdate(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")

	// Superseded Inertia role route is removed.
	client.Patch("/admin/users/7/role", url.Values{
		"role": {models.RoleDoctor},
	}).AssertStatus(http.StatusNotFound)

	type usersResponse struct {
		Data []models.User `json:"data"`
		Meta struct {
			CurrentPage int   `json:"current_page"`
			PerPage     int   `json:"per_page"`
			Total       int64 `json:"total"`
			LastPage    int   `json:"last_page"`
		} `json:"meta"`
	}
	decode := func(body string) usersResponse {
		var out usersResponse
		if err := json.Unmarshal([]byte(body), &out); err != nil {
			t.Fatalf("unmarshal users: %v (body=%s)", err, body)
		}
		return out
	}

	initial := decode(client.GetJSON("/admin/data/users").AssertOK().Body)
	if initial.Meta.Total != 7 || len(initial.Data) != 7 {
		t.Fatalf("expected 7 seeded users, got total=%d len=%d", initial.Meta.Total, len(initial.Data))
	}
	if initial.Meta.CurrentPage != 1 || initial.Meta.PerPage != 10 || initial.Meta.LastPage != 1 {
		t.Fatalf("unexpected initial meta: %+v", initial.Meta)
	}
	if initial.Data[0].Email != "admin@clinic.local" || initial.Data[0].Role != models.RoleAdmin {
		t.Fatalf("unexpected first user: %+v", initial.Data[0])
	}

	byName := decode(client.GetJSON("/admin/data/users?q=Alice").AssertOK().Body)
	if byName.Meta.Total != 1 || byName.Data[0].Email != "patient@clinic.local" {
		t.Fatalf("unexpected name search result: %+v", byName)
	}

	byEmail := decode(client.GetJSON("/admin/data/users?q=amina@").AssertOK().Body)
	if byEmail.Meta.Total != 1 || byEmail.Data[0].Name != "Dr. Amina Okafor" {
		t.Fatalf("unexpected email search result: %+v", byEmail)
	}

	doctors := decode(client.GetJSON("/admin/data/users?role=doctor").AssertOK().Body)
	if doctors.Meta.Total != 5 || len(doctors.Data) != 5 {
		t.Fatalf("expected 5 doctors, got total=%d len=%d", doctors.Meta.Total, len(doctors.Data))
	}
	for _, user := range doctors.Data {
		if user.Role != models.RoleDoctor {
			t.Fatalf("expected doctor role, got %+v", user)
		}
	}

	combined := decode(client.GetJSON("/admin/data/users?q=Alice&role=doctor").AssertOK().Body)
	if combined.Meta.Total != 0 || len(combined.Data) != 0 {
		t.Fatalf("expected no combined matches, got %+v", combined)
	}

	invalidRoleFilter := client.GetJSON("/admin/data/users?role=superuser").AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, invalidRoleFilter.Body, "INVALID_ROLE")
	client.GetJSON("/admin/data/users?per_page=15").AssertStatus(http.StatusBadRequest)

	for i := 1; i <= 5; i++ {
		if _, err := db.Exec(client.Context(),
			"INSERT INTO users (name, email, role, password, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())",
			fmt.Sprintf("Extra User %d", i), fmt.Sprintf("extra%d@example.com", i), models.RolePatient, "hashed",
		); err != nil {
			t.Fatalf("insert extra user: %v", err)
		}
	}

	secondPage := decode(client.GetJSON("/admin/data/users?per_page=10&page=2").AssertOK().Body)
	if secondPage.Meta.Total != 12 || secondPage.Meta.LastPage != 2 || secondPage.Meta.CurrentPage != 2 || len(secondPage.Data) != 2 {
		t.Fatalf("unexpected second page: %+v", secondPage)
	}

	aliceID, err := db.SelectOne[int64](client.Context(), "SELECT id FROM users WHERE email = ?", "patient@clinic.local")
	if err != nil {
		t.Fatalf("lookup Alice user id: %v", err)
	}

	updatedBody := client.PatchJSON("/admin/data/users/"+intStr(aliceID)+"/role", map[string]any{
		"role": models.RoleDoctor,
	}).AssertOK().Body
	var updated models.User
	if err := json.Unmarshal([]byte(updatedBody), &updated); err != nil {
		t.Fatalf("unmarshal role update: %v (body=%s)", err, updatedBody)
	}
	if updated.ID != aliceID || updated.Role != models.RoleDoctor {
		t.Fatalf("unexpected role update: %+v", updated)
	}
	client.AssertDatabaseHas("users", db.Values{"id": aliceID, "role": models.RoleDoctor})

	invalidRole := client.PatchJSON("/admin/data/users/"+intStr(aliceID)+"/role", map[string]any{
		"role": "superuser",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, invalidRole.Body, "INVALID_ROLE")
	client.AssertDatabaseHas("users", db.Values{"id": aliceID, "role": models.RoleDoctor})

	missing := client.PatchJSON("/admin/data/users/9999/role", map[string]any{
		"role": models.RolePatient,
	}).AssertStatus(http.StatusNotFound)
	assertErrorCode(t, missing.Body, "USER_NOT_FOUND")
}
