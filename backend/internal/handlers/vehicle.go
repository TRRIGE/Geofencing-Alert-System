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

type VehicleHandler struct {
	DB *database.DB
}

func NewVehicleHandler(db *database.DB) *VehicleHandler {
	return &VehicleHandler{DB: db}
}

func (h *VehicleHandler) Create(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()
	var req models.CreateVehicleRequest

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("invalid request body: %w", err))
		return
	}

	// Validation
	if req.VehicleNumber == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("vehicle_number is required"))
		return
	}
	if req.DriverName == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("driver_name is required"))
		return
	}
	if req.VehicleType == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("vehicle_type is required"))
		return
	}
	if req.Phone == "" {
		RenderError(w, http.StatusBadRequest, startTime, fmt.Errorf("phone is required"))
		return
	}

	// Generate ID
	id := "veh_" + uuid.New().String()[:8] // E.g. veh_456
	status := "active"

	// Save to DB
	query := `
		INSERT INTO vehicles (id, vehicle_number, driver_name, vehicle_type, phone, status)
		VALUES ($1, $2, $3, $4, $5, $6)
	`

	_, err := h.DB.Pool.Exec(r.Context(), query, id, req.VehicleNumber, req.DriverName, req.VehicleType, req.Phone, status)
	if err != nil {
		// Handle unique constraint violation or other db errors
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to register vehicle: %w", err))
		return
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.CreateVehicleResponse{
		ID:            id,
		VehicleNumber: req.VehicleNumber,
		Status:        status,
		TimeNS:        fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusCreated, startTime, response)
}

func (h *VehicleHandler) List(w http.ResponseWriter, r *http.Request) {
	startTime := time.Now()

	query := `SELECT id, vehicle_number, driver_name, vehicle_type, phone, status, created_at FROM vehicles ORDER BY created_at DESC`

	rows, err := h.DB.Pool.Query(r.Context(), query)
	if err != nil {
		RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to fetch vehicles: %w", err))
		return
	}
	defer rows.Close()

	vehicles := []models.Vehicle{}
	for rows.Next() {
		var v models.Vehicle
		err := rows.Scan(&v.ID, &v.VehicleNumber, &v.DriverName, &v.VehicleType, &v.Phone, &v.Status, &v.CreatedAt)
		if err != nil {
			RenderError(w, http.StatusInternalServerError, startTime, fmt.Errorf("failed to parse vehicle row: %w", err))
			return
		}
		vehicles = append(vehicles, v)
	}

	elapsed := time.Since(startTime).Nanoseconds()
	response := models.GetVehiclesResponse{
		Vehicles: vehicles,
		TimeNS:   fmt.Sprintf("%d", elapsed),
	}

	RenderJSON(w, http.StatusOK, startTime, response)
}
