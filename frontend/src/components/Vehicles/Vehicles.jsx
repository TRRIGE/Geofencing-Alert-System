import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { MapView } from '../Map/MapView';
import { Truck, Plus, Eye, MapPin, Phone, User, Crosshair } from 'lucide-react';
import toast from 'react-hot-toast';
import './Vehicles.css';

export const Vehicles = () => {
  const [vehicles, setVehicles] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [vehicleLocations, setVehicleLocations] = useState({});
  const [loading, setLoading] = useState(true);
  
  // Register Form State
  const [regData, setRegData] = useState({
    vehicle_number: '',
    driver_name: '',
    vehicle_type: 'truck',
    phone: ''
  });

  // Location Update State
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [locationData, setLocationData] = useState({
    latitude: '',
    longitude: '',
    timestamp: ''
  });

  const [isSelectingLocation, setIsSelectingLocation] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const vehRes = await api.getVehicles();
      const geoRes = await api.getGeofences();
      setVehicles(vehRes.vehicles || []);
      setGeofences(geoRes.geofences || []);

      // Fetch latest locations
      const locations = {};
      if (vehRes.vehicles) {
        await Promise.all(
          vehRes.vehicles.map(async (v) => {
            try {
              const locRes = await api.getVehicleLocation(v.id);
              if (locRes.current_location) {
                locations[v.id] = {
                  ...locRes.current_location,
                  current_geofences: locRes.current_geofences || []
                };
              }
            } catch (err) {
              console.warn(`No location for vehicle ${v.id}`);
            }
          })
        );
      }
      setVehicleLocations(locations);
    } catch (err) {
      toast.error(`Error loading vehicles: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!regData.vehicle_number.trim() || !regData.driver_name.trim() || !regData.phone.trim()) {
      toast.error('All fields are required');
      return;
    }

    try {
      const res = await api.createVehicle(regData);
      toast.success(`Vehicle registered: ${res.vehicle_number}`);
      setRegData({
        vehicle_number: '',
        driver_name: '',
        vehicle_type: 'truck',
        phone: ''
      });
      fetchData();
    } catch (err) {
      toast.error(`Registration failed: ${err.message}`);
    }
  };

  const handleLocationSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVehicleId) {
      toast.error('Please select a vehicle first');
      return;
    }
    
    const lat = parseFloat(locationData.latitude);
    const lng = parseFloat(locationData.longitude);
    
    if (isNaN(lat) || lat < -90 || lat > 90) {
      toast.error('Latitude must be between -90 and 90');
      return;
    }
    if (isNaN(lng) || lng < -180 || lng > 180) {
      toast.error('Longitude must be between -180 and 180');
      return;
    }

    try {
      const timestamp = locationData.timestamp ? new Date(locationData.timestamp).toISOString() : new Date().toISOString();
      const res = await api.updateLocation({
        vehicle_id: selectedVehicleId,
        latitude: lat,
        longitude: lng,
        timestamp: timestamp
      });

      toast.success(`Location updated!`);
      
      // Update UI with any triggered geofence changes
      const activeGeoList = res.current_geofences.map(cg => ({
        geofence_id: cg.geofence_id,
        geofence_name: cg.geofence_name,
        category: '' // API doesn't return category here, but let's query location again to get everything correct
      }));

      // Reload vehicles locations
      fetchData();
      
      // Reset forms
      setLocationData({ latitude: '', longitude: '', timestamp: '' });
      setSelectedVehicleId('');
      setIsSelectingLocation(false);
    } catch (err) {
      toast.error(`Location update failed: ${err.message}`);
    }
  };

  const handleMapLocationSelected = (lat, lng) => {
    setLocationData((prev) => ({
      ...prev,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
      timestamp: new Date().toISOString().substring(0, 16) // format for datetime-local input
    }));
    setIsSelectingLocation(false);
    toast.success(`Position selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
  };

  const startMapSelection = () => {
    if (!selectedVehicleId) {
      toast.error('Please select a vehicle first');
      return;
    }
    setIsSelectingLocation(true);
    toast('Click anywhere on the map to set the vehicle location', {
      icon: '📍',
      duration: 4000
    });
  };

  return (
    <div className="vehicles-grid">
      <div className="left-panel">
        {/* Register Vehicle Card */}
        <div className="glass card-padding mb-4">
          <div className="form-header">
            <Truck className="text-cyan-500" size={20} />
            <h2>Register Vehicle</h2>
          </div>

          <form onSubmit={handleRegisterSubmit} className="vehicle-form">
            <div className="form-group">
              <label>Vehicle License Plate</label>
              <input 
                type="text" 
                placeholder="e.g. KA-01-AB-1234"
                value={regData.vehicle_number}
                onChange={(e) => setRegData(prev => ({ ...prev, vehicle_number: e.target.value }))}
                required
              />
            </div>

            <div className="form-group-row">
              <div className="form-group">
                <label>Driver Name</label>
                <input 
                  type="text" 
                  placeholder="John Doe"
                  value={regData.driver_name}
                  onChange={(e) => setRegData(prev => ({ ...prev, driver_name: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Vehicle Type</label>
                <select 
                  value={regData.vehicle_type}
                  onChange={(e) => setRegData(prev => ({ ...prev, vehicle_type: e.target.value }))}
                >
                  <option value="truck">Truck</option>
                  <option value="car">Car</option>
                  <option value="van">Van</option>
                  <option value="motorcycle">Motorcycle</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input 
                type="tel" 
                placeholder="+1234567890"
                value={regData.phone}
                onChange={(e) => setRegData(prev => ({ ...prev, phone: e.target.value }))}
                required
              />
            </div>

            <button type="submit" className="primary w-full mt-2">
              Register Vehicle
            </button>
          </form>
        </div>

        {/* Location Update Card */}
        <div className="glass card-padding mb-4">
          <div className="form-header">
            <MapPin className="text-cyan-500" size={20} />
            <h2>Update Location</h2>
          </div>

          <form onSubmit={handleLocationSubmit} className="vehicle-form">
            <div className="form-group">
              <label>Select Vehicle</label>
              <select 
                value={selectedVehicleId} 
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                required
              >
                <option value="">-- Choose Vehicle --</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.vehicle_number} ({v.driver_name})</option>
                ))}
              </select>
            </div>

            <div className="form-group-row">
              <div className="form-group">
                <label>Latitude</label>
                <input 
                  type="text" 
                  placeholder="37.7749"
                  value={locationData.latitude}
                  onChange={(e) => setLocationData(prev => ({ ...prev, latitude: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Longitude</label>
                <input 
                  type="text" 
                  placeholder="-122.4194"
                  value={locationData.longitude}
                  onChange={(e) => setLocationData(prev => ({ ...prev, longitude: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Timestamp</label>
              <input 
                type="datetime-local" 
                value={locationData.timestamp}
                onChange={(e) => setLocationData(prev => ({ ...prev, timestamp: e.target.value }))}
              />
            </div>

            <div className="flex-row gap-2 mt-2">
              <button 
                type="button" 
                className={`secondary flex-1 ${isSelectingLocation ? 'active' : ''}`}
                onClick={startMapSelection}
                disabled={!selectedVehicleId}
              >
                <Crosshair size={16} /> Click Map
              </button>
              <button type="submit" className="primary flex-1">
                Post Location
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Right Vehicles List & Map view */}
      <div className="right-panel">
        <div className="glass card-padding flex-1 display-flex-col">
          <div className="panel-header mb-4">
            <h2>Vehicles & Active Geofences</h2>
          </div>

          <div className="vehicles-list-grid">
            <div className="vehicles-list">
              {loading ? (
                <p className="loading-text">Loading...</p>
              ) : vehicles.length === 0 ? (
                <p className="empty-text">No registered vehicles.</p>
              ) : (
                vehicles.map((v) => {
                  const loc = vehicleLocations[v.id];
                  const insideZones = loc?.current_geofences || [];

                  return (
                    <div key={v.id} className="vehicle-card glass-nested">
                      <div className="card-top">
                        <div className="vehicle-title">
                          <Truck size={18} className="text-cyan-500" />
                          <h3>{v.vehicle_number}</h3>
                        </div>
                        <span className={`type-badge`}>{v.vehicle_type}</span>
                      </div>
                      
                      <div className="card-body">
                        <div className="info-item"><User size={14} /> <span>{v.driver_name}</span></div>
                        <div className="info-item"><Phone size={14} /> <span>{v.phone}</span></div>
                        {loc ? (
                          <div className="info-item text-glow-small"><MapPin size={14} /> 
                            <span>{loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}</span>
                          </div>
                        ) : (
                          <div className="info-item italic text-muted"><MapPin size={14} /> <span>No location reported</span></div>
                        )}
                      </div>

                      {/* Active Geofence States */}
                      <div className="card-zones">
                        <label>Current Geofences:</label>
                        {insideZones.length === 0 ? (
                          <span className="no-zones-badge">OUTSIDE ALL ZONES</span>
                        ) : (
                          <div className="zones-badges-row">
                            {insideZones.map(z => (
                              <span key={z.geofence_id} className="zone-badge">
                                {z.geofence_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            
            <div className="list-map-container">
              <MapView 
                geofences={geofences}
                vehicles={vehicles}
                vehicleLocations={vehicleLocations}
                selectLocationMode={isSelectingLocation}
                onLocationSelected={handleMapLocationSelected}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Vehicles;
