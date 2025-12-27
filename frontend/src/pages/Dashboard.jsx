import React, { useState, useEffect } from 'react';
import KanbanBoard from '../components/KanbanBoard';
import StatsBar from '../components/StatsBar';
import NewRequestModal from '../components/NewRequestModal';
import UsersPage from './UsersPage';
import axios from 'axios';

function Dashboard() {
  const [requests, setRequests] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [stats, setStats] = useState({
    new: 0,
    in_progress: 0,
    repaired: 0,
    overdue: 0,
    total_equipment: 0,
    busy_technicians: 0
  });
  const [showNewModal, setShowNewModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      const [requestsRes, techniciansRes, statsRes] = await Promise.all([
        axios.get('http://localhost:5000/api/requests/kanban'),
        axios.get('http://localhost:5000/api/users/role/technician'),
        axios.get('http://localhost:5000/api/dashboard/stats')
      ]);

      setRequests(requestsRes.data);
      setTechnicians(techniciansRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStage = async (requestId, newStage) => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      await axios.patch(`http://localhost:5000/api/requests/${requestId}/stage`, {
        stage: newStage,
        user_id: user.user_id,
        notes: 'Stage updated via Kanban'
      });
      fetchData();
    } catch (error) {
      console.error('Error updating stage:', error);
    }
  };

  const handleAssignTechnician = async (requestId, technicianId) => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      await axios.patch(`http://localhost:5000/api/requests/${requestId}/assign`, {
        technician_id: technicianId,
        user_id: user.user_id
      });
      fetchData();
    } catch (error) {
      console.error('Error assigning technician:', error);
    }
  };

  const handleCreateRequest = async (requestData) => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      const response = await axios.post('http://localhost:5000/api/requests', {
        ...requestData,
        created_by: user.user_id
      });
      
      if (response.data) {
        fetchData();
        alert('✅ Request created successfully!');
        return true;
      }
    } catch (error) {
      console.error('Error creating request:', error);
      alert('❌ Error creating request: ' + (error.response?.data?.error || error.message));
      return false;
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (activeTab === 'users') {
    return <UsersPage />;
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>📊 Maintenance Dashboard</h2>
        <div className="header-actions">
          <button className="btn-primary" onClick={() => setShowNewModal(true)}>
            + New Maintenance Request
          </button>
          <button className="btn-secondary" onClick={fetchData}>
            🔄 Refresh
          </button>
          <button className="btn-info" onClick={() => setActiveTab('users')}>
            👥 Manage Users
          </button>
        </div>
      </div>

      <StatsBar stats={stats} />

      <div className="technician-reference">
        <h3>👨‍🔧 Available Technicians (Click to view details)</h3>
        <div className="tech-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '10px' }}>
          {technicians.map(tech => (
            <div key={tech.user_id} className="tech-item" 
                 onClick={() => {
                   navigator.clipboard.writeText(tech.user_id);
                   alert(`Technician ID ${tech.user_id} copied to clipboard!\n\nName: ${tech.name}\nEmail: ${tech.email}\nRole: ${tech.role}`);
                 }}
                 style={{
                   display: 'flex',
                   alignItems: 'center',
                   gap: '10px',
                   padding: '10px 15px',
                   background: '#f7fafc',
                   borderRadius: '8px',
                   cursor: 'pointer',
                   transition: 'all 0.3s ease'
                 }}>
              <img 
                src={tech.avatar_url || `https://i.pravatar.cc/150?img=${tech.user_id}`} 
                alt={tech.name} 
                style={{ width: '40px', height: '40px', borderRadius: '50%' }}
              />
              <div>
                <div style={{ fontWeight: '600', color: '#667eea' }}>ID: {tech.user_id}</div>
                <div style={{ fontSize: '14px', color: '#4a5568' }}>{tech.name}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: '30px' }}>
        <KanbanBoard
          requests={requests}
          technicians={technicians}
          onUpdateStage={handleUpdateStage}
          onAssignTechnician={handleAssignTechnician}
        />
      </div>

      {showNewModal && (
        <NewRequestModal
          onClose={() => setShowNewModal(false)}
          onCreate={handleCreateRequest}
          technicians={technicians}
        />
      )}
    </div>
  );
}

export default Dashboard;