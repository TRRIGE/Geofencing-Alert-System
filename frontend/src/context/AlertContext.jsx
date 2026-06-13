import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';

const AlertContext = createContext(null);

export const useAlerts = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlerts must be used within an AlertProvider');
  }
  return context;
};

export const AlertProvider = ({ children }) => {
  const [alerts, setAlerts] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const cleanedUpRef = useRef(false);

  useEffect(() => {
    // Reset the cleanup flag on each mount (handles React StrictMode re-mount)
    cleanedUpRef.current = false;

    const connect = () => {
      // Don't connect if the effect has been cleaned up
      if (cleanedUpRef.current) return;

      const { protocol, hostname, port } = window.location;
      const wsProtocol = protocol === 'https:' ? 'wss:' : 'ws:';
      
      // Resolve hostname: map 'localhost' to '127.0.0.1' to prevent Windows IPv6 resolution issues with Docker
      const resolvedHost = hostname === 'localhost' ? '127.0.0.1' : hostname;
      
      // If we're on the frontend port (3000), the backend is on 8080
      const backendPort = port === '3000' ? '8080' : (port || '8080');
      
      const wsUrl = `${wsProtocol}//${resolvedHost}:${backendPort}/ws/alerts`;

      console.log(`Connecting to WebSocket: ${wsUrl}`);
      setConnectionStatus('connecting');

      const socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        if (cleanedUpRef.current) {
          socket.close();
          return;
        }
        console.log('WebSocket connected');
        setConnectionStatus('connected');
        toast.success('Connected to real-time alert engine', {
          id: 'ws-status',
          duration: 3000,
          style: {
            background: '#161e31',
            color: '#10b981',
            border: '1px solid rgba(16, 185, 129, 0.2)'
          }
        });
      };

      socket.onmessage = (event) => {
        if (cleanedUpRef.current) return;
        try {
          const message = JSON.parse(event.data);
          console.log('Received live alert:', message);

          // Append to local alert feed (keep last 100 alerts)
          setAlerts((prev) => [message, ...prev.slice(0, 99)]);

          // Format toast notification
          const isEntry = message.event_type === 'entry';
          const vehicleNum = message.vehicle.vehicle_number;
          const geofenceName = message.geofence.geofence_name;
          const category = message.geofence.category;

          // Custom styling based on category
          const borderCol = category === 'restricted_zone' 
            ? 'rgba(244, 63, 94, 0.4)' 
            : 'rgba(6, 182, 212, 0.4)';
          
          const textCol = category === 'restricted_zone' ? '#f43f5e' : '#06b6d4';

          toast.custom(
            (t) => (
              <div
                style={{
                  display: t.visible ? 'flex' : 'none',
                  maxWidth: '420px',
                  width: '100%',
                  border: `1.5px solid ${borderCol}`,
                  background: 'rgba(22, 30, 49, 0.95)',
                  backdropFilter: 'blur(12px)',
                  padding: '16px',
                  borderRadius: '12px',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
                  animation: t.visible ? 'slide-in 0.25s ease forwards' : 'slide-out 0.2s ease forwards',
                  pointerEvents: 'auto'
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'white', margin: 0 }}>
                        🚨 Geofence Alert: {isEntry ? 'ENTRY' : 'EXIT'}
                      </p>
                      <p style={{ marginTop: '6px', fontSize: '0.85rem', color: '#94a3b8' }}>
                        Vehicle <span style={{ fontWeight: 500, color: 'white' }}>{vehicleNum}</span> {isEntry ? 'entered' : 'exited'}{' '}
                        <span style={{ fontWeight: 500, color: textCol }}>{geofenceName}</span>
                      </p>
                      <div style={{ marginTop: '8px', fontSize: '0.75rem', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
                        <span>Driver: {message.vehicle.driver_name}</span>
                        <span>{new Date(message.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ marginLeft: '16px', flexShrink: 0, display: 'flex' }}>
                  <button
                    onClick={() => toast.dismiss(t.id)}
                    style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem' }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ),
            { duration: 6000 }
          );
        } catch (e) {
          console.error('Error parsing WebSocket message:', e);
        }
      };

      socket.onclose = () => {
        // If intentionally cleaned up (unmount or StrictMode teardown), don't reconnect
        if (cleanedUpRef.current) return;
        
        console.log('WebSocket disconnected');
        setConnectionStatus('disconnected');
        
        // Auto-reconnect after 5 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 5000);
      };

      socket.onerror = () => {
        // If intentionally cleaned up, silently ignore the error
        if (cleanedUpRef.current) return;
        
        console.warn('WebSocket connection error — will retry in 5s');
        socket.close();
      };

      wsRef.current = socket;
    };

    connect();

    return () => {
      cleanedUpRef.current = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <AlertContext.Provider value={{ alerts, setAlerts, connectionStatus }}>
      {children}
    </AlertContext.Provider>
  );
};
