package models

type Doctor struct {
	ID               int64  `json:"id"`
	Name             string `json:"name"`
	StartWorkingHour string `json:"start_working_hour"`
	EndWorkingHour   string `json:"end_working_hour"`
}
