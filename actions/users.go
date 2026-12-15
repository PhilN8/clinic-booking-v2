package actions

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"log/slog"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/logging"
	"app/models"
)

func RegisterPatientUser(ctx context.Context, name, email, hashedPassword string) (models.User, models.Patient, error) {
	var user models.User
	var patient models.Patient

	err := db.Transaction(ctx, func(tx context.Context) error {
		user = models.User{
			Name:     name,
			Email:    email,
			Role:     models.RolePatient,
			Password: hashedPassword,
		}
		if err := model.Create(tx, &user); err != nil {
			return fmt.Errorf("create user: %w", err)
		}

		var p models.Patient
		p, err := db.SelectOne[models.Patient](tx,
			`INSERT INTO patients (user_id, name) VALUES (?, ?) RETURNING id, user_id, name`,
			user.ID, name,
		)
		if err != nil {
			return fmt.Errorf("create linked patient: %w", err)
		}
		patient = p

		return nil
	})
	if err != nil {
		return models.User{}, models.Patient{}, err
	}
	logging.Add(ctx,
		slog.Int64("user_id", user.ID),
		slog.String("user_role", user.Role),
		slog.Int64("patient_id", patient.ID),
	)

	return user, patient, nil
}

func UserLinks(ctx context.Context, user *models.User) (*int64, *int64, error) {
	if user == nil {
		return nil, nil, nil
	}

	var doctorID *int64
	var patientID *int64

	if user.IsDoctor() {
		id, err := db.SelectOne[int64](ctx, "SELECT id FROM doctors WHERE user_id = ?", user.ID)
		if err != nil && !db.IsNotFound(err) {
			return nil, nil, fmt.Errorf("lookup doctor for user %d: %w", user.ID, err)
		}
		if err == nil {
			doctorID = &id
		}
	}

	if user.IsPatient() {
		id, err := db.SelectOne[int64](ctx, "SELECT id FROM patients WHERE user_id = ?", user.ID)
		if err != nil && !db.IsNotFound(err) {
			return nil, nil, fmt.Errorf("lookup patient for user %d: %w", user.ID, err)
		}
		if err == nil {
			patientID = &id
		}
	}

	return doctorID, patientID, nil
}

func IssueAPIToken(ctx context.Context, userID int64) (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate token: %w", err)
	}
	plain := hex.EncodeToString(buf)
	sum := sha256.Sum256([]byte(plain))
	hashed := hex.EncodeToString(sum[:])

	if _, err := db.Exec(ctx, "UPDATE users SET api_token = ? WHERE id = ?", hashed, userID); err != nil {
		return "", fmt.Errorf("store api token: %w", err)
	}

	return plain, nil
}

func RevokeAPIToken(ctx context.Context, userID int64) error {
	if _, err := db.Exec(ctx, "UPDATE users SET api_token = NULL WHERE id = ?", userID); err != nil {
		return fmt.Errorf("revoke api token: %w", err)
	}
	return nil
}

func ListUsers(ctx context.Context) ([]models.User, error) {
	users, err := db.Select[models.User](ctx, "SELECT id, name, email, role, created_at, updated_at FROM users ORDER BY id")
	if err != nil {
		return nil, fmt.Errorf("list users: %w", err)
	}
	if users == nil {
		users = []models.User{}
	}
	return users, nil
}

func UpdateUserRole(ctx context.Context, userID int64, role string) (models.User, error) {
	if !models.IsValidRole(role) {
		return models.User{}, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRole, "role must be admin, doctor, or patient", map[string]any{"role": role})
	}

	user, err := db.SelectOne[models.User](ctx,
		"UPDATE users SET role = ? WHERE id = ? RETURNING id, name, email, role, created_at, updated_at",
		role, userID,
	)
	if db.IsNotFound(err) {
		return models.User{}, NewAPIError(http.StatusNotFound, CodeUserNotFound, fmt.Sprintf("user %d not found", userID), map[string]any{"user_id": userID})
	}
	if err != nil {
		return models.User{}, fmt.Errorf("update role for user %d: %w", userID, err)
	}

	return user, nil
}
