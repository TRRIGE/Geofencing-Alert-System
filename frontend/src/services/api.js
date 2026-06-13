const getBackendUrl = () => {
  const { protocol, hostname, port } = window.location;
  // Resolve hostname: map 'localhost' to '127.0.0.1' to prevent Windows IPv6 resolution issues with Docker
  const resolvedHost = hostname === 'localhost' ? '127.0.0.1' : hostname;
  // If we're on the frontend port (3000), the backend is on 8080
  const backendPort = port === '3000' ? '8080' : (port || '8080');
  return `${protocol}//${resolvedHost}:${backendPort}`;
};

const API_BASE_URL = getBackendUrl();

const handleResponse = async (response) => {
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP error! status: ${response.status}`);
  }
  return response.json();
};

export const api = {
  // Geofences
  async getGeofences(category = '') {
    const url = category 
      ? `${API_BASE_URL}/geofences?category=${encodeURIComponent(category)}`
      : `${API_BASE_URL}/geofences`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  async createGeofence(geofenceData) {
    const response = await fetch(`${API_BASE_URL}/geofences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geofenceData)
    });
    return handleResponse(response);
  },

  // Vehicles
  async getVehicles() {
    const response = await fetch(`${API_BASE_URL}/vehicles`);
    return handleResponse(response);
  },

  async createVehicle(vehicleData) {
    const response = await fetch(`${API_BASE_URL}/vehicles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vehicleData)
    });
    return handleResponse(response);
  },

  // Locations
  async updateLocation(locationData) {
    const response = await fetch(`${API_BASE_URL}/vehicles/location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(locationData)
    });
    return handleResponse(response);
  },

  async getVehicleLocation(vehicleId) {
    const response = await fetch(`${API_BASE_URL}/vehicles/location/${encodeURIComponent(vehicleId)}`);
    return handleResponse(response);
  },

  // Alerts configuration
  async getAlertConfigs(geofenceId = '', vehicleId = '') {
    let url = `${API_BASE_URL}/alerts`;
    const params = new URLSearchParams();
    if (geofenceId) params.append('geofence_id', geofenceId);
    if (vehicleId) params.append('vehicle_id', vehicleId);
    if (params.toString()) {
      url += `?${params.toString()}`;
    }
    const response = await fetch(url);
    return handleResponse(response);
  },

  async configureAlert(alertData) {
    const response = await fetch(`${API_BASE_URL}/alerts/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(alertData)
    });
    return handleResponse(response);
  },

  // Violations History
  async getViolationsHistory({ vehicleId = '', geofenceId = '', startDate = '', endDate = '', limit = 50 } = {}) {
    let url = `${API_BASE_URL}/violations/history`;
    const params = new URLSearchParams();
    if (vehicleId) params.append('vehicle_id', vehicleId);
    if (geofenceId) params.append('geofence_id', geofenceId);
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (limit) params.append('limit', limit);
    if (params.toString()) {
      url += `?${params.toString()}`;
    }
    const response = await fetch(url);
    return handleResponse(response);
  }
};
