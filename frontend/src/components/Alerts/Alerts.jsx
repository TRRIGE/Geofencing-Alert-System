import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { BellRing, Plus, Calendar, Shield, Truck, BellOff } from 'lucide-react';
import toast from 'react-hot-toast';
import './Alerts.css';

export const Alerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [formData, setFormData] = useState({
    geofence_id: '',
    vehicle_id: '',
    event_type: 'entry'
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const alertRes = await api.getAlertConfigs();
      const geoRes = await api.getGeofences();
      const vehRes = await api.getVehicles();

      setAlerts(alertRes.alerts || []);
      setGeofences(geoRes.geofences || []);
      setVehicles(vehRes.vehicles || []);
    } catch (err) {
      toast.error(`Error loading alert configs: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.geofence_id) {
      toast.error('Please select a geofence zone');
      return;
    }

    try {
      const payload = {
        geofence_id: formData.geofence_id,
        event_type: formData.event_type,
        vehicle_id: formData.vehicle_id ? formData.vehicle_id : null
      };

      const res = await api.configureAlert(payload);
      toast.success(`Alert rule configured!`);
      
      // Reset form
      setFormData({
        geofence_id: '',
        vehicle_id: '',
        event_type: 'entry'
      });
      fetchData();
    } catch (err) {
      toast.error(`Configuration failed: ${err.message}`);
    }
  };

  return (
    <div className="alerts-grid-layout">
      {/* Configure Alert Card */}
      <div className="glass card-padding configure-card">
        <div className="form-header">
          <BellRing className="text-cyan-500" size={20} />
          <h2>Configure Alert Rules</h2>
        </div>

        <form onSubmit={handleSubmit} className="alert-config-form">
          <div className="form-group">
            <label>Geofence Zone (Required)</label>
            <select 
              value={formData.geofence_id}
              onChange={(e) => setFormData(prev => ({ ...prev, geofence_id: e.target.value }))}
              required
            >
              <option value="">-- Choose Geofence --</option>
              {geofences.map(g => (
                <option key={g.id} value={g.id}>{g.name} ({g.category.replace('_', ' ')})</option>
              ))}
            </select>
            <p className="field-hint">Select the geofence area to monitor</p>
          </div>

          <div className="form-group">
            <label>Target Vehicle (Optional)</label>
            <select 
              value={formData.vehicle_id}
              onChange={(e) => setFormData(prev => ({ ...prev, vehicle_id: e.target.value }))}
            >
              <option value="">All Vehicles (Global Trigger)</option>
              {vehicles.map(v => (
                <option key={v.id} value={v.id}>{v.vehicle_number} ({v.driver_name})</option>
              ))}
            </select>
            <p className="field-hint">If left empty, the alert triggers for all registered vehicles</p>
          </div>

          <div className="form-group">
            <label>Event Type Trigger</label>
            <div className="radio-group-container">
              <label className="radio-label">
                <input 
                  type="radio" 
                  name="event_type" 
                  value="entry" 
                  checked={formData.event_type === 'entry'}
                  onChange={(e) => setFormData(prev => ({ ...prev, event_type: e.target.value }))}
                />
                <span>Entry Only</span>
              </label>
              
              <label className="radio-label">
                <input 
                  type="radio" 
                  name="event_type" 
                  value="exit" 
                  checked={formData.event_type === 'exit'}
                  onChange={(e) => setFormData(prev => ({ ...prev, event_type: e.target.value }))}
                />
                <span>Exit Only</span>
              </label>

              <label className="radio-label">
                <input 
                  type="radio" 
                  name="event_type" 
                  value="both" 
                  checked={formData.event_type === 'both'}
                  onChange={(e) => setFormData(prev => ({ ...prev, event_type: e.target.value }))}
                />
                <span>Both Events</span>
              </label>
            </div>
          </div>

          <button type="submit" className="primary w-full mt-4">
            <Plus size={16} /> Add Alert Rule
          </button>
        </form>
      </div>

      {/* Rules list */}
      <div className="glass card-padding list-card">
        <div className="panel-header mb-4">
          <h2>Configured Alert Rules</h2>
        </div>

        <div className="rules-list-container">
          {loading ? (
            <p className="loading-text">Loading...</p>
          ) : alerts.length === 0 ? (
            <div className="empty-rules">
              <BellOff size={32} className="text-muted mb-2" />
              <p>No alert rules configured yet.</p>
              <span>Create a rule on the left to start sending notifications</span>
            </div>
          ) : (
            <div className="rules-table-wrapper">
              <table className="rules-table">
                <thead>
                  <tr>
                    <th>Rule ID</th>
                    <th>Geofence Zone</th>
                    <th>Vehicle</th>
                    <th>Trigger Event</th>
                    <th>Status</th>
                    <th>Created At</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((a) => (
                    <tr key={a.alert_id}>
                      <td className="font-mono text-muted">{a.alert_id}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Shield size={14} className="text-cyan-500" />
                          <strong>{a.geofence_name}</strong>
                        </div>
                      </td>
                      <td>
                        {a.vehicle_number ? (
                          <div className="flex items-center gap-2">
                            <Truck size={14} className="text-muted" />
                            <span>{a.vehicle_number}</span>
                          </div>
                        ) : (
                          <span className="global-badge">Global (All Vehicles)</span>
                        )}
                      </td>
                      <td>
                        <span className={`trigger-badge ${a.event_type}`}>
                          {a.event_type.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <span className="status-pill active">ACTIVE</span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 text-muted text-sm">
                          <Calendar size={12} />
                          <span>{new Date(a.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default Alerts;
