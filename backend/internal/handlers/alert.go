package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/mapup/geofencing/internal/database"
	"github.com/mapup/geofencing/internal/models"
)

type AlertHandler struct {
	DB *database.DB
}

func NewAlertHandler(db *database.DB) *AlertHandler {
	return &AlertHandler{DB: db}
}

func (h *AlertHandler) Configure(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	var req models.ConfigureAlertRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid request body: %w", err))
		return
	}

	// Validation
	if req.GeofenceID == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("geofence_id is required"))
		return
	}
	if req.EventType != "entry" && req.EventType != "exit" && req.EventType != "both" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid event_type: must be one of: entry, exit, both"))
		return
	}

	ctx := r.Context()

	// Verify geofence exists
	var gExists bool
	err := h.DB.Pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM geofences WHERE id = $1)", req.GeofenceID).Scan(&gExists)
	if err != nil || !gExists {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("geofence not found with ID: %s", req.GeofenceID))
		return
	}

	// Verify vehicle exists if provided
	if req.VehicleID != nil && *req.VehicleID != "" {
		var vExists bool
		err = h.DB.Pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM vehicles WHERE id = $1)", *req.VehicleID).Scan(&vExists)
		if err != nil || !vExists {
			RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("vehicle not found with ID: %s", *req.VehicleID))
			return
		}
	} else {
		// Ensure it's stored as nil if empty string is passed
		req.VehicleID = nil
	}

	// Generate Alert ID
	alertID := "alert_" + uuid.New().String()[:8]
	status := "active"

	// Insert alert config
	query := `
		INSERT INTO alert_configs (id, geofence_id, vehicle_id, event_type, status)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err = h.DB.Pool.Exec(ctx, query, alertID, req.GeofenceID, req.VehicleID, req.EventType, status)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to save alert configuration: %w", err))
		return
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.ConfigureAlertResponse{
		AlertID:    alertID,
		GeofenceID: req.GeofenceID,
		VehicleID:  req.VehicleID,
		EventType:  req.EventType,
		Status:     status,
		TimeNS:     fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusCreated, startTime, response)
}

func (h *AlertHandler) List(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	ctx := r.Context()

	geofenceIDFilter := r.URL.Query().Get("geofence_id")
	vehicleIDFilter := r.URL.Query().Get("vehicle_id")

	query := `
		SELECT a.id, a.geofence_id, g.name, a.vehicle_id, v.vehicle_number, a.event_type, a.status, a.created_at
		FROM alert_configs a
		JOIN geofences g ON a.geofence_id = g.id
		LEFT JOIN vehicles v ON a.vehicle_id = v.id
		WHERE 1=1
	`
	var args []interface{}
	argCount := 1

	if geofenceIDFilter != "" {
		query += fmt.Sprintf(" AND a.geofence_id = $%d", argCount)
		args = append(args, geofenceIDFilter)
		argCount++
	}
	if vehicleIDFilter != "" {
		query += fmt.Sprintf(" AND a.vehicle_id = $%d", argCount)
		args = append(args, vehicleIDFilter)
		argCount++
	}

	query += " ORDER BY a.created_at DESC"

	rows, err := h.DB.Pool.Query(ctx, query, args...)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch alert configurations: %w", err))
		return
	}
	defer rows.Close()

	alerts := []models.AlertDetail{}
	for rows.Next() {
		var a models.AlertDetail
		var vehicleID *string
		var vehicleNumber *string

		err := rows.Scan(&a.AlertID, &a.GeofenceID, &a.GeofenceName, &vehicleID, &vehicleNumber, &a.EventType, &a.Status, &a.CreatedAt)
		if err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse alert configuration row: %w", err))
			return
		}

		if vehicleID != nil {
			a.VehicleID = vehicleID
			a.VehicleNumber = vehicleNumber
		}

		alerts = append(alerts, a)
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.GetAlertsResponse{
		Alerts: alerts,
		TimeNS: fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}
