package actions

import (
	"context"
	"fmt"
	"math"
	"strings"
	"time"

	"go.laravel.com/db"

	"app/models"
)

type PaginationMeta struct {
	CurrentPage int   `json:"current_page"`
	PerPage     int   `json:"per_page"`
	Total       int64 `json:"total"`
	LastPage    int   `json:"last_page"`
}

type AdminAppointmentRow struct {
	ID                 int64                    `json:"id"`
	DoctorID           int64                    `json:"doctor_id"`
	DoctorName         string                   `json:"doctor_name"`
	PatientID          int64                    `json:"patient_id"`
	PatientName        string                   `json:"patient_name"`
	AppointmentDate    string                   `json:"appointment_date"`
	StartTime          string                   `json:"start_time"`
	EndTime            string                   `json:"end_time"`
	Status             models.AppointmentStatus `json:"status"`
	CancellationReason *string                  `json:"cancellation_reason"`
	CancelledAt        *time.Time               `json:"cancelled_at"`
	CreatedAt          time.Time                `json:"created_at"`
	RescheduledFromID  *int64                   `json:"rescheduled_from_id"`
}

type AdminAppointmentFilter struct {
	Query    string
	Status   string
	DoctorID int64
	DateFrom string
	DateTo   string
	Page     int
	PerPage  int
}

type AdminAppointmentsPage struct {
	Data []AdminAppointmentRow `json:"data"`
	Meta PaginationMeta        `json:"meta"`
}

func normalizePagination(page, perPage int) (int, int, error) {
	if page == 0 {
		page = 1
	}
	if page < 1 {
		return 0, 0, ErrInvalidRequest("page must be a positive integer")
	}
	if perPage == 0 {
		perPage = 10
	}
	switch perPage {
	case 10, 25, 50:
	default:
		return 0, 0, ErrInvalidRequest("per_page must be 10, 25, or 50")
	}
	return page, perPage, nil
}

func buildPaginationMeta(page, perPage int, total int64) PaginationMeta {
	lastPage := 1
	if total > 0 {
		lastPage = int(math.Ceil(float64(total) / float64(perPage)))
	}
	return PaginationMeta{
		CurrentPage: page,
		PerPage:     perPage,
		Total:       total,
		LastPage:    lastPage,
	}
}

func ListAdminAppointments(ctx context.Context, filter AdminAppointmentFilter) (AdminAppointmentsPage, error) {
	page, perPage, err := normalizePagination(filter.Page, filter.PerPage)
	if err != nil {
		return AdminAppointmentsPage{}, err
	}

	var conditions []string
	var args []any

	if q := strings.TrimSpace(filter.Query); q != "" {
		like := "%" + q + "%"
		conditions = append(conditions, "(d.name ILIKE ? OR p.name ILIKE ?)")
		args = append(args, like, like)
	}

	if status := strings.TrimSpace(filter.Status); status != "" {
		switch models.AppointmentStatus(status) {
		case models.StatusBooked, models.StatusCancelled:
			conditions = append(conditions, "a.status = ?")
			args = append(args, status)
		default:
			return AdminAppointmentsPage{}, ErrInvalidRequest("status must be booked or cancelled")
		}
	}

	if filter.DoctorID < 0 {
		return AdminAppointmentsPage{}, ErrInvalidRequest("doctor_id must be a positive integer")
	}
	if filter.DoctorID > 0 {
		conditions = append(conditions, "a.doctor_id = ?")
		args = append(args, filter.DoctorID)
	}

	if dateFrom := strings.TrimSpace(filter.DateFrom); dateFrom != "" {
		if _, err := ParseDate(dateFrom); err != nil {
			return AdminAppointmentsPage{}, err
		}
		conditions = append(conditions, "a.appointment_date >= ?")
		args = append(args, dateFrom)
	}

	if dateTo := strings.TrimSpace(filter.DateTo); dateTo != "" {
		if _, err := ParseDate(dateTo); err != nil {
			return AdminAppointmentsPage{}, err
		}
		conditions = append(conditions, "a.appointment_date <= ?")
		args = append(args, dateTo)
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = " WHERE " + strings.Join(conditions, " AND ")
	}

	const baseFrom = ` FROM appointments a
		JOIN doctors d ON d.id = a.doctor_id
		JOIN patients p ON p.id = a.patient_id`

	total, err := db.SelectOne[int64](ctx, "SELECT COUNT(*)"+baseFrom+whereClause, args...)
	if err != nil {
		return AdminAppointmentsPage{}, fmt.Errorf("count admin appointments: %w", err)
	}

	offset := (page - 1) * perPage
	queryArgs := append(append([]any{}, args...), perPage, offset)
	rows, err := db.Select[AdminAppointmentRow](ctx, `
		SELECT a.id, a.doctor_id, d.name AS doctor_name, a.patient_id, p.name AS patient_name,
		       to_char(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
		       to_char(a.start_time, 'HH24:MI') AS start_time,
		       to_char(a.end_time, 'HH24:MI') AS end_time,
		       a.status, a.cancellation_reason, a.cancelled_at, a.created_at, a.rescheduled_from_id`+
		baseFrom+whereClause+`
		ORDER BY a.appointment_date DESC, a.start_time DESC, a.id DESC
		LIMIT ? OFFSET ?`,
		queryArgs...,
	)
	if err != nil {
		return AdminAppointmentsPage{}, fmt.Errorf("list admin appointments: %w", err)
	}
	if rows == nil {
		rows = []AdminAppointmentRow{}
	}

	return AdminAppointmentsPage{
		Data: rows,
		Meta: buildPaginationMeta(page, perPage, total),
	}, nil
}
