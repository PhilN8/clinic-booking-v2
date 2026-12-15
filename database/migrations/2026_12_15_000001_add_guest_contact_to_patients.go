package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addGuestContactToPatients(ctx context.Context) error {
	return schema.Alter(ctx, "patients", func(table *schema.Blueprint) {
		table.String("email").Nullable()
		table.String("phone").Nullable()
	})
}
