package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/mapup/geofencing/internal/database"
	"github.com/mapup/geofencing/internal/models"
)

type ViolationHandler struct {
	DB *database.DB
}

func NewViolationHandler(db *database.DB) *ViolationHandler {
	return &ViolationHandler{DB: db}
}

func (h *ViolationHandler) History(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	ctx := r.Context()

	vehicleID := r.URL.Query().Get("vehicle_id")
	geofenceID := r.URL.Query().Get("geofence_id")
	startDateStr := r.URL.Query().Get("start_date")
	endDateStr := r.URL.Query().Get("end_date")
	limitStr := r.URL.Query().Get("limit")

	limit := 50
	if limitStr != "" {
		parsedLimit, err := strconv.Atoi(limitStr)
		if err == nil && parsedLimit > 0 {
			limit = parsedLimit
		}
	}
	if limit > 500 {
		limit = 500
	}

	var startDate, endDate time.Time
	var err error
	if startDateStr != "" {
		startDate, err = time.Parse(time.RFC3339, startDateStr)
		if err != nil {
			// Try without offset or alternative format if needed, but RFC3339 is standard ISO 8601
			RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid start_date format: must be ISO 8601 (RFC3339), got %s", startDateStr))
			return
		}
	}
	if endDateStr != "" {
		endDate, err = time.Parse(time.RFC3339, endDateStr)
		if err != nil {
			RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid end_date format: must be ISO 8601 (RFC3339), got %s", endDateStr))
			return
		}
	}

	// 1. Build query filters
	filterSQL := " WHERE 1=1"
	var args []interface{}
	argCount := 1

	if vehicleID != "" {
		filterSQL += fmt.Sprintf(" AND v.vehicle_id = $%d", argCount)
		args = append(args, vehicleID)
		argCount++
	}
	if geofenceID != "" {
		filterSQL += fmt.Sprintf(" AND v.geofence_id = $%d", argCount)
		args = append(args, geofenceID)
		argCount++
	}
	if !startDate.IsZero() {
		filterSQL += fmt.Sprintf(" AND v.timestamp >= $%d", argCount)
		args = append(args, startDate)
		argCount++
	}
	if !endDate.IsZero() {
		filterSQL += fmt.Sprintf(" AND v.timestamp <= $%d", argCount)
		args = append(args, endDate)
		argCount++
	}

	// 2. Get total count matching the filters
	countQuery := `
		SELECT COUNT(*)
		FROM violations v
		JOIN vehicles veh ON v.vehicle_id = veh.id
		JOIN geofences g ON v.geofence_id = g.id
	` + filterSQL

	var totalCount int
	err = h.DB.Pool.QueryRow(ctx, countQuery, args...).Scan(&totalCount)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to count violations: %w", err))
		return
	}

	// 3. Query records with limit
	recordsQuery := `
		SELECT v.id, v.vehicle_id, veh.vehicle_number, v.geofence_id, g.name, v.event_type, v.latitude, v.longitude, v.timestamp
		FROM violations v
		JOIN vehicles veh ON v.vehicle_id = veh.id
		JOIN geofences g ON v.geofence_id = g.id
	` + filterSQL + fmt.Sprintf(" ORDER BY v.timestamp DESC LIMIT $%d", argCount)
	args = append(args, limit)

	rows, err := h.DB.Pool.Query(ctx, recordsQuery, args...)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch violations: %w", err))
		return
	}
	defer rows.Close()

	violations := []models.Violation{}
	for rows.Next() {
		var v models.Violation
		err := rows.Scan(
			&v.ID,
			&v.VehicleID,
			&v.VehicleNumber,
			&v.GeofenceID,
			&v.GeofenceName,
			&v.EventType,
			&v.Latitude,
			&v.Longitude,
			&v.Timestamp,
		)
		if err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse violation row: %w", err))
			return
		}
		violations = append(violations, v)
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.GetViolationsResponse{
		Violations: violations,
		TotalCount: totalCount,
		TimeNS:     fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}
