package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

type ErrorResponse struct {
	Error  string `json:"error"`
	TimeNS string `json:"time_ns"`
}

func RenderJSON(w http.ResponseWriter, status int, startTime time.Time, data interface{}) {
	w.Header().Set("Content-Type", "application/json")

	// If data is a map or struct, we need to inject or set time_ns before marshal.
	// But in models.go we already defined all DTO response structs with a TimeNS field!
	// Let's use reflection or cast, or simply set it in each handler since they are distinct structs.
	// However, if there's a validation error, we can render an ErrorResponse.
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func RenderError(w http.ResponseWriter, status int, startTime time.Time, err error) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	elapsed := time.Since(startTime).Nanoseconds()
	_ = json.NewEncoder(w).Encode(ErrorResponse{
		Error:  err.Error(),
		TimeNS: fmt.Sprintf("%d", elapsed),
	})
}
