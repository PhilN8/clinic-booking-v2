// Package logging writes the single structured event that describes each
// finished HTTP request.
package logging

import (
	"cmp"
	"log/slog"
	"net/http"
	"time"

	"go.laravel.com/web"
)

// probePaths are requested by the local model-runtime discovery built into
// OpenCode, which probes http://127.0.0.1:8000 every thirty seconds from any
// project and never checks the health response before fetching /v1/models.
// The plugin stays enabled because it is the tool's default, so these requests
// keep arriving whenever a developer serves this app on port 8000. Logging them
// at debug keeps that noise out of local development without hiding anything
// the application serves.
//
// See https://github.com/anomalyco/opencode/issues/45172.
var probePaths = map[string]bool{
	"/health":    true,
	"/v1/models": true,
}

// LogRequests writes one event per request once the handler has finished.
type LogRequests struct{}

func (LogRequests) Handle(r *web.Request, next web.Next) *web.Response {
	started := time.Now()

	res := next(r)

	status := cmp.Or(res.Status, http.StatusOK)

	slog.Log(r, level(status, r.URL.Path), "request",
		"event", "request",
		"method", r.Method,
		"path", r.URL.Path,
		"route", r.Route().URI,
		"status", status,
		"duration_ms", float64(time.Since(started).Microseconds())/1000,
		"outcome", outcome(status),
	)

	return res
}

func level(status int, path string) slog.Level {
	switch {
	case status >= http.StatusInternalServerError:
		return slog.LevelError
	case probePaths[path]:
		return slog.LevelDebug
	default:
		return slog.LevelInfo
	}
}

func outcome(status int) string {
	switch {
	case status >= http.StatusInternalServerError:
		return "server_error"
	case status >= http.StatusBadRequest:
		return "client_error"
	default:
		return "ok"
	}
}
