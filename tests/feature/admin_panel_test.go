package feature_test

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"

	"app/models"
	"app/tests"
)

func TestAdminAPIManagement(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	adminToken := loginToken(t, client, "admin@clinic.local")
	admin := client.WithToken(adminToken)

	admin.GetJSON("/api/admin/doctors").AssertOK()
	admin.GetJSON("/api/admin/appointments").AssertOK()
	admin.GetJSON("/api/admin/users").AssertOK()

	doctorsBody := admin.GetJSON("/api/admin/doctors").AssertOK().Body
	var doctors struct {
		Doctors []models.Doctor `json:"doctors"`
	}
	if err := json.Unmarshal([]byte(doctorsBody), &doctors); err != nil {
		t.Fatalf("unmarshal admin doctors: %v (body=%s)", err, doctorsBody)
	}
	if len(doctors.Doctors) != 5 {
		t.Fatalf("got %d doctors, want 5", len(doctors.Doctors))
	}

	usersBody := admin.GetJSON("/api/admin/users").AssertOK().Body
	var users struct {
		Users []models.User `json:"users"`
	}
	if err := json.Unmarshal([]byte(usersBody), &users); err != nil {
		t.Fatalf("unmarshal admin users: %v (body=%s)", err, usersBody)
	}
	if len(users.Users) < 7 {
		t.Fatalf("got %d users, want at least the seeded admin, 5 doctors and 1 patient", len(users.Users))
	}

	appointmentsBody := admin.GetJSON("/api/admin/appointments").AssertOK().Body
	var listing struct {
		Appointments []models.Appointment `json:"appointments"`
		Patients     []models.Patient     `json:"patients"`
	}
	if err := json.Unmarshal([]byte(appointmentsBody), &listing); err != nil {
		t.Fatalf("unmarshal admin appointments: %v (body=%s)", err, appointmentsBody)
	}
	if listing.Appointments == nil || listing.Patients == nil {
		t.Fatalf("admin appointments payload must contain appointments and patients arrays: %s", appointmentsBody)
	}

	// Create a doctor and a linked doctor user in one request.
	createdBody := admin.PostJSON("/api/admin/doctors", map[string]any{
		"name":               "Dr. New Doc",
		"email":              "newdoc@clinic.local",
		"start_working_hour": "08:00",
		"end_working_hour":   "16:00",
		"create_user":        true,
	}).AssertCreated().Body
	var doctor models.Doctor
	if err := json.Unmarshal([]byte(createdBody), &doctor); err != nil {
		t.Fatalf("unmarshal created doctor: %v (body=%s)", err, createdBody)
	}
	if doctor.ID <= 0 || doctor.Name != "Dr. New Doc" || doctor.StartWorkingHour != "08:00" || doctor.EndWorkingHour != "16:00" {
		t.Fatalf("unexpected created doctor: %+v", doctor)
	}

	userID, err := db.SelectOne[int64](client.Context(),
		"SELECT user_id FROM doctors WHERE id = ?", doctor.ID)
	if err != nil || userID <= 0 {
		t.Fatalf("created doctor %d has no linked user (id=%d, err=%v)", doctor.ID, userID, err)
	}
	role, err := db.SelectOne[string](client.Context(),
		"SELECT role FROM users WHERE id = ?", userID)
	if err != nil || role != models.RoleDoctor {
		t.Fatalf("linked user role = %q, err = %v, want doctor", role, err)
	}
	email, err := db.SelectOne[string](client.Context(),
		"SELECT email FROM users WHERE id = ?", userID)
	if err != nil || email != "newdoc@clinic.local" {
		t.Fatalf("linked user email = %q, err = %v", email, err)
	}

	// Update the doctor's name and working hours.
	updatedBody := admin.PatchJSON("/api/admin/doctors/"+intStr(doctor.ID), map[string]any{
		"name":               "Dr. Renamed Doc",
		"start_working_hour": "09:00",
		"end_working_hour":   "15:00",
	}).AssertOK().Body
	var updated models.Doctor
	if err := json.Unmarshal([]byte(updatedBody), &updated); err != nil {
		t.Fatalf("unmarshal updated doctor: %v (body=%s)", err, updatedBody)
	}
	if updated.Name != "Dr. Renamed Doc" || updated.StartWorkingHour != "09:00" || updated.EndWorkingHour != "15:00" {
		t.Fatalf("unexpected updated doctor: %+v", updated)
	}
	name, err := db.SelectOne[string](client.Context(),
		"SELECT name FROM doctors WHERE id = ?", doctor.ID)
	if err != nil || name != "Dr. Renamed Doc" {
		t.Fatalf("DB doctor name = %q, err = %v", name, err)
	}
	start, err := db.SelectOne[string](client.Context(),
		"SELECT to_char(start_working_hour, 'HH24:MI') FROM doctors WHERE id = ?", doctor.ID)
	if err != nil || start != "09:00" {
		t.Fatalf("DB doctor start = %q, err = %v, want 09:00", start, err)
	}
}

func TestAdminCanBookAndManageAnyAppointment(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	adminToken := loginToken(t, client, "admin@clinic.local")
	admin := client.WithToken(adminToken)

	appt := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 2,
		"appointment_date": "2026-12-22", "start_time": "09:00",
	})
	if appt.DoctorID != 2 || appt.PatientID != 2 {
		t.Fatalf("unexpected admin booking: %+v", appt)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": appt.ID, "doctor_id": 2, "patient_id": 2, "status": "booked",
	})

	admin.PatchJSON("/api/appointments/"+intStr(appt.ID)+"/cancel", map[string]any{
		"reason": "admin cancelled",
	}).AssertOK()
	client.AssertDatabaseHas("appointments", db.Values{
		"id": appt.ID, "status": "cancelled", "cancellation_reason": "admin cancelled",
	})

	second := postAppointment(t, client, adminToken, map[string]any{
		"doctor_id": 2, "patient_id": 1,
		"appointment_date": "2026-12-22", "start_time": "09:30",
	})
	body := admin.PatchJSON("/api/appointments/"+intStr(second.ID)+"/reschedule", map[string]any{
		"new_appointment_date": "2026-12-23", "new_start_time": "10:00",
	}).AssertOK().Body
	var replacement models.Appointment
	if err := json.Unmarshal([]byte(body), &replacement); err != nil {
		t.Fatalf("unmarshal reschedule: %v (body=%s)", err, body)
	}
	if replacement.ID == second.ID || replacement.PatientID != 1 || replacement.DoctorID != 2 {
		t.Fatalf("unexpected replacement: %+v", replacement)
	}
	client.AssertDatabaseHas("appointments", db.Values{
		"id": replacement.ID, "doctor_id": 2, "patient_id": 1, "status": "booked",
	})
}

func TestAdminUserRoleUpdate(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	adminToken := loginToken(t, client, "admin@clinic.local")
	admin := client.WithToken(adminToken)

	registration := client.PostJSON("/api/auth/register", map[string]any{
		"name": "Role Target", "email": "role-change@example.com",
		"password": "secret123", "password_confirmation": "secret123",
	}).AssertCreated().Body
	var registered struct {
		User models.User `json:"user"`
	}
	if err := json.Unmarshal([]byte(registration), &registered); err != nil {
		t.Fatalf("unmarshal registration: %v (body=%s)", err, registration)
	}
	if registered.User.ID <= 0 || registered.User.Role != models.RolePatient {
		t.Fatalf("unexpected registered user: %+v", registered.User)
	}
	userID := registered.User.ID

	body := admin.PatchJSON("/api/admin/users/"+intStr(userID)+"/role", map[string]any{
		"role": models.RoleDoctor,
	}).AssertOK().Body
	var user models.User
	if err := json.Unmarshal([]byte(body), &user); err != nil {
		t.Fatalf("unmarshal role update: %v (body=%s)", err, body)
	}
	if user.Role != models.RoleDoctor {
		t.Fatalf("role in response = %q, want doctor", user.Role)
	}
	role, err := db.SelectOne[string](client.Context(),
		"SELECT role FROM users WHERE id = ?", userID)
	if err != nil || role != models.RoleDoctor {
		t.Fatalf("DB role = %q, err = %v, want doctor", role, err)
	}

	invalid := admin.PatchJSON("/api/admin/users/"+intStr(userID)+"/role", map[string]any{
		"role": "superuser",
	}).AssertStatus(http.StatusUnprocessableEntity)
	assertErrorCode(t, invalid.Body, "INVALID_ROLE")

	role, err = db.SelectOne[string](client.Context(),
		"SELECT role FROM users WHERE id = ?", userID)
	if err != nil || role != models.RoleDoctor {
		t.Fatalf("invalid role changed DB role to %q (err=%v)", role, err)
	}
}

func TestNonAdminsCannotReachAdminAPI(t *testing.T) {
	client := tests.New(t)
	client.Seed()

	patientToken := loginToken(t, client, "patient@clinic.local")
	doctorToken := loginToken(t, client, "amina@clinic.local")

	type endpoint struct {
		name string
		call func(*laraveltest.Client)
	}
	endpoints := []endpoint{
		{"doctors index", func(c *laraveltest.Client) {
			c.GetJSON("/api/admin/doctors").AssertStatus(http.StatusForbidden)
		}},
		{"doctors store", func(c *laraveltest.Client) {
			c.PostJSON("/api/admin/doctors", map[string]any{
				"name": "Sneaky", "email": "sneaky@clinic.local",
				"start_working_hour": "08:00", "end_working_hour": "16:00", "create_user": true,
			}).AssertStatus(http.StatusForbidden)
		}},
		{"doctors update", func(c *laraveltest.Client) {
			c.PatchJSON("/api/admin/doctors/1", map[string]any{
				"name": "Sneaky", "start_working_hour": "08:00", "end_working_hour": "16:00",
			}).AssertStatus(http.StatusForbidden)
		}},
		{"appointments index", func(c *laraveltest.Client) {
			c.GetJSON("/api/admin/appointments").AssertStatus(http.StatusForbidden)
		}},
		{"appointments store", func(c *laraveltest.Client) {
			c.PostJSON("/api/admin/appointments", map[string]any{
				"doctor_id": 1, "patient_id": 1,
				"appointment_date": "2026-12-23", "start_time": "09:00",
			}).AssertStatus(http.StatusForbidden)
		}},
		{"users index", func(c *laraveltest.Client) {
			c.GetJSON("/api/admin/users").AssertStatus(http.StatusForbidden)
		}},
		{"role update", func(c *laraveltest.Client) {
			c.PatchJSON("/api/admin/users/1/role", map[string]any{
				"role": models.RoleAdmin,
			}).AssertStatus(http.StatusForbidden)
		}},
	}

	for role, token := range map[string]string{"patient": patientToken, "doctor": doctorToken} {
		for _, ep := range endpoints {
			t.Run(role+"/"+ep.name, func(t *testing.T) {
				ep.call(client.WithToken(token))
			})
		}
	}

	client.AssertDatabaseHas("users", db.Values{
		"email": "patient@clinic.local", "role": models.RolePatient,
	})
	client.AssertDatabaseHas("users", db.Values{
		"email": "amina@clinic.local", "role": models.RoleDoctor,
	})
}

func TestNonAdminsCannotReachAdminWeb(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	runChecks := func(label string) {
		t.Run(label, func(t *testing.T) {
			client.Get("/admin").AssertStatus(http.StatusForbidden)
			client.PostJSON("/admin/data/doctors", map[string]any{
				"name": "Sneaky", "email": "sneaky@clinic.local",
				"start_working_hour": "08:00", "end_working_hour": "16:00", "create_user": true,
			}).AssertStatus(http.StatusForbidden)
			client.PatchJSON("/admin/data/doctors/1", map[string]any{
				"name": "Sneaky", "start_working_hour": "08:00", "end_working_hour": "16:00",
			}).AssertStatus(http.StatusForbidden)
			client.GetJSON("/admin/data/users").AssertStatus(http.StatusForbidden)
			client.PatchJSON("/admin/data/users/1/role", map[string]any{
				"role": models.RoleAdmin,
			}).AssertStatus(http.StatusForbidden)
			client.PostJSON("/admin/data/appointments", map[string]any{
				"doctor_id": 1, "patient_id": 1,
				"appointment_date": "2026-12-23", "start_time": "09:00",
			}).AssertStatus(http.StatusForbidden)
			client.PatchJSON("/admin/data/appointments/1/cancel", map[string]any{
				"reason": "test",
			}).AssertStatus(http.StatusForbidden)
			client.PatchJSON("/admin/data/appointments/1/reschedule", map[string]any{
				"new_appointment_date": "2026-12-23", "new_start_time": "10:00",
			}).AssertStatus(http.StatusForbidden)
		})
	}

	client.Post("/login", url.Values{
		"email": {"patient@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/my/appointments")
	runChecks("patient")

	client.Post("/logout", url.Values{}).AssertRedirect("/")
	client.Post("/login", url.Values{
		"email": {"amina@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/doctor/schedule")
	runChecks("doctor")

	client.AssertDatabaseHas("doctors", db.Values{
		"id": 1, "name": "Dr. Amina Okafor",
	})
}

func TestAdminWebDashboard(t *testing.T) {
	client := tests.New(t)
	client.Seed()
	client.TravelTo(time.Date(2026, 12, 22, 8, 0, 0, 0, nairobiLoc(t)))

	client.Post("/login", url.Values{
		"email": {"admin@clinic.local"}, "password": {"password"},
	}).AssertRedirect("/admin")

	client.Get("/admin").AssertOK().
		AssertInertia("Admin/Overview").
		AssertProp("auth.user.role", "admin").
		AssertProp("todayDate", "2026-12-22").
		AssertProp("maxBookingDays", 30).
		AssertProp("clinicTz", "Africa/Nairobi")
	client.Get("/admin/appointments").AssertOK().AssertInertia("Admin/Appointments")
	client.Get("/admin/doctors").AssertOK().AssertInertia("Admin/Doctors")
	client.Get("/admin/users").AssertOK().AssertInertia("Admin/Users")
}
