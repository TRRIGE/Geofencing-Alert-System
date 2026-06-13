package database

import (
	"context"
	"log"
)

func (db *DB) Migrate(ctx context.Context) error {
	queries := []string{
		// Enable PostGIS extension
		`CREATE EXTENSION IF NOT EXISTS postgis;`,

		// Create Geofences table
		`CREATE TABLE IF NOT EXISTS geofences (
			id VARCHAR(255) PRIMARY KEY,
			name VARCHAR(255) NOT NULL,
			description TEXT,
			coordinates JSONB NOT NULL,
			category VARCHAR(100) NOT NULL,
			status VARCHAR(50) DEFAULT 'active',
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
			boundary GEOMETRY(Polygon, 4326)
		);`,

		// Create GiST index on geofence boundary
		`CREATE INDEX IF NOT EXISTS idx_geofences_boundary ON geofences USING gist(boundary);`,

		// Create Vehicles table
		`CREATE TABLE IF NOT EXISTS vehicles (
			id VARCHAR(255) PRIMARY KEY,
			vehicle_number VARCHAR(100) UNIQUE NOT NULL,
			driver_name VARCHAR(255) NOT NULL,
			vehicle_type VARCHAR(100) NOT NULL,
			phone VARCHAR(100) NOT NULL,
			status VARCHAR(50) DEFAULT 'active',
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		);`,

		// Create Vehicle Locations table
		`CREATE TABLE IF NOT EXISTS vehicle_locations (
			id BIGSERIAL PRIMARY KEY,
			vehicle_id VARCHAR(255) REFERENCES vehicles(id) ON DELETE CASCADE,
			latitude DOUBLE PRECISION NOT NULL,
			longitude DOUBLE PRECISION NOT NULL,
			point GEOMETRY(Point, 4326),
			timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		);`,

		// Indexes for location tracking
		`CREATE INDEX IF NOT EXISTS idx_vehicle_locations_point ON vehicle_locations USING gist(point);`,
		`CREATE INDEX IF NOT EXISTS idx_vehicle_locations_vehicle_timestamp ON vehicle_locations(vehicle_id, timestamp DESC);`,

		// Create Vehicle Geofence State table (tracks current inside/outside state)
		`CREATE TABLE IF NOT EXISTS vehicle_geofence_state (
			vehicle_id VARCHAR(255) REFERENCES vehicles(id) ON DELETE CASCADE,
			geofence_id VARCHAR(255) REFERENCES geofences(id) ON DELETE CASCADE,
			is_inside BOOLEAN DEFAULT FALSE,
			updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
			PRIMARY KEY (vehicle_id, geofence_id)
		);`,

		// Create Alert Configs table
		`CREATE TABLE IF NOT EXISTS alert_configs (
			id VARCHAR(255) PRIMARY KEY,
			geofence_id VARCHAR(255) REFERENCES geofences(id) ON DELETE CASCADE,
			vehicle_id VARCHAR(255) REFERENCES vehicles(id) ON DELETE CASCADE,
			event_type VARCHAR(50) NOT NULL,
			status VARCHAR(50) DEFAULT 'active',
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		);`,

		// Create Violations table
		`CREATE TABLE IF NOT EXISTS violations (
			id VARCHAR(255) PRIMARY KEY,
			vehicle_id VARCHAR(255) REFERENCES vehicles(id) ON DELETE CASCADE,
			geofence_id VARCHAR(255) REFERENCES geofences(id) ON DELETE CASCADE,
			event_type VARCHAR(50) NOT NULL,
			latitude DOUBLE PRECISION NOT NULL,
			longitude DOUBLE PRECISION NOT NULL,
			timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		);`,

		// Indexes for violations
		`CREATE INDEX IF NOT EXISTS idx_violations_timestamp ON violations(timestamp DESC);`,
		`CREATE INDEX IF NOT EXISTS idx_violations_vehicle ON violations(vehicle_id);`,
		`CREATE INDEX IF NOT EXISTS idx_violations_geofence ON violations(geofence_id);`,
	}

	for _, query := range queries {
		if _, err := db.Pool.Exec(ctx, query); err != nil {
			log.Printf("Migration query failed: %q", query)
			return err
		}
	}

	log.Println("Database migrations applied successfully!")
	return nil
}
