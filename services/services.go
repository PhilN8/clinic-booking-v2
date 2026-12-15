package services

import (
	"context"
	"fmt"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	ClinicLoc   *time.Location
	ServiceName string
	Environment string
	Commit      string
	Region      string
}

func New(env *config.Env, app *laravel.App) Services {
	tzName := env.String("CLINIC_TZ", "Africa/Nairobi")
	loc, err := time.LoadLocation(tzName)
	if err != nil {
		panic(fmt.Sprintf("invalid CLINIC_TZ %q: %v", tzName, err))
	}

	return Services{
		ClinicLoc:   loc,
		ServiceName: env.String("RENDER_SERVICE_NAME", ""),
		Environment: env.String("APP_ENV", ""),
		Commit:      env.String("RENDER_GIT_COMMIT", ""),
		Region:      env.String("RENDER_REGION", ""),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
