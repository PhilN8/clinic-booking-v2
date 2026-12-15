package apitokens

import (
	"crypto/sha256"
	"encoding/hex"
	"log/slog"

	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/logging"
	"app/models"
)

type LoginRequest struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *LoginRequest) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

type RegisterRequest struct {
	Name                 string `json:"name"`
	Email                string `json:"email" transform:"lowercase"`
	Password             string `json:"password"`
	PasswordConfirmation string `json:"password_confirmation"`
}

func (f *RegisterRequest) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, nil
	}

	sum := sha256.Sum256([]byte(token))
	user, err := model.Query[models.User]().Where("api_token", "=", hex.EncodeToString(sum[:])).First(r)

	return auth.Found(&user, err)
}

func Register(r *web.Request) *web.Response {
	form, err := r.Validate[RegisterRequest]()
	if err != nil {
		return web.Fail(err)
	}
	logging.Add(r, slog.String("account_email", form.Email))

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user, patient, err := actions.RegisterPatientUser(r, form.Name, form.Email, hashed)
	if err != nil {
		return web.Fail(err)
	}

	token, err := actions.IssueAPIToken(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{
		"user":       user,
		"patient_id": patient.ID,
		"token":      token,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[LoginRequest]()
	if err != nil {
		return web.Fail(err)
	}
	logging.Add(r, slog.String("account_email", form.Email))

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.Invalid("email", "These credentials do not match our records.")
	}
	logging.Add(r, slog.Int64("user_id", user.ID), slog.String("user_role", user.Role))

	token, err := actions.IssueAPIToken(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	doctorID, patientID, err := actions.UserLinks(r, user)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"user":       user,
		"doctor_id":  doctorID,
		"patient_id": patientID,
		"token":      token,
	})
}

func Show(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	doctorID, patientID, err := actions.UserLinks(r, user)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"user":       user,
		"doctor_id":  doctorID,
		"patient_id": patientID,
	})
}

func Destroy(r *web.Request) *web.Response {
	user := models.CurrentUser(r)
	if user != nil {
		if err := actions.RevokeAPIToken(r, user.ID); err != nil {
			return web.Fail(err)
		}
	}

	return web.NoContent()
}
