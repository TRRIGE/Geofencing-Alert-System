package models

import "time"

// Database/Domain Entities

type Geofence struct {
	ID          string      `json:"id"`
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Coordinates [][]float64 `json:"coordinates"` // [[lat, lng], ...]
	Category    string      `json:"category"`
	Status      string      `json:"status"`
	CreatedAt   time.Time   `json:"created_at"`
}

type Vehicle struct {
	ID            string    `json:"id"`
	VehicleNumber string    `json:"vehicle_number"`
	DriverName    string    `json:"driver_name"`
	VehicleType   string    `json:"vehicle_type"`
	Phone         string    `json:"phone"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

type VehicleLocation struct {
	ID        int64     `json:"id"`
	VehicleID string    `json:"vehicle_id"`
	Latitude  float64   `json:"latitude"`
	Longitude float64   `json:"longitude"`
	Timestamp time.Time `json:"timestamp"`
	CreatedAt time.Time `json:"created_at"`
}

type AlertConfig struct {
	ID         string    `json:"alert_id"`
	GeofenceID string    `json:"geofence_id"`
	VehicleID  *string   `json:"vehicle_id,omitempty"` // nullable (null means all vehicles)
	EventType  string    `json:"event_type"`           // "entry", "exit", "both"
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"created_at"`
}

type Violation struct {
	ID            string    `json:"id"`
	VehicleID     string    `json:"vehicle_id"`
	VehicleNumber string    `json:"vehicle_number"`
	GeofenceID    string    `json:"geofence_id"`
	GeofenceName  string    `json:"geofence_name"`
	EventType     string    `json:"event_type"` // "entry", "exit"
	Latitude      float64   `json:"latitude"`
	Longitude     float64   `json:"longitude"`
	Timestamp     time.Time `json:"timestamp"`
}

// Request / Response DTOs

type CreateGeofenceRequest struct {
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Coordinates [][]float64 `json:"coordinates"`
	Category    string      `json:"category"`
}

type CreateGeofenceResponse struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Status string `json:"status"`
	TimeNS string `json:"time_ns"`
}

type GetGeofencesResponse struct {
	Geofences []Geofence `json:"geofences"`
	TimeNS    string     `json:"time_ns"`
}

type CreateVehicleRequest struct {
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
	VehicleType   string `json:"vehicle_type"`
	Phone         string `json:"phone"`
}

type CreateVehicleResponse struct {
	ID            string `json:"id"`
	VehicleNumber string `json:"vehicle_number"`
	Status        string `json:"status"`
	TimeNS        string `json:"time_ns"`
}

type GetVehiclesResponse struct {
	Vehicles []Vehicle `json:"vehicles"`
	TimeNS   string    `json:"time_ns"`
}

type UpdateLocationRequest struct {
	VehicleID string    `json:"vehicle_id"`
	Latitude  float64   `json:"latitude"`
	Longitude float64   `json:"longitude"`
	Timestamp time.Time `json:"timestamp"`
}

type CurrentGeofenceStatus struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Status       string `json:"status"` // e.g. "inside"
}

type UpdateLocationResponse struct {
	VehicleID        string                  `json:"vehicle_id"`
	LocationUpdated  bool                    `json:"location_updated"`
	CurrentGeofences []CurrentGeofenceStatus `json:"current_geofences"`
	TimeNS           string                  `json:"time_ns"`
}

type CurrentGeofenceCategory struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
}

type VehicleLocationInfo struct {
	Latitude  float64   `json:"latitude"`
	Longitude float64   `json:"longitude"`
	Timestamp time.Time `json:"timestamp"`
}

type GetVehicleLocationResponse struct {
	VehicleID        string                    `json:"vehicle_id"`
	VehicleNumber    string                    `json:"vehicle_number"`
	CurrentLocation  *VehicleLocationInfo      `json:"current_location"`
	CurrentGeofences []CurrentGeofenceCategory `json:"current_geofences"`
	TimeNS           string                    `json:"time_ns"`
}

type ConfigureAlertRequest struct {
	GeofenceID string  `json:"geofence_id"`
	VehicleID  *string `json:"vehicle_id"` // optional
	EventType  string  `json:"event_type"` // "entry", "exit", "both"
}

type ConfigureAlertResponse struct {
	AlertID    string  `json:"alert_id"`
	GeofenceID string  `json:"geofence_id"`
	VehicleID  *string `json:"vehicle_id"`
	EventType  string  `json:"event_type"`
	Status     string  `json:"status"`
	TimeNS     string  `json:"time_ns"`
}

type AlertDetail struct {
	AlertID       string    `json:"alert_id"`
	GeofenceID    string    `json:"geofence_id"`
	GeofenceName  string    `json:"geofence_name"`
	VehicleID     *string   `json:"vehicle_id"`
	VehicleNumber *string   `json:"vehicle_number"`
	EventType     string    `json:"event_type"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

type GetAlertsResponse struct {
	Alerts []AlertDetail `json:"alerts"`
	TimeNS string        `json:"time_ns"`
}

type GetViolationsResponse struct {
	Violations []Violation `json:"violations"`
	TotalCount int         `json:"total_count"`
	TimeNS     string      `json:"time_ns"`
}

// WebSocket Event Structure

type WSVehicleInfo struct {
	VehicleID     string `json:"vehicle_id"`
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
}

type WSGeofenceInfo struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
}

type WSLocationInfo struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type WSEventMessage struct {
	EventID   string         `json:"event_id"`
	EventType string         `json:"event_type"` // "entry", "exit"
	Timestamp time.Time      `json:"timestamp"`
	Vehicle   WSVehicleInfo  `json:"vehicle"`
	Geofence  WSGeofenceInfo `json:"geofence"`
	Location  WSLocationInfo `json:"location"`
}
