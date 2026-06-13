import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { MapView } from '../Map/MapView';
import { useAlerts } from '../../context/AlertContext';
import { Shield, Truck, AlertTriangle, RefreshCw, Clock } from 'lucide-react';
import './Dashboard.css';

export const Dashboard = () => {
  const { alerts } = useAlerts();
  const [geofences, setGeofences] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleLocations, setVehicleLocations] = useState({});
  const [stats, setStats] = useState({ vehicles: 0, geofences: 0, violations: 0 });
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const geoRes = await api.getGeofences();
      const vehRes = await api.getVehicles();
      const violRes = await api.getViolationsHistory({ limit: 100 });

      setGeofences(geoRes.geofences || []);
      setVehicles(vehRes.vehicles || []);
      setStats({
        vehicles: vehRes.vehicles?.length || 0,
        geofences: geoRes.geofences?.length || 0,
        violations: violRes.total_count || 0
      });

      // Fetch latest locations for each vehicle
      const locations = {};
      if (vehRes.vehicles) {
        await Promise.all(
          vehRes.vehicles.map(async (v) => {
            try {
              const locRes = await api.getVehicleLocation(v.id);
              if (locRes.current_location) {
                locations[v.id] = locRes.current_location;
              }
            } catch (err) {
              console.warn(`No location for vehicle ${v.id}`, err);
            }
          })
        );
      }
      setVehicleLocations(locations);
    } catch (err) {
      console.error("Error loading dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Poll for vehicle locations every 10 seconds for standard backup updates
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Sync WebSocket alerts to local map positions if they contain new coordinates
  useEffect(() => {
    if (alerts.length > 0) {
      const latestAlert = alerts[0];
      setVehicleLocations((prev) => ({
        ...prev,
        [latestAlert.vehicle.vehicle_id]: {
          latitude: latestAlert.location.latitude,
          longitude: latestAlert.location.longitude,
          timestamp: latestAlert.timestamp
        }
      }));
      // Increment violations count dynamically
      setStats((prev) => ({ ...prev, violations: prev.violations + 1 }));
    }
  }, [alerts]);

  return (
    <div className="dashboard-grid">
      {/* Stats Cards */}
      <div className="stats-row">
        <div className="stat-card glass">
          <div className="stat-icon cyan">
            <Shield size={24} />
          </div>
          <div className="stat-info">
            <h3>Active Zones</h3>
            <h2>{stats.geofences}</h2>
          </div>
        </div>

        <div className="stat-card glass">
          <div className="stat-icon blue">
            <Truck size={24} />
          </div>
          <div className="stat-info">
            <h3>Registered Vehicles</h3>
            <h2>{stats.vehicles}</h2>
          </div>
        </div>

        <div className="stat-card glass">
          <div className="stat-icon red">
            <AlertTriangle size={24} />
          </div>
          <div className="stat-info">
            <h3>Logged Violations</h3>
            <h2>{stats.violations}</h2>
          </div>
        </div>
      </div>

      <div className="dashboard-content-row">
        {/* Map Panel */}
        <div className="map-panel glass">
          <div className="panel-header">
            <h3>Live tracking map</h3>
            <button className="secondary btn-sm" onClick={fetchData} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Map
            </button>
          </div>
          <div className="panel-body map-container-height">
            <MapView 
              geofences={geofences} 
              vehicles={vehicles} 
              vehicleLocations={vehicleLocations} 
            />
          </div>
        </div>

        {/* Live Alerts Sidebar Feed */}
        <div className="alerts-feed-panel glass">
          <div className="panel-header">
            <h3>Real-time alerts feed</h3>
            <span className="live-pill">LIVE</span>
          </div>
          <div className="feed-list">
            {alerts.length === 0 ? (
              <div className="empty-feed">
                <Clock size={32} className="text-muted" />
                <p>Waiting for vehicle movements...</p>
                <span>Live alerts will populate here</span>
              </div>
            ) : (
              alerts.map((a) => (
                <div key={a.event_id} className={`feed-item border-${a.geofence.category}`}>
                  <div className="feed-item-header">
                    <span className={`event-badge ${a.event_type}`}>
                      {a.event_type.toUpperCase()}
                    </span>
                    <span className="feed-time">
                      {new Date(a.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="feed-body">
                    <p>
                      Vehicle <strong>{a.vehicle.vehicle_number}</strong> {a.event_type === 'entry' ? 'entered' : 'exited'}{' '}
                      <span className="zone-name">{a.geofence.geofence_name}</span>
                    </p>
                    <div className="feed-footer">
                      <span>Driver: {a.vehicle.driver_name}</span>
                      <span>Pos: {a.location.latitude.toFixed(4)}, {a.location.longitude.toFixed(4)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
