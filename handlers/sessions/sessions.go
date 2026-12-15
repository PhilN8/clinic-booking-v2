package sessions

import (
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/logging"
	"app/models"
)

const (
	demoPatientEmail    = "patient@clinic.local"
	demoPatientPassword = "password"
)

type Login struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

func Create(r *web.Request) *web.Response {
	props := inertia.Props{}
	if config.From(r).App.Env != config.Production {
		props["demoPatient"] = map[string]string{
			"email":    demoPatientEmail,
			"password": demoPatientPassword,
		}
	}

	return inertia.Render("Auth/Login", props)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}
	logging.Add(r, slog.String("account_email", form.Email))

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	if user != nil {
		logging.Add(r, slog.Int64("user_id", user.ID), slog.String("user_role", user.Role))
	}
	fallback := "/"
	if user != nil {
		switch user.Role {
		case models.RoleAdmin:
			fallback = "/admin"
		case models.RoleDoctor:
			fallback = "/doctor/schedule"
		case models.RolePatient:
			fallback = "/my/appointments"
		}
	}

	return auth.RedirectIntended(fallback)
}

func Destroy(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/")
}
