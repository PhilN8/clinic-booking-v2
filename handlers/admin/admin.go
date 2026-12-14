package admin

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/web"

	"app/actions"
	"app/handlers/apierr"
	"app/policies"
)

func authorize(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.RequireAdmin()); err != nil {
		return web.Fail(err)
	}
	return nil
}

func DoctorsIndex(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	doctors, err := actions.ListDoctors(r)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{"doctors": doctors})
}

type doctorRequest struct {
	Name             string `json:"name"`
	Email            string `json:"email"`
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
	CreateUser       bool   `json:"create_user"`
}

func DoctorsStore(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	var req doctorRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}
	hashed, err := hash.Make(r, "password")
	if err != nil {
		return apierr.Fail(err)
	}

	doctor, err := actions.CreateDoctor(r, req.Name, req.Email, req.StartWorkingHour, req.EndWorkingHour, req.CreateUser, hashed)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(doctor)
}

type doctorUpdateRequest struct {
	Name             string `json:"name"`
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
}

func DoctorsUpdate(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}
	var req doctorUpdateRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	doctor, err := actions.UpdateDoctor(r, id, req.Name, req.StartWorkingHour, req.EndWorkingHour)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(doctor)
}

type bookRequest struct {
	DoctorID        int64  `json:"doctor_id"`
	PatientID       int64  `json:"patient_id"`
	AppointmentDate string `json:"appointment_date"`
	StartTime       string `json:"start_time"`
}

func AppointmentsIndex(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	appts, err := actions.ListAllAppointments(r)
	if err != nil {
		return apierr.Fail(err)
	}
	patients, err := actions.ListPatients(r)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{
		"appointments": appts,
		"patients":     patients,
	})
}

func AppointmentsStore(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	var req bookRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	appt, err := actions.BookAppointment(r, req.DoctorID, req.PatientID, req.AppointmentDate, req.StartTime)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.Created(appt)
}

func UsersIndex(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	users, err := actions.ListUsers(r)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(map[string]any{"users": users})
}

type roleRequest struct {
	Role string `json:"role"`
}

func UsersUpdateRole(r *web.Request) *web.Response {
	if denied := authorize(r); denied != nil {
		return denied
	}

	id, err := apierr.PathInt64(r, "id")
	if err != nil {
		return apierr.Fail(err)
	}
	var req roleRequest
	if err := apierr.DecodeJSON(r, &req, false); err != nil {
		return apierr.Fail(err)
	}

	user, err := actions.UpdateUserRole(r, id, req.Role)
	if err != nil {
		return apierr.Fail(err)
	}

	return web.JSON(user)
}
