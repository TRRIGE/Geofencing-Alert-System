import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { MapView } from '../Map/MapView';
import { Shield, Plus, ListFilter, Calendar, MapPin, Eye, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import './Geofences.css';

export const Geofences = () => {
  const [geofences, setGeofences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState('');
  
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'delivery_zone',
    coordinates: []
  });
  
  const [isDrawing, setIsDrawing] = useState(false);

  const fetchGeofences = async () => {
    try {
      setLoading(true);
      const res = await api.getGeofences(filterCategory);
      setGeofences(res.geofences || []);
    } catch (err) {
      toast.error(`Error loading geofences: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGeofences();
  }, [filterCategory]);

  const handleDrawComplete = (coords) => {
    setFormData((prev) => ({ ...prev, coordinates: coords }));
    setIsDrawing(false);
    toast.success('Boundary coordinates captured successfully!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Geofence name is required');
      return;
    }
    
    if (formData.coordinates.length === 0) {
      toast.error('Please draw a geofence boundary on the map first');
      return;
    }

    try {
      const res = await api.createGeofence(formData);
      toast.success(`Geofence "${res.name}" created! (ID: ${res.id})`);
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        category: 'delivery_zone',
        coordinates: []
      });
      
      // Reload list
      fetchGeofences();
    } catch (err) {
      toast.error(`Failed to create geofence: ${err.message}`);
    }
  };

  return (
    <div className="geofences-grid">
      <div className="left-panel">
        {/* Create Geofence Card */}
        <div className="glass card-padding mb-4">
          <div className="form-header">
            <Shield className="text-cyan-500" size={20} />
            <h2>Create New Geofence</h2>
          </div>
          
          <form onSubmit={handleSubmit} className="geofence-form">
            <div className="form-group">
              <label>Name</label>
              <input 
                type="text" 
                placeholder="e.g. Downtown Restricted Area"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </div>
            
            <div className="form-group">
              <label>Description (Optional)</label>
              <textarea 
                rows="2"
                placeholder="Describe the purpose of this boundary..."
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>
            
            <div className="form-group">
              <label>Category</label>
              <select 
                value={formData.category}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
              >
                <option value="delivery_zone">Delivery Zone</option>
                <option value="restricted_zone">Restricted Zone</option>
                <option value="toll_zone">Toll Zone</option>
                <option value="customer_area">Customer Area</option>
              </select>
            </div>

            <div className="form-group">
              <label>Coordinates Boundary</label>
              {formData.coordinates.length > 0 ? (
                <div className="coords-captured-badge">
                  <Check size={14} className="text-emerald-500" />
                  <span>Polygon: {formData.coordinates.length - 1} vertices + closing point captured</span>
                </div>
              ) : (
                <p className="field-hint">No boundary defined. Click "Draw on Map" and select points.</p>
              )}
              
              <div className="draw-buttons mt-2">
                <button 
                  type="button" 
                  className={`button-draw ${isDrawing ? 'active' : ''}`}
                  onClick={() => setIsDrawing(true)}
                >
                  <Plus size={16} /> Draw on Map
                </button>
                {formData.coordinates.length > 0 && (
                  <button 
                    type="button" 
                    className="secondary"
                    onClick={() => setFormData((prev) => ({ ...prev, coordinates: [] }))}
                  >
                    Clear Points
                  </button>
                )}
              </div>
            </div>

            <button type="submit" className="primary w-full mt-4">
              Save Geofence
            </button>
          </form>
        </div>

        {/* Filter & List Card */}
        <div className="glass card-padding">
          <div className="list-header">
            <h3>Geofence List</h3>
            <div className="filter-wrapper">
              <ListFilter size={14} className="text-muted" />
              <select 
                value={filterCategory} 
                onChange={(e) => setFilterCategory(e.target.value)}
                className="select-sm"
              >
                <option value="">All Categories</option>
                <option value="delivery_zone">Delivery Zone</option>
                <option value="restricted_zone">Restricted Zone</option>
                <option value="toll_zone">Toll Zone</option>
                <option value="customer_area">Customer Area</option>
              </select>
            </div>
          </div>

          <div className="geofence-list">
            {loading ? (
              <p className="loading-text">Loading...</p>
            ) : geofences.length === 0 ? (
              <p className="empty-text">No geofences found.</p>
            ) : (
              geofences.map((g) => (
                <div key={g.id} className="geofence-item glass-nested">
                  <div className="geofence-item-header">
                    <h4>{g.name}</h4>
                    <span className={`category-tag ${g.category}`}>
                      {g.category.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="desc">{g.description || 'No description'}</p>
                  <div className="meta">
                    <span className="flex items-center gap-1"><MapPin size={12} /> {g.coordinates.length - 1} vertices</span>
                    <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(g.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="id-footer">ID: {g.id}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right Map Panel */}
      <div className="right-panel glass">
        <div className="panel-header">
          <h3>Geofence Boundary Map</h3>
          {isDrawing && <span className="drawing-indicator animate-pulse">DRAWING ACTIVE</span>}
        </div>
        <div className="panel-body map-viewport-height">
          <MapView 
            geofences={geofences}
            drawMode={isDrawing}
            onDrawingComplete={handleDrawComplete}
          />
        </div>
      </div>
    </div>
  );
};
export default Geofences;
