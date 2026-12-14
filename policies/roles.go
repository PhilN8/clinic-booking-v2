package policies

import (
	"context"
	"slices"

	"go.laravel.com/auth"
	"go.laravel.com/db"

	"app/models"
)

func RequireAdmin() auth.Ability[models.User] {
	return RequireRoles(models.RoleAdmin)
}

func RequireDoctor() auth.Ability[models.User] {
	return RequireRoles(models.RoleDoctor)
}

func RequirePatient() auth.Ability[models.User] {
	return RequireRoles(models.RolePatient)
}

func RequireRoles(roles ...string) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user != nil && slices.Contains(roles, user.Role))
	}
}

func ManageDoctor(doctorID int64) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if user.IsAdmin() {
			return nil
		}
		if !user.IsDoctor() {
			return auth.Allow(false)
		}

		linkedID, err := db.SelectOne[int64](ctx, "SELECT id FROM doctors WHERE user_id = ?", user.ID)
		return auth.Allow(err == nil && linkedID == doctorID)
	}
}
