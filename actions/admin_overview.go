package actions

import (
	"context"
	"fmt"

	"go.laravel.com/date"
	"go.laravel.com/db"

	"app/models"
	"app/services"
)

type AdminOverviewMetrics struct {
	TodayAppointments  int64 `json:"today_appointments"`
	UpcomingBooked     int64 `json:"upcoming_booked"`
	CancelledLast7Days int64 `json:"cancelled_last_7_days"`
	Doctors            int64 `json:"doctors"`
	Patients           int64 `json:"patients"`
}

type AdminTrendPoint struct {
	Date  string `json:"date"`
	Count int64  `json:"count"`
}

type AdminScheduleRow struct {
	ID              int64                    `json:"id"`
	DoctorID        int64                    `json:"doctor_id"`
	DoctorName      string                   `json:"doctor_name"`
	PatientID       int64                    `json:"patient_id"`
	PatientName     string                   `json:"patient_name"`
	AppointmentDate string                   `json:"appointment_date"`
	StartTime       string                   `json:"start_time"`
	EndTime         string                   `json:"end_time"`
	Status          models.AppointmentStatus `json:"status"`
}

type AdminOverview struct {
	Metrics       AdminOverviewMetrics `json:"metrics"`
	Trend         []AdminTrendPoint    `json:"trend"`
	TodaySchedule []AdminScheduleRow   `json:"today_schedule"`
	TodayDate     string               `json:"today_date"`
	ClinicTz      string               `json:"clinic_tz"`
}

func GetAdminOverview(ctx context.Context) (AdminOverview, error) {
	loc := services.From(ctx).ClinicLoc
	now := date.Now(ctx).In(loc)
	today := now.Format("2006-01-02")

	schedule, err := db.Select[AdminScheduleRow](ctx, `
		SELECT a.id, a.doctor_id, d.name AS doctor_name, a.patient_id, p.name AS patient_name,
		       to_char(a.appointment_date, 'YYYY-MM-DD') AS appointment_date,
		       to_char(a.start_time, 'HH24:MI') AS start_time,
		       to_char(a.end_time, 'HH24:MI') AS end_time,
		       a.status
		FROM appointments a
		JOIN doctors d ON d.id = a.doctor_id
		JOIN patients p ON p.id = a.patient_id
		WHERE a.appointment_date = ? AND a.status = 'booked'
		ORDER BY a.start_time ASC, a.id ASC`,
		today,
	)
	if err != nil {
		return AdminOverview{}, fmt.Errorf("list today's schedule: %w", err)
	}
	if schedule == nil {
		schedule = []AdminScheduleRow{}
	}

	type bookedStartRow struct {
		AppointmentDate string `db:"appointment_date"`
		StartTime       string `db:"start_time"`
	}
	bookedRows, err := db.Select[bookedStartRow](ctx, `
		SELECT to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date,
		       to_char(start_time, 'HH24:MI') AS start_time
		FROM appointments
		WHERE status = 'booked'`,
	)
	if err != nil {
		return AdminOverview{}, fmt.Errorf("count upcoming bookings: %w", err)
	}
	var upcomingBooked int64
	for _, row := range bookedRows {
		appt := models.Appointment{AppointmentDate: row.AppointmentDate, StartTime: row.StartTime}
		if isUpcoming(appt, now, loc) {
			upcomingBooked++
		}
	}

	cancelledLast7Days, err := db.SelectOne[int64](ctx,
		"SELECT COUNT(*) FROM appointments WHERE status = 'cancelled' AND cancelled_at >= ?",
		now.AddDate(0, 0, -7).UTC(),
	)
	if err != nil {
		return AdminOverview{}, fmt.Errorf("count recent cancellations: %w", err)
	}

	doctors, err := db.SelectOne[int64](ctx, "SELECT COUNT(*) FROM doctors")
	if err != nil {
		return AdminOverview{}, fmt.Errorf("count doctors: %w", err)
	}
	patients, err := db.SelectOne[int64](ctx, "SELECT COUNT(*) FROM patients")
	if err != nil {
		return AdminOverview{}, fmt.Errorf("count patients: %w", err)
	}

	type trendRow struct {
		AppointmentDate string `db:"appointment_date"`
		Total           int64  `db:"total"`
	}
	trendEnd := now.AddDate(0, 0, 13).Format("2006-01-02")
	trendRows, err := db.Select[trendRow](ctx, `
		SELECT to_char(appointment_date, 'YYYY-MM-DD') AS appointment_date, COUNT(*) AS total
		FROM appointments
		WHERE status = 'booked' AND appointment_date >= ? AND appointment_date <= ?
		GROUP BY appointment_date`,
		today, trendEnd,
	)
	if err != nil {
		return AdminOverview{}, fmt.Errorf("load booking trend: %w", err)
	}
	countsByDate := make(map[string]int64, len(trendRows))
	for _, row := range trendRows {
		countsByDate[row.AppointmentDate] = row.Total
	}
	trend := make([]AdminTrendPoint, 0, 14)
	for i := 0; i < 14; i++ {
		day := now.AddDate(0, 0, i).Format("2006-01-02")
		trend = append(trend, AdminTrendPoint{Date: day, Count: countsByDate[day]})
	}

	return AdminOverview{
		Metrics: AdminOverviewMetrics{
			TodayAppointments:  int64(len(schedule)),
			UpcomingBooked:     upcomingBooked,
			CancelledLast7Days: cancelledLast7Days,
			Doctors:            doctors,
			Patients:           patients,
		},
		Trend:         trend,
		TodaySchedule: schedule,
		TodayDate:     today,
		ClinicTz:      loc.String(),
	}, nil
}
