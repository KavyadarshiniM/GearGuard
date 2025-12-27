import React, { useState } from 'react';

function KanbanCard({ request, technicians, onAssignTechnician }) {
  const [showActions, setShowActions] = useState(false);

  const handleDragStart = (e) => {
    e.dataTransfer.setData('requestId', request.request_id);
  };

  const handleAssignClick = (technicianId) => {
    if (window.confirm(`Assign this request to technician ID ${technicianId}?`)) {
      onAssignTechnician(request.request_id, technicianId);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'No date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  const isOverdue = request.is_overdue === 1;

  return (
    <div
      className={`kanban-card ${isOverdue ? 'overdue' : ''}`}
      draggable
      onDragStart={handleDragStart}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {showActions && (
        <div className="card-actions-menu">
          <button 
            className="action-btn assign"
            onClick={() => {
              const techId = prompt('Enter Technician ID to assign:');
              if (techId) handleAssignClick(parseInt(techId));
            }}
            title="Assign Technician"
          >
            👨‍🔧
          </button>
        </div>
      )}
      
      <div className="card-header">
        <span className={`priority-badge priority-${request.priority}`}>
          {request.priority.toUpperCase()}
        </span>
        <span className="request-number">{request.request_number}</span>
      </div>
      
      <div className="card-body">
        <h4 className="card-subject">{request.subject}</h4>
        <p className="card-description">{request.description || 'No description'}</p>
        
        <div className="card-details">
          <div className="detail-item">
            <span className="detail-label">Equipment:</span>
            <span className="detail-value">{request.equipment_name || 'N/A'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Team:</span>
            <span className="detail-value">{request.team_name || 'Unassigned'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Scheduled:</span>
            <span className="detail-value">{formatDate(request.scheduled_date)}</span>
          </div>
        </div>
        
        <div className="card-footer">
          <div className="technician-info">
            {request.assigned_technician_id ? (
              <>
                <img
                  src={request.technician_avatar || `https://i.pravatar.cc/150?img=${request.assigned_technician_id}`}
                  alt={request.technician_name}
                  className="technician-avatar"
                />
                <span className="technician-name">
                  {request.technician_name} (ID: {request.assigned_technician_id})
                </span>
              </>
            ) : (
              <span className="unassigned">🔴 Unassigned</span>
            )}
          </div>
          
          {isOverdue && (
            <span className="overdue-badge">OVERDUE</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default KanbanCard;