package actions

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/logging"
	"app/models"
)

func ValidateWorkingHours(start, end string) error {
	startMins, err := ParseClockTime(start)
	if err != nil {
		return NewAPIError(http.StatusUnprocessableEntity, CodeInvalidWorkingHours, "start_working_hour must use HH:MM in 24-hour format", map[string]any{"start_working_hour": start})
	}
	endMins, err := ParseClockTime(end)
	if err != nil {
		return NewAPIError(http.StatusUnprocessableEntity, CodeInvalidWorkingHours, "end_working_hour must use HH:MM in 24-hour format", map[string]any{"end_working_hour": end})
	}
	if startMins%30 != 0 || endMins%30 != 0 {
		return NewAPIError(http.StatusUnprocessableEntity, CodeInvalidWorkingHours, "working hours must align to 30-minute boundaries", map[string]any{
			"start_working_hour": start,
			"end_working_hour":   end,
		})
	}
	if endMins <= startMins {
		return NewAPIError(http.StatusUnprocessableEntity, CodeInvalidWorkingHours, "end_working_hour must be after start_working_hour", map[string]any{
			"start_working_hour": start,
			"end_working_hour":   end,
		})
	}

	return nil
}

func UpdateWorkingHours(ctx context.Context, doctorID int64, start, end string) (models.Doctor, error) {
	logging.Add(ctx,
		slog.Int64("doctor_id", doctorID),
		slog.String("start_working_hour", start),
		slog.String("end_working_hour", end),
	)

	if err := ValidateWorkingHours(start, end); err != nil {
		return models.Doctor{}, err
	}
	existing, err := GetDoctor(ctx, doctorID)
	if err != nil {
		return models.Doctor{}, err
	}
	logging.Add(ctx,
		slog.String("previous_start_working_hour", existing.StartWorkingHour),
		slog.String("previous_end_working_hour", existing.EndWorkingHour),
	)

	doctor, err := db.SelectOne[models.Doctor](ctx,
		"UPDATE doctors SET start_working_hour = ?, end_working_hour = ? WHERE id = ? RETURNING "+doctorColumns,
		start, end, doctorID,
	)
	if err != nil {
		return models.Doctor{}, fmt.Errorf("update working hours for doctor %d: %w", doctorID, err)
	}

	return doctor, nil
}

func CreateDoctor(ctx context.Context, name, email, start, end string, createUser bool, hashedPassword string) (models.Doctor, error) {
	logging.Add(ctx,
		slog.String("start_working_hour", start),
		slog.String("end_working_hour", end),
	)

	name = strings.TrimSpace(name)
	if name == "" {
		return models.Doctor{}, ErrInvalidRequest("name is required")
	}
	if len(name) > 255 {
		return models.Doctor{}, ErrInvalidRequest("name must be 255 characters or fewer")
	}
	if err := ValidateWorkingHours(start, end); err != nil {
		return models.Doctor{}, err
	}

	email = strings.ToLower(strings.TrimSpace(email))
	if email != "" && !createUser {
		existing, err := db.SelectOne[models.User](ctx, "SELECT id, name, email, role FROM users WHERE email = ?", email)
		if err == nil {
			if !existing.IsDoctor() {
				return models.Doctor{}, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRole, "the user with that email is not a doctor", map[string]any{"email": email})
			}
			return insertDoctor(ctx, name, &existing.ID, start, end)
		}
		if !db.IsNotFound(err) {
			return models.Doctor{}, fmt.Errorf("lookup doctor user %s: %w", email, err)
		}
	}

	var userID *int64
	if email != "" || createUser {
		if email == "" {
			return models.Doctor{}, ErrInvalidRequest("email is required to create a doctor user")
		}
		if hashedPassword == "" {
			return models.Doctor{}, ErrInvalidRequest("hashed password is required to create a doctor user")
		}

		user := models.User{Name: name, Email: email, Role: models.RoleDoctor, Password: hashedPassword}
		if err := model.Create(ctx, &user); err != nil {
			if db.IsUniqueViolation(err) {
				return models.Doctor{}, NewAPIError(http.StatusConflict, CodeUserEmailTaken, fmt.Sprintf("a user with email %s already exists", email), map[string]any{"email": email})
			}
			return models.Doctor{}, fmt.Errorf("create doctor user: %w", err)
		}
		userID = &user.ID
	}

	return insertDoctor(ctx, name, userID, start, end)
}

func insertDoctor(ctx context.Context, name string, userID *int64, start, end string) (models.Doctor, error) {
	doctor, err := db.SelectOne[models.Doctor](ctx,
		`INSERT INTO doctors (user_id, name, start_working_hour, end_working_hour)
		 VALUES (?, ?, ?, ?) RETURNING `+doctorColumns,
		userID, name, start, end,
	)
	if err != nil {
		if db.IsUniqueViolation(err) {
			return models.Doctor{}, NewAPIError(http.StatusConflict, CodeDoctorUserLinked, "that user is already linked to another doctor", nil)
		}
		return models.Doctor{}, fmt.Errorf("create doctor: %w", err)
	}

	logging.Add(ctx,
		slog.Int64("doctor_id", doctor.ID),
		slog.String("start_working_hour", doctor.StartWorkingHour),
		slog.String("end_working_hour", doctor.EndWorkingHour),
	)

	return doctor, nil
}

func UpdateDoctor(ctx context.Context, doctorID int64, name, start, end string) (models.Doctor, error) {
	logging.Add(ctx,
		slog.Int64("doctor_id", doctorID),
		slog.String("start_working_hour", start),
		slog.String("end_working_hour", end),
	)

	name = strings.TrimSpace(name)
	if name == "" {
		return models.Doctor{}, ErrInvalidRequest("name is required")
	}
	if len(name) > 255 {
		return models.Doctor{}, ErrInvalidRequest("name must be 255 characters or fewer")
	}
	if err := ValidateWorkingHours(start, end); err != nil {
		return models.Doctor{}, err
	}
	existing, err := GetDoctor(ctx, doctorID)
	if err != nil {
		return models.Doctor{}, err
	}
	logging.Add(ctx,
		slog.String("previous_start_working_hour", existing.StartWorkingHour),
		slog.String("previous_end_working_hour", existing.EndWorkingHour),
	)

	doctor, err := db.SelectOne[models.Doctor](ctx,
		"UPDATE doctors SET name = ?, start_working_hour = ?, end_working_hour = ? WHERE id = ? RETURNING "+doctorColumns,
		name, start, end, doctorID,
	)
	if err != nil {
		return models.Doctor{}, fmt.Errorf("update doctor %d: %w", doctorID, err)
	}

	return doctor, nil
}
