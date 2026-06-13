# Geofencing & Real-Time Alert System — Setup & Guide

A containerized full-stack application built with **Go** (REST APIs + WebSocket) and **React** (Leaflet Map tracking dashboard), backed by **PostgreSQL/PostGIS** for geospatial operations.

---

## 🛠️ Prerequisites

To run this application, ensure you have the following installed:
1. **Docker & Docker Compose** (Docker Desktop must be running)
2. **Node.js (v18+) & npm** (optional, only for running frontend locally without Docker)
3. **Go (v1.21+)** (optional, only for running backend locally without Docker)

---

## 🚀 Getting Started (Docker Compose)

The easiest way to spin up the entire stack is using Docker Compose. This automatically spins up PostgreSQL/PostGIS, builds the Go backend, and runs the React frontend.

1. **Start Docker Desktop** on your machine.
2. In the project root directory, run:
   ```bash
   docker compose up --build
   ```
3. Once the logs show both backend and frontend are listening:
   * **React Dashboard UI:** [http://localhost:3000](http://localhost:3000)
   * **Go API Server:** [http://localhost:8080](http://localhost:8080)
   * **PostgreSQL Database:** `localhost:5432`

---

## 💻 Running Locally (Without Docker)

If you prefer to run services individually:

### 1. Database Setup
Start a PostgreSQL instance with the PostGIS extension enabled. 
Make sure your connection string is set in `DATABASE_URL` environment variable. E.g.:
```bash
export DATABASE_URL="postgres://postgres:postgres@localhost:5432/geofencing?sslmode=disable"
```

### 2. Backend Server
Navigate to the `backend` folder and start the server:
```bash
cd backend
go run cmd/server/main.go
```
This starts the backend at `http://localhost:8080` and upgrades WebSockets at `/ws/alerts`.

### 3. Frontend Server
Navigate to the `frontend` folder, install dependencies, and start the development server:
```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📡 API Testing Guide (cURL Examples)

Here is a list of testing endpoints for each of the 9 API routes. Run these commands while the backend is running at `localhost:8080`.

### 1. Create a Geofence (`POST /geofences`)
Defines a polygonal boundary around downtown San Francisco.
```bash
curl -X POST http://localhost:8080/geofences \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Downtown Delivery Zone",
    "description": "Main delivery area for downtown customers",
    "coordinates": [
      [37.7749, -122.4194],
      [37.7849, -122.4194],
      [37.7849, -122.4094],
      [37.7749, -122.4094],
      [37.7749, -122.4194]
    ],
    "category": "delivery_zone"
  }'
```

### 2. Get All Geofences (`GET /geofences`)
```bash
curl "http://localhost:8080/geofences?category=delivery_zone"
```

### 3. Register a Vehicle (`POST /vehicles`)
```bash
curl -X POST http://localhost:8080/vehicles \
  -H "Content-Type: application/json" \
  -d '{
    "vehicle_number": "KA-01-AB-1234",
    "driver_name": "John Doe",
    "vehicle_type": "truck",
    "phone": "+1234567890"
  }'
```

### 4. Get Registered Vehicles (`GET /vehicles`)
```bash
curl http://localhost:8080/vehicles
```

### 5. Update Location & Check Geofences (`POST /vehicles/location`)
This endpoint updates the coordinate position and triggers alerts dynamically based on inside/outside states.
```bash
curl -X POST http://localhost:8080/vehicles/location \
  -H "Content-Type: application/json" \
  -d '{
    "vehicle_id": "veh_YOUR_VEHICLE_ID",
    "latitude": 37.7800,
    "longitude": -122.4150,
    "timestamp": "2026-06-11T22:45:00Z"
  }'
```
*(Replace `veh_YOUR_VEHICLE_ID` with the actual ID returned when creating the vehicle.)*

### 6. Get Vehicle Location Status (`GET /vehicles/location/{vehicle_id}`)
```bash
curl http://localhost:8080/vehicles/location/veh_YOUR_VEHICLE_ID
```

### 7. Configure Alert Rules (`POST /alerts/configure`)
Configure notifications for "entry", "exit", or "both" events.
```bash
curl -X POST http://localhost:8080/alerts/configure \
  -H "Content-Type: application/json" \
  -d '{
    "geofence_id": "geo_YOUR_GEOFENCE_ID",
    "vehicle_id": "veh_YOUR_VEHICLE_ID",
    "event_type": "entry"
  }'
```

### 8. Get Alert Rules (`GET /alerts`)
```bash
curl http://localhost:8080/alerts
```

### 9. Get Violation History (`GET /violations/history`)
```bash
curl "http://localhost:8080/violations/history?limit=10"
```

---

## 🎨 Dashboard Usage Guide
1. **Interactive Tracking Map:** See geofences rendered as custom-colored polygons matching their categories (Restricted = Red, Toll = Yellow, Delivery = Blue, Customer = Green).
2. **Create Geofences:**
   * Go to **Geofences** in the sidebar.
   * Click **Draw on Map**.
   * Click vertices on the map to define the polygon bounds.
   * Click **Finish** to close the polygon and capture the coordinates.
   * Enter a Name/Description/Category and save!
3. **Location updates:**
   * Go to **Vehicles** in the sidebar.
   * Select a vehicle, then click **Click Map**.
   * Click anywhere on the map to set the coordinates.
   * Click **Post Location** to send the GPS coordinates to the server. If that point triggers a configured zone transition, a **live Alert Toast** pops up instantly and populates the feed!
