import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AlertProvider } from './context/AlertContext';
import { Layout } from './components/Layout/Layout';
import { Dashboard } from './components/Dashboard/Dashboard';
import { Geofences } from './components/Geofences/Geofences';
import { Vehicles } from './components/Vehicles/Vehicles';
import { Alerts } from './components/Alerts/Alerts';
import { Violations } from './components/Violations/Violations';
import './App.css';

function App() {
  return (
    <AlertProvider>
      <Router>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/geofences" element={<Geofences />} />
            <Route path="/vehicles" element={<Vehicles />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/violations" element={<Violations />} />
          </Routes>
        </Layout>
      </Router>
      
      {/* Toast notifications container */}
      <Toaster 
        position="top-right"
        toastOptions={{
          className: 'glass',
          style: {
            background: 'rgba(22, 30, 49, 0.9)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-bright)',
            backdropFilter: 'blur(10px)',
            borderRadius: '10px'
          }
        }}
      />
    </AlertProvider>
  );
}

export default App;
