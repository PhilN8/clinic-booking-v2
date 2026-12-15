package models

type Patient struct {
	ID     int64   `json:"id"`
	UserID *int64  `json:"user_id,omitempty"`
	Name   string  `json:"name"`
	Email  *string `json:"-"`
	Phone  *string `json:"-"`
}

type PatientContact struct {
	ID    int64   `json:"id"`
	Name  string  `json:"name"`
	Email *string `json:"email,omitempty"`
	Phone *string `json:"phone,omitempty"`
}
