package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheHomePageRendersClinicIndex(t *testing.T) {
	client := tests.New(t)

	client.Get("/").AssertOK().AssertInertia("Clinic/Index")
}
