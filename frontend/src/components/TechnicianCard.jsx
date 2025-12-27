import React from 'react';

function TechnicianCard({ technician, onDelete }) {
  const handleDelete = () => {
    if (window.confirm(`Delete technician ${technician.name}?`)) {
      onDelete(technician.user_id);
    }
  };

  return (
    <div className="technician-card">
      <div className="tech-header">
        <img 
          src={technician.avatar_url || `https://i.pravatar.cc/150?img=${technician.user_id}`} 
          alt={technician.name}
          className="tech-avatar"
        />
        <div className="tech-info">
          <h3>{technician.name}</h3>
          <p className="tech-email">{technician.email}</p>
          <span className="tech-role">{technician.role}</span>
        </div>
        <button className="delete-btn" onClick={handleDelete}>🗑️</button>
      </div>
      
      <div className="tech-details">
        <div className="detail-item">
          <span className="detail-label">ID:</span>
          <span className="detail-value">{technician.user_id}</span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Assigned Requests:</span>
          <span className="detail-value">0</span> {/* You'll need to calculate this */}
        </div>
      </div>
      
      <div className="tech-actions">
        <button className="btn-small">View Details</button>
        <button className="btn-small">Assign Task</button>
      </div>
    </div>
  );
}

export default TechnicianCard;