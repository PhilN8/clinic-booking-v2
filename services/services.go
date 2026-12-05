package services

import (
	"context"
	"fmt"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	ClinicLoc *time.Location
}

func New(env *config.Env, app *laravel.App) Services {
	tzName := env.String("CLINIC_TZ", "Africa/Nairobi")
	loc, err := time.LoadLocation(tzName)
	if err != nil {
		panic(fmt.Sprintf("invalid CLINIC_TZ %q: %v", tzName, err))
	}

	return Services{ClinicLoc: loc}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
