package tests

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"strings"
	"sync"
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/laraveltest"
	"go.laravel.com/web"
)

// Logs records what an application under test writes to its log so a test can
// assert on the events a hosting platform would receive.
type Logs struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

// CaptureLogs returns a recorder to pass to [New] through Option.
func CaptureLogs() *Logs {
	return &Logs{}
}

func (l *Logs) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()

	return l.buf.Write(p)
}

// Option installs the recorder as the application's logger, through the same
// handler chain production uses so records keep their context attributes. The
// framework only makes its logger the default slog logger when the application
// runs, so the recorder also takes that place for the duration of the test.
func (l *Logs) Option() laraveltest.Option {
	return laraveltest.OptionFunc(func(t testing.TB, o *laravel.Options) {
		logger := slog.New(web.LogHandler(slog.NewJSONHandler(l, &slog.HandlerOptions{
			Level: slog.LevelDebug,
		})))

		o.Logger = logger

		previous := slog.Default()
		slog.SetDefault(logger)
		t.Cleanup(func() { slog.SetDefault(previous) })
	})
}

// Events returns every record written so far, parsed from JSON.
func (l *Logs) Events(t testing.TB) []map[string]any {
	t.Helper()

	l.mu.Lock()
	defer l.mu.Unlock()

	var events []map[string]any
	for _, line := range strings.Split(strings.TrimSpace(l.buf.String()), "\n") {
		if line == "" {
			continue
		}

		var event map[string]any
		if err := json.Unmarshal([]byte(line), &event); err != nil {
			t.Fatalf("log line is not JSON: %q", line)
		}

		events = append(events, event)
	}

	return events
}

// RequestEvents returns only the application's per-request events, ignoring
// the framework's own log lines.
func (l *Logs) RequestEvents(t testing.TB) []map[string]any {
	t.Helper()

	var requests []map[string]any
	for _, event := range l.Events(t) {
		if event["event"] == "request" {
			requests = append(requests, event)
		}
	}

	return requests
}
