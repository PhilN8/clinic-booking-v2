package feature_test

import (
	"testing"

	"app/tests"
)

func TestEachRequestEmitsOneEvent(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/").AssertOK()

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "event", "request")
	assertField(t, event, "method", "GET")
	assertField(t, event, "path", "/")
	assertField(t, event, "route", "/")
	assertField(t, event, "status", float64(200))
	assertField(t, event, "outcome", "ok")
	assertField(t, event, "level", "INFO")

	if duration, ok := event["duration_ms"].(float64); !ok || duration < 0 {
		t.Errorf("duration_ms = %v, want a non-negative number", event["duration_ms"])
	}
}

func TestClientErrorsLogAtInfo(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/no-such-page").AssertStatus(404)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "path", "/no-such-page")
	assertField(t, event, "status", float64(404))
	assertField(t, event, "outcome", "client_error")
	assertField(t, event, "level", "INFO")
}

func TestProbePathsLogAtDebug(t *testing.T) {
	logs := tests.CaptureLogs()
	client := tests.New(t, logs.Option())

	client.Get("/health").AssertStatus(404)

	event := onlyRequestEvent(t, logs)

	assertField(t, event, "path", "/health")
	assertField(t, event, "status", float64(404))
	assertField(t, event, "level", "DEBUG")
}

func onlyRequestEvent(t *testing.T, logs *tests.Logs) map[string]any {
	t.Helper()

	events := logs.RequestEvents(t)
	if len(events) != 1 {
		t.Fatalf("got %d request events, want exactly 1: %v", len(events), events)
	}

	return events[0]
}

func assertField(t *testing.T, event map[string]any, key string, want any) {
	t.Helper()

	if got := event[key]; got != want {
		t.Errorf("%s = %v, want %v", key, got, want)
	}
}
