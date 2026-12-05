package migrations

import (
	"context"

	"go.laravel.com/db"
)

func seedClinicData(ctx context.Context) error {
	stmts := []string{
		`INSERT INTO doctors (id, name, start_working_hour, end_working_hour) VALUES
			(1, 'Dr. Amina Okafor',  '09:00', '17:00'),
			(2, 'Dr. David Kamau',   '08:00', '16:00'),
			(3, 'Dr. Grace Wanjiku', '10:00', '18:00'),
			(4, 'Dr. Samuel Mwangi', '09:00', '13:00'),
			(5, 'Dr. Priya Patel',   '13:00', '17:00')
		ON CONFLICT (id) DO NOTHING`,
		`INSERT INTO patients (id, name) VALUES
			(1, 'Alice Muthoni'),
			(2, 'Brian Otieno')
		ON CONFLICT (id) DO NOTHING`,
		`SELECT setval(pg_get_serial_sequence('doctors', 'id'), COALESCE((SELECT MAX(id) FROM doctors), 1))`,
		`SELECT setval(pg_get_serial_sequence('patients', 'id'), COALESCE((SELECT MAX(id) FROM patients), 1))`,
	}

	for _, stmt := range stmts {
		if _, err := db.Exec(ctx, stmt); err != nil {
			return err
		}
	}

	return nil
}
