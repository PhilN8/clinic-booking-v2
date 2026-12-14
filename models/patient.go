package models

type Patient struct {
	ID     int64  `json:"id"`
	UserID *int64 `json:"user_id,omitempty"`
	Name   string `json:"name"`
}
