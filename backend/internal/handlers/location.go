package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/mapup/geofencing/internal/database"
	"github.com/mapup/geofencing/internal/models"
	"github.com/mapup/geofencing/internal/websocket"
)

type LocationHandler struct {
	DB  *database.DB
	Hub *websocket.Hub
}

func NewLocationHandler(db *database.DB, hub *websocket.Hub) *LocationHandler {
	return &LocationHandler{DB: db, Hub: hub}
}

func (h *LocationHandler) UpdateLocation(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	var req models.UpdateLocationRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid request body: %w", err))
		return
	}

	// Validation
	if req.VehicleID == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("vehicle_id is required"))
		return
	}
	if req.Latitude < -90 || req.Latitude > 90 {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("latitude must be between -90 and 90"))
		return
	}
	if req.Longitude < -180 || req.Longitude > 180 {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("longitude must be between -180 and 180"))
		return
	}
	if req.Timestamp.IsZero() {
		req.Timestamp = time.Now()
	}

	ctx := r.Context()

	// 1. Verify vehicle exists and fetch info
	var vehicleNumber, driverName string
	err := h.DB.Pool.QueryRow(ctx, "SELECT vehicle_number, driver_name FROM vehicles WHERE id = $1", req.VehicleID).Scan(&vehicleNumber, &driverName)
	if err != nil {
		if err == pgx.ErrNoRows {
			RenderError(w, http.StatusNotFound, startTime, fmt.Errorf("vehicle not found with ID: %s", req.VehicleID))
		} else {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("error verifying vehicle: %w", err))
		}
		return
	}

	// 2. Save location update in database
	// PostGIS point expects Longitude first (X), then Latitude (Y)
	locationQuery := `
		INSERT INTO vehicle_locations (vehicle_id, latitude, longitude, point, timestamp)
		VALUES ($1, $2, $3, ST_SetSRID(ST_Point($4, $5), 4326), $6)
	`
	_, err = h.DB.Pool.Exec(ctx, locationQuery, req.VehicleID, req.Latitude, req.Longitude, req.Longitude, req.Latitude, req.Timestamp)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to save location: %w", err))
		return
	}

	// 3. Find all geofences containing this location
	// Note: ST_Point expects Longitude, Latitude
	containQuery := `
		SELECT id, name, category FROM geofences
		WHERE status = 'active' AND ST_Contains(boundary, ST_SetSRID(ST_Point($1, $2), 4326))
	`
	rows, err := h.DB.Pool.Query(ctx, containQuery, req.Longitude, req.Latitude)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to query geofences: %w", err))
		return
	}
	defer rows.Close()

	currentGeofencesMap := make(map[string]models.CurrentGeofenceCategory)
	currentGeofenceStatuses := []models.CurrentGeofenceStatus{}

	for rows.Next() {
		var gc models.CurrentGeofenceCategory
		if err := rows.Scan(&gc.GeofenceID, &gc.GeofenceName, &gc.Category); err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to scan geofence: %w", err))
			return
		}
		currentGeofencesMap[gc.GeofenceID] = gc
		currentGeofenceStatuses = append(currentGeofenceStatuses, models.CurrentGeofenceStatus{
			GeofenceID:   gc.GeofenceID,
			GeofenceName: gc.GeofenceName,
			Status:       "inside",
		})
	}

	// 4. Retrieve previous geofence states from DB
	previousRows, err := h.DB.Pool.Query(ctx, "SELECT geofence_id FROM vehicle_geofence_state WHERE vehicle_id = $1 AND is_inside = true", req.VehicleID)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to query previous state: %w", err))
		return
	}
	defer previousRows.Close()

	previousGeofencesMap := make(map[string]bool)
	for previousRows.Next() {
		var geoID string
		if err := previousRows.Scan(&geoID); err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to scan previous geofence: %w", err))
			return
		}
		previousGeofencesMap[geoID] = true
	}

	// 5. Detect Entry and Exit events
	entries := []models.CurrentGeofenceCategory{}
	exits := []string{} // Slice of geofence IDs

	for geoID, gc := range currentGeofencesMap {
		if !previousGeofencesMap[geoID] {
			entries = append(entries, gc)
		}
	}

	for geoID := range previousGeofencesMap {
		if _, ok := currentGeofencesMap[geoID]; !ok {
			exits = append(exits, geoID)
		}
	}

	// 6. Process Transitions (write to DB & dispatch async alerts)
	for _, entry := range entries {
		// Update/Insert inside state
		stateQuery := `
			INSERT INTO vehicle_geofence_state (vehicle_id, geofence_id, is_inside, updated_at)
			VALUES ($1, $2, true, NOW())
			ON CONFLICT (vehicle_id, geofence_id)
			DO UPDATE SET is_inside = true, updated_at = NOW()
		`
		_, err = h.DB.Pool.Exec(ctx, stateQuery, req.VehicleID, entry.GeofenceID)
		if err != nil {
			log.Printf("Failed to update entry state for vehicle %s, geofence %s: %v", req.VehicleID, entry.GeofenceID, err)
		}

		// Insert Violation
		violID := "viol_" + uuid.New().String()[:8]
		violationQuery := `
			INSERT INTO violations (id, vehicle_id, geofence_id, event_type, latitude, longitude, timestamp)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
		`
		_, err = h.DB.Pool.Exec(ctx, violationQuery, violID, req.VehicleID, entry.GeofenceID, "entry", req.Latitude, req.Longitude, req.Timestamp)
		if err != nil {
			log.Printf("Failed to log entry violation: %v", err)
		}

		// Check and trigger alerts
		go h.checkAndTriggerAlert(req.VehicleID, vehicleNumber, driverName, entry.GeofenceID, entry.GeofenceName, entry.Category, "entry", violID, req.Latitude, req.Longitude, req.Timestamp)
	}

	for _, exitGeoID := range exits {
		// Fetch geofence name & category to send proper alert info
		var geoName, geoCategory string
		err := h.DB.Pool.QueryRow(ctx, "SELECT name, category FROM geofences WHERE id = $1", exitGeoID).Scan(&geoName, &geoCategory)
		if err != nil {
			log.Printf("Failed to fetch geofence info for exit: %v", err)
			geoName = "Unknown Zone"
			geoCategory = "unknown"
		}

		// Update state to outside
		stateQuery := `
			UPDATE vehicle_geofence_state
			SET is_inside = false, updated_at = NOW()
			WHERE vehicle_id = $1 AND geofence_id = $2
		`
		_, err = h.DB.Pool.Exec(ctx, stateQuery, req.VehicleID, exitGeoID)
		if err != nil {
			log.Printf("Failed to update exit state: %v", err)
		}

		// Insert Violation
		violID := "viol_" + uuid.New().String()[:8]
		violationQuery := `
			INSERT INTO violations (id, vehicle_id, geofence_id, event_type, latitude, longitude, timestamp)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
		`
		_, err = h.DB.Pool.Exec(ctx, violationQuery, violID, req.VehicleID, exitGeoID, "exit", req.Latitude, req.Longitude, req.Timestamp)
		if err != nil {
			log.Printf("Failed to log exit violation: %v", err)
		}

		// Check and trigger alerts
		go h.checkAndTriggerAlert(req.VehicleID, vehicleNumber, driverName, exitGeoID, geoName, geoCategory, "exit", violID, req.Latitude, req.Longitude, req.Timestamp)
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.UpdateLocationResponse{
		VehicleID:        req.VehicleID,
		LocationUpdated:  true,
		CurrentGeofences: currentGeofenceStatuses,
		TimeNS:           fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}

func (h *LocationHandler) GetVehicleLocation(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	vehicleID := chi.URLParam(r, "vehicle_id")

	if vehicleID == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("vehicle_id is required"))
		return
	}

	ctx := r.Context()

	// 1. Fetch vehicle
	var vehicleNumber string
	err := h.DB.Pool.QueryRow(ctx, "SELECT vehicle_number FROM vehicles WHERE id = $1", vehicleID).Scan(&vehicleNumber)
	if err != nil {
		if err == pgx.ErrNoRows {
			RenderError(w, http.StatusNotFound, startTime, fmt.Errorf("vehicle not found with ID: %s", vehicleID))
		} else {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch vehicle: %w", err))
		}
		return
	}

	// 2. Fetch current location
	var loc models.VehicleLocationInfo
	var hasLocation bool
	err = h.DB.Pool.QueryRow(ctx, `
		SELECT latitude, longitude, timestamp
		FROM vehicle_locations
		WHERE vehicle_id = $1
		ORDER BY timestamp DESC
		LIMIT 1
	`, vehicleID).Scan(&loc.Latitude, &loc.Longitude, &loc.Timestamp)
	if err == nil {
		hasLocation = true
	} else if err != pgx.ErrNoRows {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch location: %w", err))
		return
	}

	// 3. Fetch current active geofences
	geofenceRows, err := h.DB.Pool.Query(ctx, `
		SELECT s.geofence_id, g.name, g.category
		FROM vehicle_geofence_state s
		JOIN geofences g ON s.geofence_id = g.id
		WHERE s.vehicle_id = $1 AND s.is_inside = true AND g.status = 'active'
	`, vehicleID)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch geofences state: %w", err))
		return
	}
	defer geofenceRows.Close()

	currentGeofences := []models.CurrentGeofenceCategory{}
	for geofenceRows.Next() {
		var cg models.CurrentGeofenceCategory
		if err := geofenceRows.Scan(&cg.GeofenceID, &cg.GeofenceName, &cg.Category); err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse geofence category: %w", err))
			return
		}
		currentGeofences = append(currentGeofences, cg)
	}

	var locationPtr *models.VehicleLocationInfo
	if hasLocation {
		locationPtr = &loc
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.GetVehicleLocationResponse{
		VehicleID:        vehicleID,
		VehicleNumber:    vehicleNumber,
		CurrentLocation:  locationPtr,
		CurrentGeofences: currentGeofences,
		TimeNS:           fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}

// checkAndTriggerAlert checks if the transition event matches any alert rule.
// If it matches, it triggers a WebSocket broadcast.
func (h *LocationHandler) checkAndTriggerAlert(vehicleID, vehicleNum, driverName, geoID, geoName, category, eventType, eventID string, lat, lng float64, timestamp time.Time) {
	ctx := context.Background()

	// Query alert configs
	// Alert rules match if geofence matches AND (vehicle_id matches OR vehicle_id is NULL) AND (event_type matches OR event_type is 'both')
	query := `
		SELECT id FROM alert_configs
		WHERE geofence_id = $1
		  AND (vehicle_id IS NULL OR vehicle_id = $2)
		  AND (event_type = $3 OR event_type = 'both')
		  AND status = 'active'
	`

	rows, err := h.DB.Pool.Query(ctx, query, geoID, vehicleID, eventType)
	if err != nil {
		log.Printf("Error checking alert configs: %v", err)
		return
	}
	defer rows.Close()

	if rows.Next() {
		// A matching rule exists! Trigger alert.
		wsMessage := models.WSEventMessage{
			EventID:   eventID,
			EventType: eventType,
			Timestamp: timestamp,
			Vehicle: models.WSVehicleInfo{
				VehicleID:     vehicleID,
				VehicleNumber: vehicleNum,
				DriverName:    driverName,
			},
			Geofence: models.WSGeofenceInfo{
				GeofenceID:   geoID,
				GeofenceName: geoName,
				Category:     category,
			},
			Location: models.WSLocationInfo{
				Latitude:  lat,
				Longitude: lng,
			},
		}

		msgBytes, err := json.Marshal(wsMessage)
		if err != nil {
			log.Printf("Failed to marshal WS alert message: %v", err)
			return
		}

		log.Printf("Broadcasting alert event %s (%s) for vehicle %s", eventID, eventType, vehicleNum)
		// Broadcast to all WebSocket clients
		h.Hub.Broadcast <- msgBytes
	}
}
