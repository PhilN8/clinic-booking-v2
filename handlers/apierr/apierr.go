package apierr

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"

	"go.laravel.com/web"

	"app/actions"
)

const maxBodyBytes = 1 << 20 // 1 MiB

type envelope struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string         `json:"code"`
	Message string         `json:"message"`
	Details map[string]any `json:"details,omitempty"`
}

func Respond(apiErr *actions.APIError) *web.Response {
	return web.JSON(envelope{
		Error: errorBody{
			Code:    apiErr.Code,
			Message: apiErr.Message,
			Details: apiErr.Details,
		},
	}).WithStatus(apiErr.Status)
}

func Fail(err error) *web.Response {
	var apiErr *actions.APIError
	if errors.As(err, &apiErr) {
		return Respond(apiErr)
	}

	return Respond(actions.NewAPIError(
		http.StatusInternalServerError,
		actions.CodeInternalError,
		"an internal error occurred",
		nil,
	))
}

func PathInt64(r *web.Request, name string) (int64, error) {
	raw := r.PathValue(name)
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		return 0, actions.ErrInvalidRequest(name + " must be a positive integer")
	}
	return id, nil
}

func DecodeJSON(r *web.Request, dst any, optional bool) error {
	if r.Body == nil {
		if optional {
			return nil
		}
		return actions.ErrInvalidJSON("request body is required")
	}

	limited := io.LimitReader(r.Body, maxBodyBytes+1)
	raw, err := io.ReadAll(limited)
	if err != nil {
		return actions.ErrInvalidJSON("failed to read request body")
	}
	if len(raw) > maxBodyBytes {
		return actions.ErrInvalidJSON("request body exceeds 1 MiB limit")
	}
	if len(bytes.TrimSpace(raw)) == 0 {
		if optional {
			return nil
		}
		return actions.ErrInvalidJSON("request body is required")
	}

	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return actions.ErrInvalidJSON("malformed JSON or unknown field: " + err.Error())
	}

	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		return actions.ErrInvalidJSON("unexpected trailing data after JSON body")
	}

	return nil
}
