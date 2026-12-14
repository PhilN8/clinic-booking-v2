package openapi

import (
	"encoding/json"
	"strings"
	"testing"

	"app/actions"
)

type openAPIDoc struct {
	Paths      map[string]map[string]openAPIOp `json:"paths"`
	Components struct {
		SecuritySchemes map[string]struct {
			Type   string `json:"type"`
			Scheme string `json:"scheme"`
		} `json:"securitySchemes"`
		Schemas struct {
			ErrorCode struct {
				Enum []string `json:"enum"`
			} `json:"ErrorCode"`
		} `json:"schemas"`
		Responses map[string]any `json:"responses"`
	} `json:"components"`
}

type openAPIOp struct {
	OperationID string                `json:"operationId"`
	Security    []map[string][]string `json:"security"`
}

func TestOpenAPISpecConsistency(t *testing.T) {
	var doc openAPIDoc
	if err := json.Unmarshal(SpecBytes, &doc); err != nil {
		t.Fatalf("unmarshal openapi.json: %v", err)
	}

	expectedRoutes := map[string][]string{
		"/api/version":                      {"get"},
		"/api/healthz":                      {"get"},
		"/api/auth/register":                {"post"},
		"/api/auth/login":                   {"post"},
		"/api/auth/me":                      {"get"},
		"/api/auth/logout":                  {"post"},
		"/api/doctors":                      {"get"},
		"/api/doctors/{id}":                 {"get"},
		"/api/doctors/{id}/availability":    {"get"},
		"/api/appointments":                 {"post"},
		"/api/appointments/{id}/cancel":     {"patch"},
		"/api/appointments/{id}/reschedule": {"patch"},
		"/api/patients/{id}/appointments":   {"get"},
		"/api/my/appointments":              {"get"},
		"/api/doctor/schedule":              {"get"},
		"/api/doctor/working-hours":         {"patch"},
		"/api/doctor/appointments":          {"post"},
		"/api/admin/doctors":                {"get", "post"},
		"/api/admin/doctors/{id}":           {"patch"},
		"/api/admin/appointments":           {"get", "post"},
		"/api/admin/users":                  {"get"},
		"/api/admin/users/{id}/role":        {"patch"},
	}

	for path, methods := range expectedRoutes {
		ops, ok := doc.Paths[path]
		if !ok {
			t.Fatalf("missing path %q in openapi.json", path)
		}
		for _, m := range methods {
			op, ok := ops[m]
			if !ok {
				t.Fatalf("missing method %s for path %q in openapi.json", m, path)
			}
			if len(op.Security) == 0 {
				if !isPublic(path, m) {
					t.Fatalf("%s %s is missing BearerAuth security", m, path)
				}
			}
		}
	}

	for path := range doc.Paths {
		if _, ok := expectedRoutes[path]; !ok {
			t.Fatalf("unexpected undocumented path %q in openapi.json", path)
		}
	}

	bearer, ok := doc.Components.SecuritySchemes["BearerAuth"]
	if !ok || !strings.EqualFold(bearer.Type, "http") || !strings.EqualFold(bearer.Scheme, "bearer") {
		t.Fatalf("missing or invalid BearerAuth security scheme: %+v", bearer)
	}

	seenOps := make(map[string]bool)
	for path, methods := range doc.Paths {
		for method, op := range methods {
			if op.OperationID == "" {
				t.Fatalf("empty operationId on %s %s", method, path)
			}
			if seenOps[op.OperationID] {
				t.Fatalf("duplicate operationId %q", op.OperationID)
			}
			seenOps[op.OperationID] = true
		}
	}

	expectedCodes := []string{
		actions.CodeInvalidJSON,
		actions.CodeInvalidRequest,
		actions.CodeInvalidDate,
		actions.CodeInvalidTime,
		actions.CodeDoctorNotFound,
		actions.CodePatientNotFound,
		actions.CodeAppointmentNotFound,
		actions.CodeSlotNotAligned,
		actions.CodeOutsideWorkingHours,
		actions.CodeTooSoon,
		actions.CodeAppointmentInPast,
		actions.CodeBookingWindowExceeded,
		actions.CodeSlotTaken,
		actions.CodeAppointmentAlreadyCancelled,
		actions.CodeInvalidWorkingHours,
		actions.CodeInvalidRole,
		actions.CodeUserNotFound,
		actions.CodeUserEmailTaken,
		actions.CodeDoctorUserLinked,
		actions.CodeForbidden,
		actions.CodeInternalError,
	}

	enumSet := make(map[string]bool, len(doc.Components.Schemas.ErrorCode.Enum))
	for _, c := range doc.Components.Schemas.ErrorCode.Enum {
		enumSet[c] = true
	}
	for _, code := range expectedCodes {
		if !enumSet[code] {
			t.Fatalf("missing error code %q in openapi.json ErrorCode enum", code)
		}
	}

	var raw map[string]any
	if err := json.Unmarshal(SpecBytes, &raw); err != nil {
		t.Fatalf("unmarshal raw openapi.json: %v", err)
	}
	checkRefs(t, raw, raw)
}

func isPublic(path, method string) bool {
	switch path {
	case "/api/version", "/api/healthz", "/api/auth/register", "/api/auth/login", "/api/doctors", "/api/doctors/{id}", "/api/doctors/{id}/availability":
		return true
	case "/api/appointments":
		return method == "post"
	}
	return false
}

func checkRefs(t *testing.T, root map[string]any, node any) {
	t.Helper()
	switch v := node.(type) {
	case map[string]any:
		if ref, ok := v["$ref"].(string); ok {
			if !strings.HasPrefix(ref, "#/") {
				t.Fatalf("non-local $ref %q", ref)
			}
			parts := strings.Split(strings.TrimPrefix(ref, "#/"), "/")
			cur := any(root)
			for _, p := range parts {
				m, ok := cur.(map[string]any)
				if !ok {
					t.Fatalf("unresolvable $ref %q at %q", ref, p)
				}
				next, exists := m[p]
				if !exists {
					t.Fatalf("unresolvable $ref %q: missing %q", ref, p)
				}
				cur = next
			}
		}
		for _, child := range v {
			checkRefs(t, root, child)
		}
	case []any:
		for _, child := range v {
			checkRefs(t, root, child)
		}
	}
}
