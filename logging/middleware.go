// Package logging writes the single structured event that describes each
// finished HTTP request.
package logging

import (
	"cmp"
	"context"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"go.laravel.com/web"

	"app/models"
	"app/services"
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
	event := &Event{}
	ctx := context.WithValue(r.Context(), eventContextKey{}, event)
	r = r.WithContext(ctx)

	started := time.Now()
	Add(r, stringAttr("ip", r.IP()), stringAttr("user_agent", r.UserAgent()))

	appServices := services.From(r)
	Add(r,
		stringAttr("service", appServices.ServiceName),
		stringAttr("env", appServices.Environment),
		stringAttr("commit", appServices.Commit),
		stringAttr("region", appServices.Region),
	)

	res := next(r)

	status := cmp.Or(res.Status, http.StatusOK)

	attrs := []slog.Attr{
		slog.String("event", "request"),
		slog.String("method", r.Method),
		slog.String("path", r.URL.Path),
		slog.String("route", r.Route().URI),
		slog.Int("status", status),
		slog.Float64("duration_ms", float64(time.Since(started).Microseconds())/1000),
		slog.String("outcome", outcome(status)),
	}
	attrs = append(attrs, event.snapshot()...)
	slog.LogAttrs(r, level(status, r.URL.Path), "request", attrs...)

	return res
}

// RecordActor adds the authenticated user's identity to the request event.
type RecordActor struct{}

func (RecordActor) Handle(r *web.Request, next web.Next) *web.Response {
	if user := models.CurrentUser(r); user != nil {
		Add(r, slog.Int64("user_id", user.ID), slog.String("user_role", user.Role))
	}

	return next(r)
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

type eventContextKey struct{}

// Event holds attributes that handlers and actions add to a request event.
type Event struct {
	mu    sync.Mutex
	attrs []slog.Attr
}

// Add adds or replaces business attributes on the current request event.
func Add(ctx context.Context, attrs ...slog.Attr) {
	event, ok := ctx.Value(eventContextKey{}).(*Event)
	if !ok {
		return
	}

	event.add(attrs...)
}

func (e *Event) add(attrs ...slog.Attr) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for _, attr := range attrs {
		if attr.Key == "" {
			continue
		}

		replaced := false
		for i := range e.attrs {
			if e.attrs[i].Key == attr.Key {
				e.attrs[i] = attr
				replaced = true
				break
			}
		}
		if !replaced {
			e.attrs = append(e.attrs, attr)
		}
	}
}

func (e *Event) snapshot() []slog.Attr {
	e.mu.Lock()
	defer e.mu.Unlock()

	return append([]slog.Attr(nil), e.attrs...)
}

func stringAttr(key, value string) slog.Attr {
	if value == "" {
		return slog.Attr{}
	}

	return slog.String(key, value)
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
