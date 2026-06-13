import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Shield, Navigation, Plus, Check, Trash2, Crosshair } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import './MapView.css';

// Fix default leaflet marker icon issue
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Constants for categories
const CATEGORY_STYLES = {
  delivery_zone: { color: '#06b6d4', fillColor: 'rgba(6, 182, 212, 0.2)' },
  restricted_zone: { color: '#f43f5e', fillColor: 'rgba(244, 63, 94, 0.2)' },
  toll_zone: { color: '#f59e0b', fillColor: 'rgba(245, 158, 11, 0.2)' },
  customer_area: { color: '#10b981', fillColor: 'rgba(16, 185, 129, 0.2)' }
};

// Create custom icons for vehicles based on type
const getVehicleIcon = (type) => {
  const color = type === 'truck' ? '#ef4444' : type === 'car' ? '#3b82f6' : type === 'van' ? '#10b981' : '#f59e0b';
  
  return L.divIcon({
    className: 'custom-vehicle-icon',
    html: `
      <div class="vehicle-marker" style="background-color: ${color}; border: 2px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.5);">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="vehicle-svg">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
          <path d="M19 18h2a1 1 0 0 0 1-1v-5.652a1 1 0 0 0-.293-.707l-2.822-2.828A1 1 0 0 0 18.18 7.5H14"/>
          <circle cx="7" cy="18" r="2"/>
          <circle cx="17" cy="18" r="2"/>
        </svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18]
  });
};

export const MapView = ({ 
  geofences = [], 
  vehicles = [], 
  vehicleLocations = {}, // Map of vehicleId -> { latitude, longitude, timestamp }
  drawMode = false, 
  onDrawingComplete = null, 
  selectLocationMode = false, 
  onLocationSelected = null 
}) => {
  const [drawingPoints, setDrawingPoints] = useState([]);
  const defaultCenter = [37.7749, -122.4194]; // San Francisco center

  // Map click handler helper component
  const MapEvents = () => {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng;
        
        if (drawMode) {
          // Add point to drawing list
          setDrawingPoints((prev) => [...prev, [lat, lng]]);
        } else if (selectLocationMode && onLocationSelected) {
          onLocationSelected(lat, lng);
        }
      }
    });
    return null;
  };

  const handleFinishDrawing = () => {
    if (drawingPoints.length < 3) {
      alert("Please draw at least 3 points before finishing!");
      return;
    }
    // Geofencing coordinates validation rules say first and last coordinate must be identical (closed polygon)
    const closedPoints = [...drawingPoints, drawingPoints[0]];
    if (onDrawingComplete) {
      onDrawingComplete(closedPoints);
    }
    setDrawingPoints([]);
  };

  const handleClearDrawing = () => {
    setDrawingPoints([]);
  };

  return (
    <div className="map-view-wrapper">
      <MapContainer 
        center={defaultCenter} 
        zoom={13} 
        style={{ height: '100%', width: '100%' }}
        className="map-container"
      >
        {/* Dark theme tile layers using CartoDB */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        
        <MapEvents />

        {/* Render Saved Geofences */}
        {geofences.map((g) => {
          const style = CATEGORY_STYLES[g.category] || { color: '#94a3b8', fillColor: 'rgba(148, 163, 184, 0.2)' };
          return (
            <Polygon
              key={g.id}
              positions={g.coordinates}
              pathOptions={{
                color: style.color,
                fillColor: style.fillColor,
                fillOpacity: 0.35,
                weight: 2
              }}
            >
              <Popup>
                <div className="popup-geofence">
                  <h3>{g.name}</h3>
                  <p className="description">{g.description || 'No description'}</p>
                  <div className="badge" style={{ backgroundColor: style.fillColor, color: style.color, border: `1px solid ${style.color}` }}>
                    {g.category.replace('_', ' ').toUpperCase()}
                  </div>
                  <span className="id">ID: {g.id}</span>
                </div>
              </Popup>
            </Polygon>
          );
        })}

        {/* Render Active Drawing Line/Polygon */}
        {drawMode && drawingPoints.length > 0 && (
          <>
            {drawingPoints.map((pt, index) => (
              <Marker 
                key={index} 
                position={pt} 
                icon={L.divIcon({
                  className: 'draw-node',
                  html: `<div style="background-color: var(--accent-cyan); width: 8px; height: 8px; border-radius: 50%; border: 1.5px solid white;"></div>`,
                  iconSize: [8, 8]
                })}
              />
            ))}
            {drawingPoints.length > 1 && (
              <Polyline 
                positions={drawingPoints} 
                pathOptions={{ color: 'var(--accent-cyan)', dashArray: '5, 5', weight: 2 }} 
              />
            )}
            {drawingPoints.length > 2 && (
              <Polygon 
                positions={[...drawingPoints, drawingPoints[0]]} 
                pathOptions={{ color: 'var(--accent-cyan)', fillColor: 'rgba(6, 182, 212, 0.1)', fillOpacity: 0.2, weight: 1 }} 
              />
            )}
          </>
        )}

        {/* Render Vehicles with locations */}
        {vehicles.map((v) => {
          const loc = vehicleLocations[v.id];
          if (!loc) return null;

          return (
            <Marker 
              key={v.id} 
              position={[loc.latitude, loc.longitude]} 
              icon={getVehicleIcon(v.vehicle_type)}
            >
              <Popup>
                <div className="popup-vehicle">
                  <h3>{v.vehicle_number}</h3>
                  <p><strong>Driver:</strong> {v.driver_name}</p>
                  <p><strong>Phone:</strong> {v.phone}</p>
                  <p><strong>Type:</strong> {v.vehicle_type.toUpperCase()}</p>
                  <div className="last-updated">
                    Updated: {new Date(loc.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Control Overlays for Draw Mode & Click to Place */}
      {drawMode && (
        <div className="map-toolbar glass">
          <div className="toolbar-info">
            <Shield size={16} className="text-cyan-500" />
            <span>Click on map to draw vertices ({drawingPoints.length} added)</span>
          </div>
          <div className="toolbar-actions">
            <button 
              className="primary" 
              onClick={handleFinishDrawing}
              disabled={drawingPoints.length < 3}
            >
              <Check size={16} /> Finish
            </button>
            <button className="secondary" onClick={handleClearDrawing}>
              <Trash2 size={16} /> Reset
            </button>
          </div>
        </div>
      )}

      {selectLocationMode && (
        <div className="map-toolbar glass alert-toolbar">
          <div className="toolbar-info">
            <Crosshair size={16} className="text-amber-500 animate-pulse" />
            <span>Select Location Mode: Click on the map to set vehicle position</span>
          </div>
        </div>
      )}
    </div>
  );
};
export default MapView;
