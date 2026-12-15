package feature_test

import (
	"testing"

	"app/tests"
)

func TestClinicLandingAndDoctorDirectoryHaveSeparateRoutes(t *testing.T) {
	client := tests.New(t)

	client.Get("/").AssertOK().AssertInertia("Clinic/Home")
	client.Get("/doctors").AssertOK().AssertInertia("Clinic/Index")
	client.Get("/doctors/1").AssertOK().AssertInertia("Clinic/Doctor")
}
