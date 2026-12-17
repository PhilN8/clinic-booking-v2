package actions

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"go.laravel.com/db"

	"app/models"
)

type AdminUserFilter struct {
	Query   string
	Role    string
	Page    int
	PerPage int
}

type AdminUsersPage struct {
	Data []models.User  `json:"data"`
	Meta PaginationMeta `json:"meta"`
}

func ListAdminUsers(ctx context.Context, filter AdminUserFilter) (AdminUsersPage, error) {
	page, perPage, err := normalizePagination(filter.Page, filter.PerPage)
	if err != nil {
		return AdminUsersPage{}, err
	}

	var conditions []string
	var args []any

	if q := strings.TrimSpace(filter.Query); q != "" {
		like := "%" + q + "%"
		conditions = append(conditions, "(name ILIKE ? OR email ILIKE ?)")
		args = append(args, like, like)
	}

	if role := strings.TrimSpace(filter.Role); role != "" {
		if !models.IsValidRole(role) {
			return AdminUsersPage{}, NewAPIError(http.StatusUnprocessableEntity, CodeInvalidRole, "role must be admin, doctor, or patient", map[string]any{"role": role})
		}
		conditions = append(conditions, "role = ?")
		args = append(args, role)
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = " WHERE " + strings.Join(conditions, " AND ")
	}

	total, err := db.SelectOne[int64](ctx, "SELECT COUNT(*) FROM users"+whereClause, args...)
	if err != nil {
		return AdminUsersPage{}, fmt.Errorf("count admin users: %w", err)
	}

	offset := (page - 1) * perPage
	queryArgs := append(append([]any{}, args...), perPage, offset)
	rows, err := db.Select[models.User](ctx, `
		SELECT id, name, email, role, created_at, updated_at
		FROM users`+whereClause+`
		ORDER BY id ASC
		LIMIT ? OFFSET ?`,
		queryArgs...,
	)
	if err != nil {
		return AdminUsersPage{}, fmt.Errorf("list admin users: %w", err)
	}
	if rows == nil {
		rows = []models.User{}
	}

	return AdminUsersPage{
		Data: rows,
		Meta: buildPaginationMeta(page, perPage, total),
	}, nil
}
