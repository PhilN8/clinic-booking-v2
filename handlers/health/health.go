package health

import (
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	if _, err := db.Exec(r, "SELECT 1"); err != nil {
		return web.JSON(map[string]string{"status": "unhealthy"}).WithStatus(http.StatusServiceUnavailable)
	}

	return web.JSON(map[string]string{"status": "ok"})
}
