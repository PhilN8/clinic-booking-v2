package openapi

import (
	_ "embed"

	"go.laravel.com/web"
)

//go:embed openapi.json
var SpecBytes []byte

//go:embed docs.html
var docsHTML string

func Spec(*web.Request) *web.Response {
	return web.Text(string(SpecBytes)).WithHeader("Content-Type", "application/json")
}

func Docs(*web.Request) *web.Response {
	return web.HTML(docsHTML)
}
