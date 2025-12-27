import React, { useState, useEffect } from 'react';
import axios from 'axios';

function PreventiveMaintenance() {
  const [view, setView] = useState('calendar');
  const [preventiveRequests, setPreventiveRequests] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [teams, setTeams] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [formData, setFormData] = useState({
    subject: '',
    equipment_id: '',
    team_id: '',
    assigned_to: '',
    scheduled_date: '',
    notes: '',
    created_by: 1
  });

  useEffect(() => {
    fetchPreventiveData();
  }, []);

  const fetchPreventiveData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

      const [reqRes, eqRes, teamRes, techRes, schedRes] = await Promise.all([
        axios.get('http://localhost:5000/preventive-requests'),
        axios.get('http://localhost:5000/api/equipment'),
        axios.get('http://localhost:5000/api/teams'),
        axios.get('http://localhost:5000/api/users/technicians'),
        axios.get('http://localhost:5000/maintenance-schedules')
      ]);

      setPreventiveRequests(reqRes.data);
      setEquipment(eqRes.data.data || eqRes.data);
      setTeams(teamRes.data.data || teamRes.data);
      setTechnicians(techRes.data.data || techRes.data);
      setSchedules(schedRes.data);
    } catch (error) {
      console.error('Error fetching preventive data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateScheduledMaintenance = async () => {
 if (!window.confirm('Generate preventive maintenance requests for all scheduled equipment?')) return;

    
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/generate-scheduled-maintenance', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('✅ Scheduled maintenance requests generated!');
      fetchPreventiveData();
    } catch (error) {
      alert('❌ Failed to generate requests');
    }
  };

  const handleCreatePreventiveRequest = async () => {
    if (!formData.subject || !formData.equipment_id || !formData.scheduled_date) {
      alert('Please fill required fields');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/preventive-requests', formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      alert('✅ Preventive request created!');
      fetchPreventiveData();
      setView('calendar');
      resetForm();
    } catch (error) {
      alert('❌ Failed to create request');
    }
  };

  const getRequestsForDate = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    return preventiveRequests.filter(req => {
      const scheduledDate = new Date(req.scheduled_date).toISOString().split('T')[0];
      return scheduledDate === dateStr;
    });
  };

  const CalendarView = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    const monthName = currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' });

    const days = [];
    
    // Empty cells
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-empty-day"></div>);
    }

    // Days with requests
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dayRequests = getRequestsForDate(date);
      const isToday = new Date().toDateString() === date.toDateString();

      days.push(
        <div
          key={day}
          onClick={() => {
            setFormData({ ...formData, scheduled_date: date.toISOString().split('T')[0] });
            setView('create');
          }}
          className={`calendar-day ${isToday ? 'calendar-today' : ''}`}
        >
          <div className="calendar-day-header">
            <span>{day}</span>
            {dayRequests.length > 0 && (
              <span className="calendar-day-count">{dayRequests.length}</span>
            )}
          </div>
          <div className="calendar-requests">
            {dayRequests.slice(0, 3).map(req => (
              <div
                key={req.request_id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRequest(req);
                  setFormData({
                    subject: req.subject,
                    equipment_id: req.equipment_id,
                    team_id: req.team_id || '',
                    assigned_to: req.assigned_to || '',
                    scheduled_date: req.scheduled_date.split('T')[0],
                    notes: req.notes || '',
                    status: req.status
                  });
                  setView('edit');
                }}
                className={`calendar-request ${req.status === 'Completed' ? 'completed' : 'pending'}`}
              >
                {req.subject}
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="calendar-container">
        <div className="calendar-header">
          <h2>
            <span className="calendar-icon">📅</span>
            {monthName}
          </h2>
          <div className="calendar-controls">
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}>
              ◀
            </button>
            <button onClick={() => setCurrentMonth(new Date())}>
              Today
            </button>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}>
              ▶
            </button>
          </div>
        </div>
        
        <div className="calendar-weekdays">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="calendar-weekday">{day}</div>
          ))}
        </div>
        
        <div className="calendar-days">
          {days}
        </div>
      </div>
    );
  };

  const SchedulesView = () => (
    <div className="schedules-container">
      <div className="schedules-header">
        <h2>
          <span className="schedule-icon">⚙️</span>
          Maintenance Schedules
        </h2>
        <button onClick={generateScheduledMaintenance} className="btn-primary">
          Generate Requests
        </button>
      </div>
      
      <div className="schedules-list">
        {schedules.map(schedule => (
          <div key={schedule.id} className="schedule-card">
            <h3>{schedule.equipment_name}</h3>
            <p>SN: {schedule.serial_number}</p>
            
            <div className="schedule-info">
              <div className="info-item">
                <span className="info-label">Frequency:</span>
                <span className="info-value">Every {schedule.maintenance_frequency_days} days</span>
              </div>
              <div className="info-item">
                <span className="info-label">Next Maintenance:</span>
                <span className="info-value">
                  {new Date(schedule.next_maintenance_date).toLocaleDateString()}
                </span>
              </div>
              <div className="info-item">
                <span className="info-label">Team:</span>
                <span className="info-value">{schedule.team_name || 'Not assigned'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Technician:</span>
                <span className="info-value">{schedule.technician_name || 'Not assigned'}</span>
              </div>
            </div>
            
            {schedule.days_since_maintenance >= schedule.maintenance_frequency_days && (
              <div className="schedule-alert">
                ⚠️ Maintenance overdue by {schedule.days_since_maintenance - schedule.maintenance_frequency_days} days
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const RequestForm = () => (
    <div className="request-form-container">
      <h2>{selectedRequest ? 'Edit Request' : 'Create Preventive Request'}</h2>
      
      <div className="form-group">
        <label>Subject *</label>
        <input
          type="text"
          value={formData.subject}
          onChange={(e) => setFormData({...formData, subject: e.target.value})}
          placeholder="e.g., Monthly maintenance"
        />
      </div>
      
      <div className="form-row">
        <div className="form-group">
          <label>Equipment *</label>
          <select
            value={formData.equipment_id}
            onChange={(e) => {
              const eq = equipment.find(e => e.equipment_id === e.target.value || e.id === e.target.value);
              setFormData({
                ...formData,
                equipment_id: e.target.value,
                team_id: eq?.team_id || '',
                assigned_to: eq?.assigned_to_user_id || ''
              });
            }}
          >
            <option value="">Select equipment</option>
            {equipment.map(eq => (
              <option key={eq.equipment_id || eq.id} value={eq.equipment_id || eq.id}>
                {eq.equipment_name || eq.name} - {eq.serial_number}
              </option>
            ))}
          </select>
        </div>
        
        <div className="form-group">
          <label>Team</label>
          <select
            value={formData.team_id}
            onChange={(e) => setFormData({...formData, team_id: e.target.value})}
          >
            <option value="">Select team</option>
            {teams.map(team => (
              <option key={team.team_id || team.id} value={team.team_id || team.id}>
                {team.team_name || team.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      
      <div className="form-row">
        <div className="form-group">
          <label>Technician</label>
          <select
            value={formData.assigned_to}
            onChange={(e) => setFormData({...formData, assigned_to: e.target.value})}
          >
            <option value="">Select technician</option>
            {technicians.map(tech => (
              <option key={tech.user_id || tech.id} value={tech.user_id || tech.id}>
                {tech.name} ({tech.role})
              </option>
            ))}
          </select>
        </div>
        
        <div className="form-group">
          <label>Scheduled Date *</label>
          <input
            type="date"
            value={formData.scheduled_date}
            onChange={(e) => setFormData({...formData, scheduled_date: e.target.value})}
          />
        </div>
      </div>
      
      <div className="form-group">
        <label>Notes</label>
        <textarea
          value={formData.notes}
          onChange={(e) => setFormData({...formData, notes: e.target.value})}
          rows="3"
        />
      </div>
      
      <div className="form-actions">
        <button onClick={handleCreatePreventiveRequest} className="btn-primary">
          {selectedRequest ? 'Update Request' : 'Create Request'}
        </button>
        <button onClick={() => { setView('calendar'); resetForm(); }} className="btn-secondary">
          Cancel
        </button>
      </div>
    </div>
  );

  const resetForm = () => {
    setFormData({
      subject: '',
      equipment_id: '',
      team_id: '',
      assigned_to: '',
      scheduled_date: '',
      notes: '',
      created_by: 1
    });
    setSelectedRequest(null);
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading preventive maintenance...</p>
      </div>
    );
  }

  return (
    <div className="preventive-page">
      <div className="page-header">
        <h1>🛠️ Preventive Maintenance</h1>
        <div className="view-tabs">
          <button
            className={view === 'calendar' ? 'active' : ''}
            onClick={() => setView('calendar')}
          >
            📅 Calendar
          </button>
          <button
            className={view === 'schedules' ? 'active' : ''}
            onClick={() => setView('schedules')}
          >
            ⚙️ Schedules
          </button>
          <button
            className={view === 'create' ? 'active' : ''}
            onClick={() => { setView('create'); resetForm(); }}
          >
            ➕ New Request
          </button>
        </div>
      </div>

      <div className="preventive-stats">
        <div className="stat-card">
          <div className="stat-label">Total Requests</div>
          <div className="stat-value">{preventiveRequests.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Progress</div>
          <div className="stat-value">
            {preventiveRequests.filter(r => r.status === 'In Progress' || r.status === 'in_progress').length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed</div>
          <div className="stat-value">
            {preventiveRequests.filter(r => r.status === 'Completed' || r.status === 'completed').length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Scheduled Equipment</div>
          <div className="stat-value">{schedules.length}</div>
        </div>
      </div>

      {view === 'calendar' && <CalendarView />}
      {view === 'schedules' && <SchedulesView />}
      {(view === 'create' || view === 'edit') && <RequestForm />}
    </div>
  );
}

export default PreventiveMaintenance;