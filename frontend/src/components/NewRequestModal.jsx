import React, { useState, useEffect } from 'react';
import axios from 'axios';

function NewRequestModal({ onClose, onCreate, technicians }) {
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    equipment_id: '',
    priority: 'medium',
    scheduled_date: new Date().toISOString().split('T')[0]
  });
  const [equipmentList, setEquipmentList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchEquipment();
  }, []);

  const fetchEquipment = async () => {
    try {
      const token = localStorage.getItem('token');
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      const response = await axios.get('/api/equipment/simple/list');
      setEquipmentList(response.data);
    } catch (error) {
      console.error('Error fetching equipment:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const success = await onCreate(formData);
      if (success) {
        onClose();
      }
    } catch (error) {
      console.error('Error creating request:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedEquipment = equipmentList.find(e => e.equipment_id === formData.equipment_id);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🛠️ Create Maintenance Request</h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Select Equipment *</label>
            <select
              name="equipment_id"
              value={formData.equipment_id}
              onChange={handleChange}
              required
            >
              <option value="">-- Select Equipment --</option>
              {equipmentList.map(equipment => (
                <option key={equipment.equipment_id} value={equipment.equipment_id}>
                  {equipment.equipment_name} 
                  {equipment.category ? ` (${equipment.category})` : ''}
                  {equipment.department ? ` - ${equipment.department}` : ''}
                </option>
              ))}
            </select>
            
            {selectedEquipment && (
              <div className="equipment-info">
                <small>
                  📍 {selectedEquipment.department} | 🏷️ {selectedEquipment.category}
                </small>
              </div>
            )}
          </div>
          
          <div className="form-group">
            <label>Subject *</label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              placeholder="e.g., Oil Leaking, No Power, Screen Broken"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Detailed description of the issue..."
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
          
          <div className="form-note">
            <small>
              💡 <strong>Auto-fill Feature:</strong> System will automatically:<br/>
              1. Detect equipment category<br/>
              2. Assign to correct maintenance team<br/>
              3. Find available technician from the team
            </small>
          </div>
          
          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NewRequestModal;