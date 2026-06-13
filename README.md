# Geofencing & Real-Time Alert System

This is a comprehensive full-stack geofencing and real-time alert system built for the MapUp Developer Assessment. It enables users to draw virtual boundaries (geofences) on an interactive map, register and track vehicles, simulate location updates, configure custom alert rules, and receive instant alerts via WebSockets when vehicles cross boundaries.

---

## 🏗️ Architecture & Core Components

1. **Backend (GoLang)**
   * **API Router:** Built with `go-chi` mapping REST endpoints.
   * **Database Layer:** Uses `pgx` to connect to **PostgreSQL with PostGIS** for high-performance geospatial queries.
   * **Real-time Engine:** Implements a Gorilla-based WebSocket Hub that manages connection lifecycles (connect, disconnect, heartbeat) and broadcasts alerts asynchronously.
   * **Geofence Engine:** Performs inside/outside determinations using PostGIS spatial indexes (`ST_Contains`). Transition states (entry/exit) are calculated by comparing current containment against the `vehicle_geofence_state` records.
   * **Response Timing:** Every handler tracks execution time and appends a `time_ns` field to the response payload.

2. **Frontend (React + Vite)**
   * **Map Integration:** Built with `react-leaflet` to display geofences as polygons (color-coded by category) and vehicles as marker pins.
   * **Interactive Drawing:** Allows drawing polygons directly on the map to define geofence boundaries.
   * **Click-to-Update:** Allows placing coordinates by clicking on the map to update vehicle coordinates.
   * **Real-time Alerting:** Establishes a persistent WebSocket connection to the backend and pops up toast notifications using `react-hot-toast` on new alert events.
   * **Dashboard Feed:** Shows real-time scrolling stream of events alongside system status widgets.

3. **Infrastructure (Docker Compose)**
   * Multi-stage build for the Go backend.
   * Alpine Node container for the React frontend.
   * PostgreSQL database service with `postgis/postgis` image.

---

## 🛠️ Setup Instructions

For instructions on prerequisites, local setup, Docker Compose, and testing the endpoints using cURL, please refer to:
👉 **[SETUP.md](file:///c:/Users/DELL/Downloads/MapUp/SETUP.md)**

---

## 📹 Video Walkthrough & Demo

* **Link:** *[https://www.loom.com/share/655fc5fb864947b2913b7da3d838c4b9]*
* **Duration:** 5 minutes
* **Topics Covered:**
  * **App Demo:** Creating geofences, registering vehicles, updating positions on the map, receiving real-time WebSocket alerts, and checking historical violations log.
  * **Implementation Deep Dive:** Exploring the project structure, Go database connection/migrations, geospatial point-in-polygon transition checks, WebSocket hub broadcast system, and React state integration.
  * **Roadmap & Scale:** Discussion of scaling strategies (such as Tile38, Kafka pipelines, spatial indexing partitions, R-Trees) to support thousands of vehicles and geofences.
