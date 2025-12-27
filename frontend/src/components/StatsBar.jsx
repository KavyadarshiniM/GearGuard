import React from 'react';

function StatsBar({ stats }) {
  return (
    <div className="stats-bar">
      <div className="stat-card">
        <span className="stat-label">New Requests</span>
        <span className="stat-value">{stats.new || 0}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">In Progress</span>
        <span className="stat-value">{stats.in_progress || 0}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Repaired</span>
        <span className="stat-value">{stats.repaired || 0}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Overdue</span>
        <span className="stat-value stat-overdue">{stats.overdue || 0}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Active Equipment</span>
        <span className="stat-value">{stats.total_equipment || 0}</span>
      </div>
      <div className="stat-card">
        <span className="stat-label">Busy Technicians</span>
        <span className="stat-value">{stats.busy_technicians || 0}</span>
      </div>
    </div>
  );
}

export default StatsBar;