package feature_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/laraveltest"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestEachRequestEmitsOneEvent(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.WithHeader("User-Agent", "clinic-log-test/1.0").Get("/").AssertOK()

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "event", "request")
	assertField(t, event, "method", "GET")
	assertField(t, event, "path", "/")
	assertField(t, event, "route", "/")
	assertField(t, event, "status", float64(200))
	assertField(t, event, "outcome", "ok")
	assertField(t, event, "level", "INFO")
	assertField(t, event, "user_agent", "clinic-log-test/1.0")
	assertNonEmptyStringField(t, event, "ip")
	assertMissingField(t, event, "user_id")
	assertMissingField(t, event, "user_role")
	assertMissingField(t, event, "service")
	assertMissingField(t, event, "commit")
	assertMissingField(t, event, "region")

	if duration, ok := event["duration_ms"].(float64); !ok || duration < 0 {
		t.Errorf("duration_ms = %v, want a non-negative number", event["duration_ms"])
	}
}

func TestSessionActorIsIncludedOnRequestEvent(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())
	user := client.Create(factories.User.State(factories.Admin))

	client.ActingAs(&user).
		WithHeader("User-Agent", "clinic-log-test/1.0").
		Get("/admin").
		AssertOK()

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "user_id", float64(user.ID))
	assertField(t, event, "user_role", models.RoleAdmin)
	assertField(t, event, "user_agent", "clinic-log-test/1.0")
	assertNonEmptyStringField(t, event, "ip")
}

func TestBookingContextIsIncludedOnRequestEvent(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	res := client.PostJSON("/api/appointments", map[string]any{
		"doctor_id": 1, "patient_name": "Logging Guest", "patient_email": "logging@example.com",
		"appointment_date": "2026-12-22", "start_time": "10:00",
	}).AssertCreated()

	var appointment models.Appointment
	if err := json.Unmarshal([]byte(res.Body), &appointment); err != nil {
		t.Fatalf("unmarshal appointment: %v", err)
	}

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "doctor_id", float64(appointment.DoctorID))
	assertField(t, event, "patient_id", float64(appointment.PatientID))
	assertField(t, event, "appointment_id", float64(appointment.ID))
	assertField(t, event, "appointment_date", appointment.AppointmentDate)
	assertField(t, event, "start_time", appointment.StartTime)
}

func TestRejectedBookingStillRecordsIntent(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))
	request := map[string]any{
		"doctor_id": 1, "patient_name": "Logging Guest", "patient_email": "logging@example.com",
		"appointment_date": "2026-12-22", "start_time": "10:00",
	}

	client.PostJSON("/api/appointments", request).AssertCreated()
	client.PostJSON("/api/appointments", request).AssertStatus(http.StatusConflict)

	event := lastRequestEvent(t, logs)
	assertField(t, event, "doctor_id", float64(1))
	assertField(t, event, "appointment_date", "2026-12-22")
	assertField(t, event, "start_time", "10:00")
	assertField(t, event, "status", float64(http.StatusConflict))
	assertMissingField(t, event, "patient_id")
}

func TestAdminBookingAndWorkingHoursChangesHaveContext(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")
	created := client.WithToken(adminToken).PostJSON("/api/admin/appointments", map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2027-01-15", "start_time": "10:30",
	}).AssertCreated()
	var appointment models.Appointment
	if err := json.Unmarshal([]byte(created.Body), &appointment); err != nil {
		t.Fatalf("unmarshal admin booking: %v", err)
	}

	event := lastRequestEvent(t, logs)
	assertField(t, event, "user_role", models.RoleAdmin)
	assertField(t, event, "doctor_id", float64(appointment.DoctorID))
	assertField(t, event, "patient_id", float64(appointment.PatientID))
	assertField(t, event, "appointment_id", float64(appointment.ID))

	doctorToken := loginToken(t, client, "amina@clinic.local")
	client.WithToken(doctorToken).PatchJSON("/api/doctor/working-hours", map[string]any{
		"start_working_hour": "09:30",
		"end_working_hour":   "17:00",
	}).AssertOK()

	event = lastRequestEvent(t, logs)
	assertField(t, event, "user_role", models.RoleDoctor)
	assertField(t, event, "doctor_id", float64(1))
	assertField(t, event, "previous_start_working_hour", "09:00")
	assertField(t, event, "previous_end_working_hour", "17:00")
	assertField(t, event, "start_working_hour", "09:30")
	assertField(t, event, "end_working_hour", "17:00")
}

func TestRescheduleAndCancellationContextIsIncluded(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))
	token := loginToken(t, client, "patient@clinic.local")

	original := postAppointment(t, client, token, map[string]any{
		"doctor_id": 1, "patient_id": 1,
		"appointment_date": "2027-01-15", "start_time": "10:00",
	})
	rescheduled := client.WithToken(token).
		PatchJSON(fmt.Sprintf("/api/appointments/%d/reschedule", original.ID), map[string]any{
			"new_appointment_date": "2027-01-16",
			"new_start_time":       "11:00",
		}).
		AssertOK()

	var replacement models.Appointment
	if err := json.Unmarshal([]byte(rescheduled.Body), &replacement); err != nil {
		t.Fatalf("unmarshal rescheduled appointment: %v", err)
	}

	event := lastRequestEvent(t, logs)
	assertField(t, event, "appointment_id", float64(original.ID))
	assertField(t, event, "resulting_appointment_id", float64(replacement.ID))
	assertField(t, event, "original_appointment_date", original.AppointmentDate)
	assertField(t, event, "original_start_time", original.StartTime)
	assertField(t, event, "new_appointment_date", replacement.AppointmentDate)
	assertField(t, event, "new_start_time", replacement.StartTime)
	assertField(t, event, "user_role", models.RolePatient)

	client.WithToken(token).
		PatchJSON(fmt.Sprintf("/api/appointments/%d/cancel", replacement.ID), map[string]any{
			"reason": "schedule conflict",
		}).
		AssertOK()

	event = lastRequestEvent(t, logs)
	assertField(t, event, "appointment_id", float64(replacement.ID))
	assertField(t, event, "cancellation_reason", "schedule conflict")
	assertField(t, event, "doctor_id", float64(replacement.DoctorID))
	assertField(t, event, "patient_id", float64(replacement.PatientID))
	assertField(t, event, "user_role", models.RolePatient)
}

func TestRegistrationAndSignInRecordAccountWithoutCredentials(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.PostJSON("/api/auth/register", map[string]any{
		"name":                  "Logging Patient",
		"email":                 "logging-patient@example.com",
		"password":              "secret123",
		"password_confirmation": "secret123",
	}).AssertStatus(201)

	registrationEvent := onlyRequestEvent(t, logs)
	assertField(t, registrationEvent, "account_email", "logging-patient@example.com")
	assertField(t, registrationEvent, "user_role", models.RolePatient)
	assertNonEmptyNumberField(t, registrationEvent, "user_id")
	assertNonEmptyNumberField(t, registrationEvent, "patient_id")
	assertMissingField(t, registrationEvent, "password")

	client.PostJSON("/api/auth/login", map[string]any{
		"email":    "logging-patient@example.com",
		"password": "secret123",
	}).AssertOK()

	signInEvent := lastRequestEvent(t, logs)
	assertField(t, signInEvent, "account_email", "logging-patient@example.com")
	assertField(t, signInEvent, "user_role", models.RolePatient)
	assertField(t, signInEvent, "user_id", registrationEvent["user_id"])
	assertMissingField(t, signInEvent, "password")
}

func TestDeploymentMetadataIsIncludedWhenConfigured(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option(), laraveltest.Env(map[string]string{
		"RENDER_SERVICE_NAME": "clinic-api",
		"RENDER_GIT_COMMIT":   "abc123",
		"RENDER_REGION":       "oregon",
	}))

	client.Get("/").AssertOK()

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "service", "clinic-api")
	assertField(t, event, "env", "testing")
	assertField(t, event, "commit", "abc123")
	assertField(t, event, "region", "oregon")
}

func TestClientErrorsLogAtInfo(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/no-such-page").AssertStatus(404)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "path", "/no-such-page")
	assertField(t, event, "status", float64(404))
	assertField(t, event, "outcome", "client_error")
	assertField(t, event, "level", "INFO")
}

func TestProbePathsLogAtDebug(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/health").AssertStatus(404)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "path", "/health")
	assertField(t, event, "status", float64(404))
	assertField(t, event, "level", "DEBUG")
}

func TestModelsProbeLogsAtDebug(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/v1/models").AssertStatus(http.StatusNotFound)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "path", "/v1/models")
	assertField(t, event, "status", float64(http.StatusNotFound))
	assertField(t, event, "level", "DEBUG")
}

func TestServerErrorsLogAtError(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option(), serverErrorRoute())

	client.Get("/test/server-error").AssertStatus(http.StatusInternalServerError)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "outcome", "server_error")
	assertField(t, event, "level", "ERROR")
}

func onlyRequestEvent(t *testing.T, logs *tests.Logs) map[string]any {
	t.Helper()

	events := logs.RequestEvents(t)
	if len(events) != 1 {
		t.Fatalf("got %d request events, want exactly 1: %v", len(events), events)
	}

	return events[0]
}

func lastRequestEvent(t *testing.T, logs *tests.Logs) map[string]any {
	t.Helper()

	events := logs.RequestEvents(t)
	if len(events) == 0 {
		t.Fatal("got no request events")
	}

	return events[len(events)-1]
}

func serverErrorRoute() laraveltest.Option {
	return laraveltest.OptionFunc(func(_ testing.TB, options *laravel.Options) {
		existingWebRoutes := options.Routes.Web
		options.Routes.Web = func(route *routing.Router, cfg *config.Config) {
			route.Get("/test/server-error", func(*web.Request) *web.Response {
				return web.Abort(http.StatusInternalServerError)
			})
			existingWebRoutes(route, cfg)
		}
	})
}

func assertNonEmptyStringField(t *testing.T, event map[string]any, key string) {
	t.Helper()

	value, ok := event[key].(string)
	if !ok || value == "" {
		t.Errorf("%s = %v, want a non-empty string", key, event[key])
	}
}

func assertNonEmptyNumberField(t *testing.T, event map[string]any, key string) {
	t.Helper()

	value, ok := event[key].(float64)
	if !ok || value <= 0 {
		t.Errorf("%s = %v, want a positive number", key, event[key])
	}
}

func assertMissingField(t *testing.T, event map[string]any, key string) {
	t.Helper()

	if _, ok := event[key]; ok {
		t.Errorf("%s = %v, want field to be absent", key, event[key])
	}
}

func assertField(t *testing.T, event map[string]any, key string, want any) {
	t.Helper()

	if got := event[key]; got != want {
		t.Errorf("%s = %v, want %v", key, got, want)
	}
}
