package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/mapup/geofencing/internal/config"
	"github.com/mapup/geofencing/internal/database"
	"github.com/mapup/geofencing/internal/handlers"
	"github.com/mapup/geofencing/internal/websocket"
)

func main() {
	log.Println("Starting Geofencing & Real-time Alert Backend...")

	// 1. Load configuration
	cfg := config.Load()

	// 2. Connect to Database
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	db, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Fatal error connecting to database: %v", err)
	}
	defer db.Close()

	// 3. Run migrations
	err = db.Migrate(ctx)
	if err != nil {
		log.Fatalf("Fatal error running database migrations: %v", err)
	}

	// 4. Start WebSocket Hub
	hub := websocket.NewHub()
	go hub.Run()

	// 5. Initialize Handlers
	geofenceHandler := handlers.NewGeofenceHandler(db)
	vehicleHandler := handlers.NewVehicleHandler(db)
	locationHandler := handlers.NewLocationHandler(db, hub)
	alertHandler := handlers.NewAlertHandler(db)
	violationHandler := handlers.NewViolationHandler(db)

	// 6. Set up Router
	r := chi.NewRouter()

	// Standard Middlewares
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	// CORS Setup
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: false,
		MaxAge:           300,
	}))

	// 7. Route Mappings
	r.Post("/geofences", geofenceHandler.Create)
	r.Get("/geofences", geofenceHandler.List)

	r.Post("/vehicles", vehicleHandler.Create)
	r.Get("/vehicles", vehicleHandler.List)

	r.Post("/vehicles/location", locationHandler.UpdateLocation)
	r.Get("/vehicles/location/{vehicle_id}", locationHandler.GetVehicleLocation)

	r.Post("/alerts/configure", alertHandler.Configure)
	r.Get("/alerts", alertHandler.List)

	r.Get("/violations/history", violationHandler.History)

	// WebSocket Endpoint
	r.Get("/ws/alerts", func(w http.ResponseWriter, r *http.Request) {
		websocket.ServeWs(hub, w, r)
	})

	// Basic health check
	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"healthy"}`))
	})

	// 8. Start HTTP Server
	serverAddr := fmt.Sprintf(":%s", cfg.Port)
	srv := &http.Server{
		Addr:    serverAddr,
		Handler: r,
	}

	go func() {
		log.Printf("Server listening on http://localhost%s", serverAddr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("ListenAndServe error: %v", err)
		}
	}()

	// Graceful shutdown
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	log.Println("Shutting down server...")
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("Server shutdown error: %v", err)
	}

	log.Println("Server stopped. Goodbye!")
}
