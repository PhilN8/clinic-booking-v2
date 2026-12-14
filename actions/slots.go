package actions

import (
	"fmt"
	"net/http"
	"time"
)

const (
	SlotDuration            = 30 * time.Minute
	MinLeadTime             = time.Hour
	GuestBookingWindowDays  = 7
	MemberBookingWindowDays = 30
)

type Slot struct {
	Start string `json:"start"`
	End   string `json:"end"`
}

// ParseDate parses a strict YYYY-MM-DD wall-clock date.
func ParseDate(s string) (time.Time, error) {
	if len(s) != 10 {
		return time.Time{}, ErrInvalidDate(s)
	}
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return time.Time{}, ErrInvalidDate(s)
	}
	return t, nil
}

// ParseClockTime parses a strict 24-hour HH:MM time and returns minutes since midnight.
func ParseClockTime(s string) (int, error) {
	if len(s) != 5 || s[2] != ':' {
		return 0, ErrInvalidTime(s)
	}
	t, err := time.Parse("15:04", s)
	if err != nil {
		return 0, ErrInvalidTime(s)
	}
	return t.Hour()*60 + t.Minute(), nil
}

// FormatMinutes formats minutes since midnight as HH:MM.
func FormatMinutes(mins int) string {
	return fmt.Sprintf("%02d:%02d", mins/60, mins%60)
}

// SlotInstant builds the wall-clock instant in clinicLoc for a date and minutes since midnight.
func SlotInstant(date time.Time, mins int, clinicLoc *time.Location) time.Time {
	return time.Date(date.Year(), date.Month(), date.Day(), mins/60, mins%60, 0, 0, clinicLoc)
}

// ValidateSlot checks working hours, 30-minute grid alignment, and the 1-hour lead-time rule.
func ValidateSlot(date time.Time, startMins, shiftStartMins, shiftEndMins int, now time.Time, clinicLoc *time.Location) error {
	// Rule 5 precedes rule 6 so out-of-window times report OUTSIDE_WORKING_HOURS rather than SLOT_NOT_ALIGNED.
	if startMins < shiftStartMins || startMins+30 > shiftEndMins {
		return NewAPIError(
			http.StatusUnprocessableEntity,
			CodeOutsideWorkingHours,
			fmt.Sprintf("start time %s is outside the doctor's working hours (%s-%s)", FormatMinutes(startMins), FormatMinutes(shiftStartMins), FormatMinutes(shiftEndMins)),
			map[string]any{
				"start_time":  FormatMinutes(startMins),
				"shift_start": FormatMinutes(shiftStartMins),
				"shift_end":   FormatMinutes(shiftEndMins),
			},
		)
	}

	if (startMins-shiftStartMins)%30 != 0 {
		return NewAPIError(
			http.StatusUnprocessableEntity,
			CodeSlotNotAligned,
			fmt.Sprintf("start time %s must align to 30-minute slots starting at %s", FormatMinutes(startMins), FormatMinutes(shiftStartMins)),
			map[string]any{
				"start_time":  FormatMinutes(startMins),
				"shift_start": FormatMinutes(shiftStartMins),
			},
		)
	}

	startInstant := SlotInstant(date, startMins, clinicLoc)
	if startInstant.Before(now.Add(MinLeadTime)) {
		return NewAPIError(
			http.StatusUnprocessableEntity,
			CodeTooSoon,
			fmt.Sprintf("appointment at %s %s must be booked at least 1 hour in advance", date.Format("2006-01-02"), FormatMinutes(startMins)),
			map[string]any{
				"appointment_date": date.Format("2006-01-02"),
				"start_time":       FormatMinutes(startMins),
			},
		)
	}

	return nil
}

// ValidateBookingWindow enforces the maximum advance booking window in clinic days.
func ValidateBookingWindow(date, now time.Time, maxDays int) error {
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	maxDate := today.AddDate(0, 0, maxDays)
	if date.After(maxDate) {
		msg := fmt.Sprintf("appointments may be booked up to %d days in advance", maxDays)
		if maxDays == GuestBookingWindowDays {
			msg = fmt.Sprintf("guests may book up to %d days in advance; register or log in to book up to %d days ahead", GuestBookingWindowDays, MemberBookingWindowDays)
		}
		return NewAPIError(
			http.StatusUnprocessableEntity,
			CodeBookingWindowExceeded,
			msg,
			map[string]any{
				"max_days": maxDays,
				"max_date": maxDate.Format("2006-01-02"),
			},
		)
	}
	return nil
}

// AvailableSlots generates the 30-minute slot grid for a shift, removing booked starts and slots < now + 1h.
func AvailableSlots(date time.Time, shiftStartMins, shiftEndMins int, bookedStarts map[string]bool, now time.Time, clinicLoc *time.Location) []Slot {
	slots := make([]Slot, 0)
	cutoff := now.Add(MinLeadTime)

	for m := shiftStartMins; m+30 <= shiftEndMins; m += 30 {
		startStr := FormatMinutes(m)
		if bookedStarts[startStr] {
			continue
		}
		if SlotInstant(date, m, clinicLoc).Before(cutoff) {
			continue
		}
		slots = append(slots, Slot{
			Start: startStr,
			End:   FormatMinutes(m + 30),
		})
	}

	return slots
}
