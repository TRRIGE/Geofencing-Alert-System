package config

import (
	"os"
)

type Config struct {
	DatabaseURL string
	Port        string
	CORSOrigin  string
}

func Load() *Config {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		// Default local development DB string if not set, but Docker compose will set it
		dbURL = "postgres://postgres:postgres@localhost:5432/geofencing?sslmode=disable"
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	corsOrigin := os.Getenv("CORS_ORIGIN")
	if corsOrigin == "" {
		corsOrigin = "*"
	}

	return &Config{
		DatabaseURL: dbURL,
		Port:        port,
		CORSOrigin:  corsOrigin,
	}
}
