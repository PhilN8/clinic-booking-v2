package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/models"
	"app/tests"
)

func TestWebPatientRegistrationAndSessionAuth(t *testing.T) {
	client := tests.New(t)

	client.Get("/login").AssertOK()
	client.Get("/register").AssertOK()

	res := client.Post("/register", url.Values{
		"name":                  {"Jane Doe"},
		"email":                 {"Jane@Example.com"},
		"password":              {"secret123"},
		"password_confirmation": {"secret123"},
		"role":                  {"admin"},
	})
	res.AssertRedirect("/my/appointments").AssertAuthenticated()

	user, err := model.Query[models.User]().Where("email", "=", "jane@example.com").First(client.Context())
	if err != nil {
		t.Fatalf("find registered user: %v", err)
	}
	if user.Role != models.RolePatient {
		t.Fatalf("registered role = %q, want %q", user.Role, models.RolePatient)
	}

	patientID, err := db.SelectOne[int64](client.Context(), "SELECT id FROM patients WHERE user_id = ?", user.ID)
	if err != nil || patientID <= 0 {
		t.Fatalf("expected linked patient for user %d, got id=%d err=%v", user.ID, patientID, err)
	}

	client.Post("/logout", url.Values{}).AssertRedirect("/").AssertGuest()

	client.Post("/login", url.Values{
		"email":    {"jane@example.com"},
		"password": {"secret123"},
	}).AssertRedirect("/my/appointments").AssertAuthenticatedAs(&user)
}

func TestSeederProvisionsRolesAndLinks(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	admin, err := model.Query[models.User]().Where("email", "=", "admin@clinic.local").First(client.Context())
	if err != nil {
		t.Fatalf("find seeded admin: %v", err)
	}
	if admin.Role != models.RoleAdmin {
		t.Fatalf("admin role = %q, want %q", admin.Role, models.RoleAdmin)
	}

	client.Post("/login", url.Values{
		"email":    {"admin@clinic.local"},
		"password": {"password"},
	}).AssertRedirect("/admin").AssertAuthenticatedAs(&admin)

	doctorUser, err := model.Query[models.User]().Where("email", "=", "amina@clinic.local").First(client.Context())
	if err != nil {
		t.Fatalf("find seeded doctor user: %v", err)
	}
	if doctorUser.Role != models.RoleDoctor {
		t.Fatalf("doctor role = %q, want %q", doctorUser.Role, models.RoleDoctor)
	}

	linkedDocID, err := db.SelectOne[int64](client.Context(), "SELECT id FROM doctors WHERE user_id = ?", doctorUser.ID)
	if err != nil || linkedDocID != 1 {
		t.Fatalf("expected doctor 1 linked to amina@clinic.local, got id=%d err=%v", linkedDocID, err)
	}
}

func TestAPIBearerTokenLifecycle(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/auth/me").AssertStatus(http.StatusUnauthorized)

	regRes := client.PostJSON("/api/auth/register", map[string]any{
		"name":                  "API Patient",
		"email":                 "api-patient@example.com",
		"password":              "secret123",
		"password_confirmation": "secret123",
	}).AssertStatus(http.StatusCreated)

	var authResp struct {
		User      models.User `json:"user"`
		PatientID *int64      `json:"patient_id"`
		Token     string      `json:"token"`
	}
	if err := json.Unmarshal([]byte(regRes.Body), &authResp); err != nil {
		t.Fatalf("unmarshal register response: %v", err)
	}
	if authResp.Token == "" || authResp.User.Role != models.RolePatient || authResp.PatientID == nil {
		t.Fatalf("unexpected register payload: %+v", authResp)
	}

	client.WithHeader("Authorization", "Bearer "+authResp.Token).
		GetJSON("/api/auth/me").
		AssertOK()

	client.WithHeader("Authorization", "Bearer "+authResp.Token).
		PostJSON("/api/auth/logout", map[string]any{}).
		AssertStatus(http.StatusNoContent)

	client.WithHeader("Authorization", "Bearer "+authResp.Token).
		GetJSON("/api/auth/me").
		AssertStatus(http.StatusUnauthorized)

	loginRes := client.PostJSON("/api/auth/login", map[string]any{
		"email":    "api-patient@example.com",
		"password": "secret123",
	}).AssertOK()

	var loginResp struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal([]byte(loginRes.Body), &loginResp); err != nil {
		t.Fatalf("unmarshal login response: %v", err)
	}
	if loginResp.Token == "" {
		t.Fatalf("expected non-empty token on login")
	}

	client.WithHeader("Authorization", "Bearer "+loginResp.Token).
		GetJSON("/api/auth/me").
		AssertOK()
}

func TestSharedInertiaAuthPropsAndInvalidBearerToken(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	client.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")

	client.Get("/").AssertOK().
		AssertInertia("Clinic/Home").
		AssertProp("auth.user.email", "patient@clinic.local").
		AssertProp("auth.user.role", "patient").
		AssertProp("auth.user.patient_id", 1)

	// A syntactically present but unknown Bearer token is not authenticated.
	client.WithHeader("Authorization", "Bearer not-a-real-token").
		GetJSON("/api/auth/me").
		AssertStatus(http.StatusUnauthorized)
}

func TestLoginShowsDemoPatientCredentialsOutsideProduction(t *testing.T) {
	client := tests.New(t)

	client.Get("/login").AssertOK().
		AssertInertia("Auth/Login").
		AssertProp("demoPatient.email", "patient@clinic.local").
		AssertProp("demoPatient.password", "password")
}

func TestLoginHidesDemoPatientCredentialsInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_ENV": "production",
		"APP_URL": "http://example.com",
	}))

	client.Get("/login").AssertOK().
		AssertInertia("Auth/Login").
		AssertDontSee("patient@clinic.local").
		AssertDontSee(`"password":"password"`)
}
