import React, { useState, useEffect } from 'react';
import axios from 'axios';

function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [teamForm, setTeamForm] = useState({
    team_name: '',
    specialty: '',
    description: ''
  });

  const fetchTeams = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/teams/with-members', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTeams(response.data);
    } catch (error) {
      console.error('Error fetching teams:', error);
    }
  };

  const fetchTechnicians = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/technicians/available', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTechnicians(response.data);
    } catch (error) {
      console.error('Error fetching technicians:', error);
    }
  };

  useEffect(() => {
    fetchTeams();
    fetchTechnicians();
  }, []);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/teams', teamForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setShowTeamModal(false);
      setTeamForm({ team_name: '', specialty: '', description: '' });
      fetchTeams();
    } catch (error) {
      console.error('Error creating team:', error);
    }
  };

  const handleAddMember = async (teamId, userId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/team-members', {
        team_id: teamId,
        user_id: userId,
        is_lead: false
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setShowMemberModal(false);
      fetchTeams();
    } catch (error) {
      console.error('Error adding member:', error);
    }
  };

  const handleRemoveMember = async (teamId, userId) => {
    if (window.confirm('Remove this member from team?')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`http://localhost:5000/api/team-members/${teamId}/${userId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        fetchTeams();
      } catch (error) {
        console.error('Error removing member:', error);
      }
    }
  };

  const handleMakeLead = async (teamId, userId, makeLead) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/team-members/${teamId}/${userId}`, {
        is_lead: makeLead
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchTeams();
    } catch (error) {
      console.error('Error updating team lead:', error);
    }
  };

  return (
    <div className="teams-page">
      <div className="page-header">
        <h2>👥 Maintenance Teams</h2>
        <button className="btn-primary" onClick={() => setShowTeamModal(true)}>
          + Create New Team
        </button>
      </div>

      <div className="teams-grid">
        {teams.map(team => (
          <div key={team.team_id} className="team-card">
            <div className="team-header">
              <h3>{team.team_name}</h3>
              <span className="team-specialty">{team.specialty}</span>
            </div>
            
            <div className="team-info">
              <p className="team-description">{team.description || 'No description'}</p>
              
              <div className="team-members">
                <h4>👨‍🔧 Team Members ({team.member_count || 0})</h4>
                {team.member_names ? (
                  <div className="members-list">
                    {team.member_names.split(',').map((name, index) => (
                      <div key={index} className="member-item">
                        <span>{name.trim()}</span>
                        <div className="member-actions">
                          <button 
                            className="btn-small"
                            onClick={() => handleMakeLead(team.team_id, 0, true)}
                            title="Make Team Lead"
                          >
                            👑
                          </button>
                          <button 
                            className="btn-small btn-danger"
                            onClick={() => handleRemoveMember(team.team_id, 0)}
                            title="Remove from Team"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-members">No members assigned</p>
                )}
              </div>
            </div>
            
            <div className="team-actions">
              <button 
                className="btn-secondary"
                onClick={() => {
                  setSelectedTeam(team);
                  setShowMemberModal(true);
                }}
              >
                + Add Members
              </button>
              <button 
                className="btn-info"
                onClick={async () => {
                  try {
                    const token = localStorage.getItem('token');
                    const response = await axios.get(
                      `http://localhost:5000/api/teams/${team.team_id}/details`,
                      { headers: { Authorization: `Bearer ${token}` } }
                    );
                    alert(`Team Details:\n\nName: ${response.data.team_name}\nSpecialty: ${response.data.specialty}\nMembers: ${response.data.members?.length || 0}`);
                  } catch (error) {
                    console.error('Error fetching team details:', error);
                  }
                }}
              >
                View Details
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Team Modal */}
      {showTeamModal && (
        <div className="modal-overlay" onClick={() => setShowTeamModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New Team</h3>
              <button className="close-btn" onClick={() => setShowTeamModal(false)}>×</button>
            </div>
            
            <form onSubmit={handleCreateTeam}>
              <div className="form-group">
                <label>Team Name *</label>
                <input
                  type="text"
                  value={teamForm.team_name}
                  onChange={(e) => setTeamForm({...teamForm, team_name: e.target.value})}
                  placeholder="e.g., Mechanical Team, IT Support"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Specialty</label>
                <input
                  type="text"
                  value={teamForm.specialty}
                  onChange={(e) => setTeamForm({...teamForm, specialty: e.target.value})}
                  placeholder="e.g., Machinery repairs, Electrical systems"
                />
              </div>
              
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={teamForm.description}
                  onChange={(e) => setTeamForm({...teamForm, description: e.target.value})}
                  placeholder="Describe the team's responsibilities..."
                  rows="3"
                />
              </div>
              
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowTeamModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showMemberModal && selectedTeam && (
        <div className="modal-overlay" onClick={() => setShowMemberModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Members to {selectedTeam.team_name}</h3>
              <button className="close-btn" onClick={() => setShowMemberModal(false)}>×</button>
            </div>
            
            <div className="available-technicians">
              <h4>Available Technicians</h4>
              {technicians.length > 0 ? (
                <div className="technicians-list">
                  {technicians.map(tech => (
                    <div key={tech.user_id} className="technician-item">
                      <div className="tech-info">
                        <img src={tech.avatar_url} alt={tech.name} className="tech-avatar" />
                        <div>
                          <strong>{tech.name}</strong>
                          <small>{tech.email}</small>
                          <div className="tech-stats">
                            <span>Active Requests: {tech.active_requests}</span>
                            {tech.team_names && <span>Teams: {tech.team_names}</span>}
                          </div>
                        </div>
                      </div>
                      <button
                        className="btn-primary btn-small"
                        onClick={() => handleAddMember(selectedTeam.team_id, tech.user_id)}
                      >
                        Add to Team
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p>No technicians available</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeamsPage;