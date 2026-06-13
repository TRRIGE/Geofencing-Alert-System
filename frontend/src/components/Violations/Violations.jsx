import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { History, Search, RefreshCw, Calendar, Shield, Truck, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import './Violations.css';

export const Violations = () => {
  const [violations, setViolations] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [filters, setFilters] = useState({
    vehicleId: '',
    geofenceId: '',
    startDate: '',
    endDate: '',
    limit: 50
  });

  const fetchFiltersData = async () => {
    try {
      const vehRes = await api.getVehicles();
      const geoRes = await api.getGeofences();
      setVehicles(vehRes.vehicles || []);
      setGeofences(geoRes.geofences || []);
    } catch (err) {
      console.error("Failed to load filter option values", err);
    }
  };

  const fetchHistory = async () => {
    try {
      setLoading(true);
      
      // Convert HTML dates to RFC3339 ISO strings if set
      const formattedFilters = {
        vehicleId: filters.vehicleId,
        geofenceId: filters.geofenceId,
        limit: filters.limit,
        startDate: filters.startDate ? new Date(filters.startDate).toISOString() : '',
        endDate: filters.endDate ? new Date(filters.endDate).toISOString() : ''
      };

      const res = await api.getViolationsHistory(formattedFilters);
      setViolations(res.violations || []);
      setTotalCount(res.total_count || 0);
    } catch (err) {
      toast.error(`Error loading violation history: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiltersData();
    fetchHistory();
  }, []);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchHistory();
  };

  const handleReset = () => {
    setFilters({
      vehicleId: '',
      geofenceId: '',
      startDate: '',
      endDate: '',
      limit: 50
    });
    // Can't run fetchHistory directly as state doesn't update synchronously. Instead, fetch directly:
    setTimeout(fetchHistory, 0);
  };

  return (
    <div className="violations-container">
      {/* Filters Card */}
      <div className="glass card-padding mb-4">
        <div className="form-header flex justify-between items-center">
          <div className="flex items-center gap-2">
            <History className="text-cyan-500" size={20} />
            <h2>Historical Violations log</h2>
          </div>
          <span className="count-badge">Total Records: {totalCount}</span>
        </div>

        <form onSubmit={handleFilterSubmit} className="filters-form">
          <div className="filters-row">
            <div className="filter-group">
              <label>Vehicle Filter</label>
              <select 
                value={filters.vehicleId}
                onChange={(e) => setFilters(prev => ({ ...prev, vehicleId: e.target.value }))}
              >
                <option value="">All Vehicles</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.vehicle_number} ({v.driver_name})</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>Geofence Filter</label>
              <select 
                value={filters.geofenceId}
                onChange={(e) => setFilters(prev => ({ ...prev, geofenceId: e.target.value }))}
              >
                <option value="">All Zones</option>
                {geofences.map(g => (
                  <option key={g.id} value={g.id}>{g.name} ({g.category.replace('_', ' ')})</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>From Date</label>
              <input 
                type="datetime-local" 
                value={filters.startDate}
                onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
              />
            </div>

            <div className="filter-group">
              <label>To Date</label>
              <input 
                type="datetime-local" 
                value={filters.endDate}
                onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>

            <div className="filter-group">
              <label>Page Size</label>
              <select 
                value={filters.limit}
                onChange={(e) => setFilters(prev => ({ ...prev, limit: parseInt(e.target.value) }))}
              >
                <option value={50}>50 rows</option>
                <option value={100}>100 rows</option>
                <option value={200}>200 rows</option>
                <option value={500}>500 rows</option>
              </select>
            </div>
          </div>

          <div className="filter-buttons flex gap-2 justify-end mt-4">
            <button type="button" className="secondary" onClick={handleReset}>
              Reset Filters
            </button>
            <button type="submit" className="primary" disabled={loading}>
              <Search size={16} /> {loading ? 'Searching...' : 'Apply Filters'}
            </button>
          </div>
        </form>
      </div>

      {/* History table */}
      <div className="glass card-padding">
        <div className="table-header flex justify-between items-center mb-4">
          <h3>Log Feed Output</h3>
          <button className="secondary btn-sm" onClick={fetchHistory} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {loading ? (
          <p className="loading-text">Loading history...</p>
        ) : violations.length === 0 ? (
          <p className="empty-text">No violation records match your query.</p>
        ) : (
          <div className="violations-table-wrapper">
            <table className="violations-table">
              <thead>
                <tr>
                  <th>Event ID</th>
                  <th>Vehicle Info</th>
                  <th>Geofence Name</th>
                  <th>Event Type</th>
                  <th>Trigger Coordinates</th>
                  <th>Recorded Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {violations.map((v) => (
                  <tr key={v.id}>
                    <td className="font-mono text-muted">{v.id}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Truck size={14} className="text-cyan-500" />
                        <strong>{v.vehicle_number}</strong>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Shield size={14} className="text-muted" />
                        <span>{v.geofence_name}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`event-type-badge ${v.event_type}`}>
                        {v.event_type.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1 text-sm text-glow-small">
                        <MapPin size={12} className="text-muted" />
                        <span>{v.latitude.toFixed(5)}, {v.longitude.toFixed(5)}</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1 text-muted text-sm">
                        <Calendar size={12} />
                        <span>{new Date(v.timestamp).toLocaleString()}</span>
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
  );
};
export default Violations;
