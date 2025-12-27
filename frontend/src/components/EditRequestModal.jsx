import React, { useState } from 'react';

function EditRequestModal({ request, onClose, onUpdate, technicians }) {
  const [formData, setFormData] = useState({
    subject: request.subject || '',
    description: request.description || '',
    priority: request.priority || 'medium',
    scheduled_date: request.scheduled_date || new Date().toISOString().split('T')[0],
    assigned_technician_id: request.technician_id || '',
    duration_hours: request.duration_hours || ''
  });

  const [loading, setLoading] = useState(false);
  const API_BASE = 'http://localhost:5000/api';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Update basic info
      const response = await fetch(`${API_BASE}/requests/${request.request_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const result = await response.json();
      
      if (response.ok) {
        alert('✅ Request updated successfully!');
        onUpdate();
        onClose();
      } else {
        alert('❌ Error: ' + result.error);
      }
    } catch (error) {
      alert('❌ Network error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this request?')) {
      try {
        const response = await fetch(`${API_BASE}/requests/${request.request_id}`, {
          method: 'DELETE'
        });
        
        if (response.ok) {
          alert('✅ Request deleted successfully!');
          onUpdate();
          onClose();
        }
      } catch (error) {
        alert('❌ Error deleting request: ' + error.message);
      }
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>✏️ Edit Request</h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Subject *</label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows="3"
            />
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Priority *</label>
              <select
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                required
              >
                <option value="low">🟢 Low</option>
                <option value="medium">🟡 Medium</option>
                <option value="high">🟠 High</option>
                <option value="critical">🔴 Critical</option>
              </select>
            </div>
            
            <div className="form-group">
              <label>Scheduled Date *</label>
              <input
                type="date"
                name="scheduled_date"
                value={formData.scheduled_date}
                onChange={handleChange}
                required
              />
            </div>
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Assign Technician</label>
              <select
                name="assigned_technician_id"
                value={formData.assigned_technician_id}
                onChange={handleChange}
              >
                <option value="">-- Select Technician --</option>
                {technicians.map(tech => (
                  <option key={tech.user_id} value={tech.user_id}>
                    {tech.name} (ID: {tech.user_id})
                  </option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label>Duration (hours)</label>
              <input
                type="number"
                name="duration_hours"
                value={formData.duration_hours}
                onChange={handleChange}
                step="0.5"
                min="0"
              />
            </div>
          </div>
          
          <div className="form-actions">
            <div className="left-actions">
              <button 
                type="button" 
                className="btn-danger"
                onClick={handleDelete}
              >
                🗑️ Delete
              </button>
            </div>
            <div className="right-actions">
              <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Updating...' : 'Update Request'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditRequestModal;