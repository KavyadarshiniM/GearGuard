import React from 'react';
import KanbanColumn from './KanbanColumn';

function KanbanBoard({ requests, technicians, onUpdateStage, onAssignTechnician }) {
  const stages = [
    { id: 'new', title: 'New', icon: '📋', color: '#4299e1' },
    { id: 'in_progress', title: 'In Progress', icon: '⚙️', color: '#ed8936' },
    { id: 'repaired', title: 'Repaired', icon: '✅', color: '#38a169' },
    { id: 'scrap', title: 'Scrap', icon: '🗑️', color: '#718096' }
  ];

  return (
    <div className="kanban-board">
      {stages.map(stage => (
        <KanbanColumn
          key={stage.id}
          stage={stage}
          requests={requests.filter(r => r.stage === stage.id)}
          technicians={technicians}
          onUpdateStage={onUpdateStage}
          onAssignTechnician={onAssignTechnician}
        />
      ))}
    </div>
  );
}

export default KanbanBoard;