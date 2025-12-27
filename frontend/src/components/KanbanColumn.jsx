import React, { useState } from 'react';
import KanbanCard from './KanbanCard';

function KanbanColumn({ stage, requests, technicians, onUpdateStage, onAssignTechnician }) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const requestId = e.dataTransfer.getData('requestId');
    if (requestId) {
      onUpdateStage(parseInt(requestId), stage.id);
    }
  };

  return (
    <div className="kanban-column">
      <div className="column-header" style={{ background: stage.color }}>
        <h3>
          <span className="column-icon">{stage.icon}</span>
          {stage.title}
        </h3>
        <span className="count-badge">{requests.length}</span>
      </div>
      
      <div
        className={`cards-container ${isDragOver ? 'drag-over' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {requests.map((request) => (
          <KanbanCard
            key={request.request_id}
            request={request}
            technicians={technicians}
            onAssignTechnician={onAssignTechnician}
          />
        ))}
        
        {requests.length === 0 && (
          <div className="empty-column">
            No requests in this stage
          </div>
        )}
      </div>
    </div>
  );
}

export default KanbanColumn;