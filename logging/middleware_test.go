package logging

import (
	"log/slog"
	"net/http"
	"testing"
)

// No route in the application returns a server error today, so the severity
// mapping is verified here rather than through a request.
func TestLevel(t *testing.T) {
	cases := []struct {
		name   string
		status int
		path   string
		want   slog.Level
	}{
		{"success", http.StatusOK, "/", slog.LevelInfo},
		{"client error", http.StatusNotFound, "/no-such-page", slog.LevelInfo},
		{"server error", http.StatusInternalServerError, "/no-such-page", slog.LevelError},
		{"probe", http.StatusNotFound, "/health", slog.LevelDebug},
		{"failed probe", http.StatusInternalServerError, "/v1/models", slog.LevelError},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := level(tc.status, tc.path); got != tc.want {
				t.Errorf("level(%d, %q) = %v, want %v", tc.status, tc.path, got, tc.want)
			}
		})
	}
}

func TestOutcome(t *testing.T) {
	cases := []struct {
		status int
		want   string
	}{
		{http.StatusOK, "ok"},
		{http.StatusCreated, "ok"},
		{http.StatusBadRequest, "client_error"},
		{http.StatusNotFound, "client_error"},
		{http.StatusInternalServerError, "server_error"},
	}

	for _, tc := range cases {
		if got := outcome(tc.status); got != tc.want {
			t.Errorf("outcome(%d) = %q, want %q", tc.status, got, tc.want)
		}
	}
}
