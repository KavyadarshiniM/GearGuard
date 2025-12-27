import React, { useState, useEffect } from 'react';
import TechnicianCard from './TechnicianCard';

function TechniciansPage() {
  const [technicians, setTechnicians] = useState([]);
  const [teams, setTeams] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTech, setNewTech] = useState({
    name: '',
    email: '',
    team_id: '',
    role: 'technician'
  });

  const API_BASE = 'http://localhost:5000/api';

  useEffect(() => {
    fetchTechnicians();
    fetchTeams();
  }, []);

  const fetchTechnicians = async () => {
    try {
      const response = await fetch(`${API_BASE}/users/technicians`);
      const data = await response.json();
      setTechnicians(data);
    } catch (error) {
      console.error('Error fetching technicians:', error);
    }
  };

  const fetchTeams = async () => {
    try {
      const response = await fetch(`${API_BASE}/teams`);
      const data = await response.json();
      setTeams(data);
    } catch (error) {
      console.error('Error fetching teams:', error);
    }
  };

  const handleAddTechnician = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTech)
      });
      
      if (response.ok) {
        alert('✅ Technician added successfully!');
        setShowAddModal(false);
        setNewTech({ name: '', email: '', team_id: '', role: 'technician' });
        fetchTechnicians();
      }
    } catch (error) {
      alert('❌ Error adding technician: ' + error.message);
    }
  };

  const handleDeleteTechnician = async (userId) => {
    if (window.confirm('Are you sure you want to delete this technician?')) {
      try {
        const response = await fetch(`${API_BASE}/users/${userId}`, {
          method: 'DELETE'
        });
        
        if (response.ok) {
          alert('✅ Technician deleted successfully!');
          fetchTechnicians();
        }
      } catch (error) {
        alert('❌ Error deleting technician: ' + error.message);
      }
    }
  };

  return (
    <div className="technicians-page">
      <div className="page-header">
        <h1>👨‍🔧 Technicians Management</h1>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          + Add Technician
        </button>
      </div>

      {/* Stats */}
      <div className="stats-cards">
        <div className="stat-card">
          <h3>Total Technicians</h3>
          <p className="stat-number">{technicians.length}</p>
        </div>
        <div className="stat-card">
          <h3>Available Now</h3>
          <p className="stat-number">
            {technicians.filter(t => {
              // Check if technician has less than 3 active requests
              return true; // You'll need to implement this logic
            }).length}
          </p>
        </div>
      </div>

      {/* Technicians Grid */}
      <div className="technicians-grid">
        {technicians.map(tech => (
          <TechnicianCard
            key={tech.user_id}
            technician={tech}
            onDelete={handleDeleteTechnician}
          />
        ))}
        
        {technicians.length === 0 && (
          <div className="empty-state">
            <p>No technicians found. Add your first technician!</p>
          </div>
        )}
      </div>

      {/* Add Technician Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Technician</h2>
              <button className="close-btn" onClick={() => setShowAddModal(false)}>&times;</button>
            </div>
            
            <form onSubmit={handleAddTechnician}>
              <div className="form-group">
                <label>Name *</label>
                <input
                  type="text"
                  value={newTech.name}
                  onChange={(e) => setNewTech({...newTech, name: e.target.value})}
                  placeholder="John Doe"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={newTech.email}
                  onChange={(e) => setNewTech({...newTech, email: e.target.value})}
                  placeholder="john@example.com"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Team *</label>
                <select
                  value={newTech.team_id}
                  onChange={(e) => setNewTech({...newTech, team_id: e.target.value})}
                  required
                >
                  <option value="">Select Team</option>
                  {teams.map(team => (
                    <option key={team.team_id} value={team.team_id}>
                      {team.team_name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add Technician
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default TechniciansPage;