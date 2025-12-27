import React from 'react';
import { Link, useLocation } from 'react-router-dom';

function Sidebar({ user, onLogout }) {
  const location = useLocation();
  
  const isActive = (path) => {
    return location.pathname === path ? 'active' : '';
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h2>🛠️ GearGuard</h2>
        <div className="user-info">
          <img src={user?.avatar_url || 'https://i.pravatar.cc/150'} alt={user?.name} className="user-avatar" />
          <div>
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role}</div>
          </div>
        </div>
      </div>
      
      <nav className="sidebar-nav">
        <Link to="/" className={`nav-item ${isActive('/')}`}>
          📊 Dashboard
        </Link>
        <Link to="/preventive" className={`nav-item ${isActive('/preventive')}`}>
          📅 Preventive
        </Link>
        <Link to="/users" className={`nav-item ${isActive('/users')}`}>
          👥 Users
        </Link>
        <Link to="/teams" className={`nav-item ${isActive('/teams')}`}>
          👨‍👩‍👧‍👦 Teams
        </Link>
      </nav>
      
      <div className="sidebar-footer">
        <button onClick={onLogout} className="logout-btn">
          Logout
        </button>
      </div>
    </div>
  );
}

export default Sidebar;