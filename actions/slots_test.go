package actions

import (
	"errors"
	"testing"
	"time"
)

func mustLoc(t *testing.T, name string) *time.Location {
	t.Helper()
	loc, err := time.LoadLocation(name)
	if err != nil {
		t.Fatalf("load location %s: %v", name, err)
	}
	return loc
}

func assertAPIErrorCode(t *testing.T, err error, wantCode string) {
	t.Helper()
	if err == nil {
		t.Fatalf("expected error %s, got nil", wantCode)
	}
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("expected *APIError, got %T: %v", err, err)
	}
	if apiErr.Code != wantCode {
		t.Fatalf("error code = %q, want %q (msg: %s)", apiErr.Code, wantCode, apiErr.Message)
	}
}

func TestParseDateAndTime(t *testing.T) {
	dateCases := []struct {
		name    string
		input   string
		wantErr string
	}{
		{name: "valid date", input: "2026-12-22"},
		{name: "invalid calendar day", input: "2026-02-30", wantErr: CodeInvalidDate},
		{name: "short format", input: "2026-2-2", wantErr: CodeInvalidDate},
		{name: "empty", input: "", wantErr: CodeInvalidDate},
	}

	for _, tc := range dateCases {
		t.Run("date/"+tc.name, func(t *testing.T) {
			_, err := ParseDate(tc.input)
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			assertAPIErrorCode(t, err, tc.wantErr)
		})
	}

	timeCases := []struct {
		name     string
		input    string
		wantMins int
		wantErr  string
	}{
		{name: "valid morning", input: "09:00", wantMins: 9 * 60},
		{name: "valid afternoon", input: "16:30", wantMins: 16*60 + 30},
		{name: "single digit hour rejected", input: "9:00", wantErr: CodeInvalidTime},
		{name: "minute 60 rejected", input: "23:60", wantErr: CodeInvalidTime},
		{name: "hour 24 rejected", input: "24:00", wantErr: CodeInvalidTime},
	}

	for _, tc := range timeCases {
		t.Run("time/"+tc.name, func(t *testing.T) {
			got, err := ParseClockTime(tc.input)
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				if got != tc.wantMins {
					t.Fatalf("got %d mins, want %d", got, tc.wantMins)
				}
				return
			}
			assertAPIErrorCode(t, err, tc.wantErr)
		})
	}
}

func TestValidateSlot(t *testing.T) {
	loc := mustLoc(t, "Africa/Nairobi")
	targetDate := time.Date(2026, 12, 22, 0, 0, 0, 0, loc)
	shiftStart := 9 * 60
	shiftEnd := 17 * 60

	cases := []struct {
		name      string
		startTime string
		now       time.Time
		wantErr   string
	}{
		{
			name:      "exact shift start allowed",
			startTime: "09:00",
			now:       time.Date(2026, 12, 22, 7, 0, 0, 0, loc),
		},
		{
			name:      "last slot ending at shift end allowed",
			startTime: "16:30",
			now:       time.Date(2026, 12, 22, 7, 0, 0, 0, loc),
		},
		{
			name:      "at shift end rejected as outside working hours",
			startTime: "17:00",
			now:       time.Date(2026, 12, 22, 7, 0, 0, 0, loc),
			wantErr:   CodeOutsideWorkingHours,
		},
		{
			name:      "before shift start reports outside working hours not misaligned",
			startTime: "08:30",
			now:       time.Date(2026, 12, 22, 6, 0, 0, 0, loc),
			wantErr:   CodeOutsideWorkingHours,
		},
		{
			name:      "one minute past last valid start rejected",
			startTime: "16:31",
			now:       time.Date(2026, 12, 22, 7, 0, 0, 0, loc),
			wantErr:   CodeOutsideWorkingHours,
		},
		{
			name:      "off-grid inside window rejected as misaligned",
			startTime: "09:15",
			now:       time.Date(2026, 12, 22, 7, 0, 0, 0, loc),
			wantErr:   CodeSlotNotAligned,
		},
		{
			name:      "exactly 60 minutes away allowed",
			startTime: "10:00",
			now:       time.Date(2026, 12, 22, 9, 0, 0, 0, loc),
		},
		{
			name:      "59 minutes 59 seconds away rejected as too soon",
			startTime: "10:00",
			now:       time.Date(2026, 12, 22, 9, 0, 1, 0, loc),
			wantErr:   CodeTooSoon,
		},
		{
			name:      "30 minutes away rejected as too soon",
			startTime: "10:00",
			now:       time.Date(2026, 12, 22, 9, 30, 0, 0, loc),
			wantErr:   CodeTooSoon,
		},
		{
			name:      "in the past rejected as too soon",
			startTime: "10:00",
			now:       time.Date(2026, 12, 22, 11, 0, 0, 0, loc),
			wantErr:   CodeTooSoon,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			startMins, err := ParseClockTime(tc.startTime)
			if err != nil {
				t.Fatalf("parse time: %v", err)
			}
			err = ValidateSlot(targetDate, startMins, shiftStart, shiftEnd, tc.now, loc)
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			assertAPIErrorCode(t, err, tc.wantErr)
		})
	}
}

func TestAvailableSlots(t *testing.T) {
	loc := mustLoc(t, "Africa/Nairobi")
	targetDate := time.Date(2026, 12, 22, 0, 0, 0, 0, loc)
	earlyNow := time.Date(2026, 12, 22, 6, 0, 0, 0, loc)

	t.Run("full 09:00-17:00 shift yields 16 slots", func(t *testing.T) {
		slots := AvailableSlots(targetDate, 9*60, 17*60, map[string]bool{}, earlyNow, loc)
		if len(slots) != 16 {
			t.Fatalf("got %d slots, want 16", len(slots))
		}
		if slots[0].Start != "09:00" || slots[0].End != "09:30" {
			t.Fatalf("first slot = %+v, want 09:00-09:30", slots[0])
		}
		if slots[15].Start != "16:30" || slots[15].End != "17:00" {
			t.Fatalf("last slot = %+v, want 16:30-17:00", slots[15])
		}
	})

	t.Run("single 30-min shift yields 1 slot", func(t *testing.T) {
		slots := AvailableSlots(targetDate, 9*60, 9*60+30, map[string]bool{}, earlyNow, loc)
		if len(slots) != 1 || slots[0].Start != "09:00" || slots[0].End != "09:30" {
			t.Fatalf("got %+v, want single 09:00-09:30 slot", slots)
		}
	})

	t.Run("excludes booked slots and slots within 1-hour cutoff", func(t *testing.T) {
		now := time.Date(2026, 12, 22, 14, 30, 0, 0, loc) // cutoff is 15:30
		booked := map[string]bool{"16:00": true}
		slots := AvailableSlots(targetDate, 9*60, 17*60, booked, now, loc)
		if len(slots) != 2 {
			t.Fatalf("got %+v, want 2 slots (15:30 and 16:30)", slots)
		}
		if slots[0].Start != "15:30" || slots[1].Start != "16:30" {
			t.Fatalf("got %+v, want 15:30 and 16:30", slots)
		}
	})
}
