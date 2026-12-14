package actions

import (
	"fmt"
	"net/http"
)

const (
	CodeInvalidJSON                 = "INVALID_JSON"
	CodeInvalidRequest              = "INVALID_REQUEST"
	CodeInvalidDate                 = "INVALID_DATE"
	CodeInvalidTime                 = "INVALID_TIME"
	CodeDoctorNotFound              = "DOCTOR_NOT_FOUND"
	CodePatientNotFound             = "PATIENT_NOT_FOUND"
	CodeAppointmentNotFound         = "APPOINTMENT_NOT_FOUND"
	CodeSlotNotAligned              = "SLOT_NOT_ALIGNED"
	CodeOutsideWorkingHours         = "OUTSIDE_WORKING_HOURS"
	CodeTooSoon                     = "TOO_SOON"
	CodeAppointmentInPast           = "APPOINTMENT_IN_PAST"
	CodeBookingWindowExceeded       = "BOOKING_WINDOW_EXCEEDED"
	CodeSlotTaken                   = "SLOT_TAKEN"
	CodeAppointmentAlreadyCancelled = "APPOINTMENT_ALREADY_CANCELLED"
	CodeInvalidWorkingHours         = "INVALID_WORKING_HOURS"
	CodeInvalidRole                 = "INVALID_ROLE"
	CodeUserNotFound                = "USER_NOT_FOUND"
	CodeUserEmailTaken              = "USER_EMAIL_TAKEN"
	CodeDoctorUserLinked            = "DOCTOR_USER_LINKED"
	CodeForbidden                   = "FORBIDDEN"
	CodeInternalError               = "INTERNAL_ERROR"
)

type APIError struct {
	Status  int
	Code    string
	Message string
	Details map[string]any
}

func (e *APIError) Error() string {
	return fmt.Sprintf("%s (%d): %s", e.Code, e.Status, e.Message)
}

func NewAPIError(status int, code, message string, details map[string]any) *APIError {
	return &APIError{
		Status:  status,
		Code:    code,
		Message: message,
		Details: details,
	}
}

func ErrInvalidJSON(msg string) *APIError {
	return NewAPIError(http.StatusBadRequest, CodeInvalidJSON, msg, nil)
}

func ErrInvalidRequest(msg string) *APIError {
	return NewAPIError(http.StatusBadRequest, CodeInvalidRequest, msg, nil)
}

func ErrInvalidDate(val string) *APIError {
	return NewAPIError(http.StatusBadRequest, CodeInvalidDate, fmt.Sprintf("invalid date %q: expected YYYY-MM-DD", val), map[string]any{"date": val})
}

func ErrInvalidTime(val string) *APIError {
	return NewAPIError(http.StatusBadRequest, CodeInvalidTime, fmt.Sprintf("invalid time %q: expected HH:MM in 24-hour format", val), map[string]any{"time": val})
}
