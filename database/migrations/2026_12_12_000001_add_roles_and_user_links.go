package migrations

import (
	"context"

	"go.laravel.com/db"
)

func addRolesAndUserLinks(ctx context.Context) error {
	stmts := []string{
		`ALTER TABLE users
			ADD COLUMN role TEXT NOT NULL DEFAULT 'patient'
				CHECK (role IN ('admin', 'doctor', 'patient')),
			ADD COLUMN api_token TEXT UNIQUE`,
		`ALTER TABLE doctors
			ADD COLUMN user_id BIGINT UNIQUE REFERENCES users(id)`,
		`ALTER TABLE patients
			ADD COLUMN user_id BIGINT UNIQUE REFERENCES users(id)`,
	}

	for _, stmt := range stmts {
		if _, err := db.Exec(ctx, stmt); err != nil {
			return err
		}
	}

	return nil
}
