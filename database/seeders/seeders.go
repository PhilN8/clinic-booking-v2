package seeders

import (
	"context"
	"fmt"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"

	"app/models"
)

var All = []laravel.Seeder{
	{Name: "database", Run: database},
}

func database(ctx context.Context) error {
	hashedPassword, err := hash.Make(ctx, "password")
	if err != nil {
		return fmt.Errorf("hash default password: %w", err)
	}

	if _, err := upsertUser(ctx, "Clinic Admin", "admin@clinic.local", models.RoleAdmin, hashedPassword); err != nil {
		return err
	}

	doctorSeeds := []struct {
		doctorID int64
		name     string
		email    string
	}{
		{1, "Dr. Amina Okafor", "amina@clinic.local"},
		{2, "Dr. David Kamau", "david@clinic.local"},
		{3, "Dr. Grace Wanjiku", "grace@clinic.local"},
		{4, "Dr. Samuel Mwangi", "samuel@clinic.local"},
		{5, "Dr. Priya Patel", "priya@clinic.local"},
	}

	for _, ds := range doctorSeeds {
		userID, err := upsertUser(ctx, ds.name, ds.email, models.RoleDoctor, hashedPassword)
		if err != nil {
			return err
		}
		if _, err := db.Exec(ctx, "UPDATE doctors SET user_id = ? WHERE id = ? AND user_id IS NULL", userID, ds.doctorID); err != nil {
			return fmt.Errorf("link doctor %d: %w", ds.doctorID, err)
		}
	}

	patientUserID, err := upsertUser(ctx, "Alice Muthoni", "patient@clinic.local", models.RolePatient, hashedPassword)
	if err != nil {
		return err
	}
	if _, err := db.Exec(ctx, "UPDATE patients SET user_id = ? WHERE id = 1 AND user_id IS NULL", patientUserID); err != nil {
		return fmt.Errorf("link demo patient: %w", err)
	}

	return nil
}

func upsertUser(ctx context.Context, name, email, role, hashedPassword string) (int64, error) {
	existing, err := model.Query[models.User]().Where("email", "=", email).First(ctx)
	if err == nil {
		return existing.ID, nil
	}
	if !db.IsNotFound(err) {
		return 0, fmt.Errorf("lookup user %s: %w", email, err)
	}

	user := models.User{
		Name:     name,
		Email:    email,
		Role:     role,
		Password: hashedPassword,
	}
	if err := model.Create(ctx, &user); err != nil {
		return 0, fmt.Errorf("create user %s: %w", email, err)
	}

	return user.ID, nil
}
