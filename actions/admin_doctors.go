package actions

import (
	"context"
	"fmt"
	"strings"

	"go.laravel.com/db"

	"app/models"
)

type AdminDoctorFilter struct {
	Query   string
	Page    int
	PerPage int
}

type AdminDoctorsPage struct {
	Data []models.Doctor `json:"data"`
	Meta PaginationMeta  `json:"meta"`
}

func ListAdminDoctors(ctx context.Context, filter AdminDoctorFilter) (AdminDoctorsPage, error) {
	page, perPage, err := normalizePagination(filter.Page, filter.PerPage)
	if err != nil {
		return AdminDoctorsPage{}, err
	}

	var conditions []string
	var args []any

	if q := strings.TrimSpace(filter.Query); q != "" {
		conditions = append(conditions, "name ILIKE ?")
		args = append(args, "%"+q+"%")
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = " WHERE " + strings.Join(conditions, " AND ")
	}

	total, err := db.SelectOne[int64](ctx, "SELECT COUNT(*) FROM doctors"+whereClause, args...)
	if err != nil {
		return AdminDoctorsPage{}, fmt.Errorf("count admin doctors: %w", err)
	}

	offset := (page - 1) * perPage
	queryArgs := append(append([]any{}, args...), perPage, offset)
	rows, err := db.Select[models.Doctor](ctx, `
		SELECT id, user_id, name,
		       to_char(start_working_hour, 'HH24:MI') AS start_working_hour,
		       to_char(end_working_hour, 'HH24:MI') AS end_working_hour
		FROM doctors`+whereClause+`
		ORDER BY id ASC
		LIMIT ? OFFSET ?`,
		queryArgs...,
	)
	if err != nil {
		return AdminDoctorsPage{}, fmt.Errorf("list admin doctors: %w", err)
	}
	if rows == nil {
		rows = []models.Doctor{}
	}

	return AdminDoctorsPage{
		Data: rows,
		Meta: buildPaginationMeta(page, perPage, total),
	}, nil
}
