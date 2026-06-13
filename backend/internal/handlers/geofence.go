package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/mapup/geofencing/internal/database"
	"github.com/mapup/geofencing/internal/geofence"
	"github.com/mapup/geofencing/internal/models"
)

type GeofenceHandler struct {
	DB *database.DB
}

func NewGeofenceHandler(db *database.DB) *GeofenceHandler {
	return &GeofenceHandler{DB: db}
}

func (h *GeofenceHandler) Create(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	var req models.CreateGeofenceRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid request body: %w", err))
		return
	}

	// Validation
	if req.Name == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("name is required"))
		return
	}
	if req.Category != "delivery_zone" && req.Category != "restricted_zone" && req.Category != "toll_zone" && req.Category != "customer_area" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid category: must be one of: delivery_zone, restricted_zone, toll_zone, customer_area"))
		return
	}
	if err := geofence.ValidateCoordinates(req.Coordinates); err != nil {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid coordinates: %w", err))
		return
	}

	// Generate ID
	id := "geo_" + uuid.New().String()[:8] // Short uuid for readability in tests/UI, e.g., geo_12345678
	status := "active"

	// Convert coordinates to PostGIS WKT polygon
	wkt := geofence.CoordinatesToWKT(req.Coordinates)

	// Save to DB
	query := `
		INSERT INTO geofences (id, name, description, coordinates, category, status, boundary)
		VALUES ($1, $2, $3, $4, $5, $6, ST_GeomFromText($7, 4326))
	`

	coordsJSON, err := json.Marshal(req.Coordinates)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to serialize coordinates: %w", err))
		return
	}

	_, err = h.DB.Pool.Exec(r.Context(), query, id, req.Name, req.Description, coordsJSON, req.Category, status, wkt)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to save geofence to database: %w", err))
		return
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.CreateGeofenceResponse{
		ID:     id,
		Name:   req.Name,
		Status: status,
		TimeNS: fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusCreated, startTime, response)
}

func (h *GeofenceHandler) List(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	categoryFilter := r.URL.Query().Get("category")

	var query string
	var args []interface{}

	if categoryFilter != "" {
		query = `SELECT id, name, description, coordinates, category, created_at FROM geofences WHERE category = $1 ORDER BY created_at DESC`
		args = append(args, categoryFilter)
	} else {
		query = `SELECT id, name, description, coordinates, category, created_at FROM geofences ORDER BY created_at DESC`
	}

	rows, err := h.DB.Pool.Query(r.Context(), query, args...)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch geofences: %w", err))
		return
	}
	defer rows.Close()

	geofences := []models.Geofence{}
	for rows.Next() {
		var g models.Geofence
		var coordsJSON []byte

		err := rows.Scan(&g.ID, &g.Name, &g.Description, &coordsJSON, &g.Category, &g.CreatedAt)
		if err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse geofence row: %w", err))
			return
		}

		if err := json.Unmarshal(coordsJSON, &g.Coordinates); err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse geofence coordinates: %w", err))
			return
		}

		g.Status = "active"
		geofences = append(geofences, g)
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.GetGeofencesResponse{
		Geofences: geofences,
		TimeNS:    fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}
