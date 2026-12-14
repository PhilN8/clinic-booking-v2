package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
)

const (
	RoleAdmin   = "admin"
	RoleDoctor  = "doctor"
	RolePatient = "patient"
)

type User struct {
	ID              int64      `json:"id"`
	Name            string     `json:"name"`
	Email           string     `json:"email"`
	Role            string     `json:"role"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	Password        string     `json:"-"`
	RememberToken   *string    `json:"-"`
	APIToken        *string    `json:"-"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func (u User) IsAdmin() bool {
	return u.Role == RoleAdmin
}

func (u User) IsDoctor() bool {
	return u.Role == RoleDoctor
}

func (u User) IsPatient() bool {
	return u.Role == RolePatient
}

func IsValidRole(role string) bool {
	return role == RoleAdmin || role == RoleDoctor || role == RolePatient
}

func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
