import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAlerts } from '../../context/AlertContext';
import { LayoutDashboard, Shield, Truck, BellRing, History, Wifi, WifiOff, Loader } from 'lucide-react';
import './Layout.css';

export const Layout = ({ children }) => {
  const { connectionStatus } = useAlerts();

  const getStatusBadge = () => {
    switch (connectionStatus) {
      case 'connected':
        return (
          <div className="status-badge connected">
            <span className="pulse-green"></span>
            <span>Live Connected</span>
          </div>
        );
      case 'connecting':
        return (
          <div className="status-badge connecting">
            <Loader size={14} className="animate-spin text-amber-500" />
            <span>Connecting...</span>
          </div>
        );
      default:
        return (
          <div className="status-badge disconnected">
            <span className="dot-red"></span>
            <span>Offline</span>
          </div>
        );
    }
  };

  return (
    <div className="layout-container">
      {/* Sidebar */}
      <aside className="sidebar glass">
        <div className="brand">
          <div className="brand-logo">MU</div>
          <div className="brand-text">
            <h2>MapUp</h2>
            <span>Geofence Portal</span>
          </div>
        </div>

        <nav className="nav-menu">
          <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} end>
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/geofences" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Shield size={20} />
            <span>Geofences</span>
          </NavLink>
          <NavLink to="/vehicles" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Truck size={20} />
            <span>Vehicles</span>
          </NavLink>
          <NavLink to="/alerts" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <BellRing size={20} />
            <span>Alert Rules</span>
          </NavLink>
          <NavLink to="/violations" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <History size={20} />
            <span>Violation History</span>
          </NavLink>
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="main-content">
        <header className="main-header glass">
          <div className="header-title">
            <h1>Geofencing & Real-Time Alert System</h1>
            <p>Monitor boundaries, vehicles, and security zones in real-time</p>
          </div>
          <div className="header-status">
            {getStatusBadge()}
          </div>
        </header>

        <main className="content-viewport">
          {children}
        </main>
      </div>
    </div>
  );
};
export default Layout;
