// controllers/equipmentController.js
const db = require('../config/database');

class EquipmentController {
  // Get all equipment with filters
  async getAllEquipment(req, res) {
    try {
      const { department_id, assigned_to, category_id, search } = req.query;
      
      let query = `
        SELECT 
          e.*,
          ec.name as category_name,
          d.name as department_name,
          emp.name as assigned_to_name,
          mt.name as maintenance_team_name,
          tech.name as default_technician_name,
          (SELECT COUNT(*) FROM maintenance_requests mr 
           WHERE mr.equipment_id = e.id 
           AND mr.status = 'open') as open_requests_count
        FROM equipment e
        LEFT JOIN equipment_categories ec ON e.category_id = ec.id
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN employees emp ON e.assigned_to = emp.id
        LEFT JOIN maintenance_teams mt ON e.maintenance_team_id = mt.id
        LEFT JOIN employees tech ON e.default_technician_id = tech.id
        WHERE e.is_scrapped = FALSE
      `;
      
      const params = [];
      
      if (department_id) {
        query += ' AND e.department_id = ?';
        params.push(department_id);
      }
      
      if (assigned_to) {
        query += ' AND e.assigned_to = ?';
        params.push(assigned_to);
      }
      
      if (category_id) {
        query += ' AND e.category_id = ?';
        params.push(category_id);
      }
      
      if (search) {
        query += ' AND (e.name LIKE ? OR e.serial_number LIKE ? OR e.location LIKE ?)';
        const searchParam = `%${search}%`;
        params.push(searchParam, searchParam, searchParam);
      }
      
      query += ' ORDER BY e.created_at DESC';
      
      const [equipment] = await db.query(query, params);
      
      res.json({
        success: true,
        data: equipment
      });
    } catch (error) {
      console.error('Error fetching equipment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch equipment',
        error: error.message
      });
    }
  }

  // Get single equipment by ID
  async getEquipmentById(req, res) {
    try {
      const { id } = req.params;
      
      const query = `
        SELECT 
          e.*,
          ec.name as category_name,
          d.name as department_name,
          d.code as department_code,
          emp.name as assigned_to_name,
          emp.email as assigned_to_email,
          mt.name as maintenance_team_name,
          tech.name as default_technician_name,
          tech.email as default_technician_email,
          (SELECT COUNT(*) FROM maintenance_requests mr 
           WHERE mr.equipment_id = e.id 
           AND mr.status = 'open') as open_requests_count
        FROM equipment e
        LEFT JOIN equipment_categories ec ON e.category_id = ec.id
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN employees emp ON e.assigned_to = emp.id
        LEFT JOIN maintenance_teams mt ON e.maintenance_team_id = mt.id
        LEFT JOIN employees tech ON e.default_technician_id = tech.id
        WHERE e.id = ?
      `;
      
      const [equipment] = await db.query(query, [id]);
      
      if (equipment.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Equipment not found'
        });
      }
      
      res.json({
        success: true,
        data: equipment[0]
      });
    } catch (error) {
      console.error('Error fetching equipment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch equipment',
        error: error.message
      });
    }
  }

  // Create new equipment
  async createEquipment(req, res) {
    try {
      const {
        name,
        serial_number,
        category_id,
        department_id,
        assigned_to,
        purchase_date,
        warranty_expiry,
        location,
        maintenance_team_id,
        default_technician_id
      } = req.body;

      // Validation
      if (!name || !serial_number || !category_id) {
        return res.status(400).json({
          success: false,
          message: 'Name, serial number, and category are required'
        });
      }

      // Check if serial number already exists
      const [existing] = await db.query(
        'SELECT id FROM equipment WHERE serial_number = ?',
        [serial_number]
      );

      if (existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Serial number already exists'
        });
      }

      const query = `
        INSERT INTO equipment (
          name, serial_number, category_id, department_id, assigned_to,
          purchase_date, warranty_expiry, location, maintenance_team_id, 
          default_technician_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const [result] = await db.query(query, [
        name,
        serial_number,
        category_id || null,
        department_id || null,
        assigned_to || null,
        purchase_date || null,
        warranty_expiry || null,
        location || null,
        maintenance_team_id || null,
        default_technician_id || null
      ]);

      res.status(201).json({
        success: true,
        message: 'Equipment created successfully',
        data: { id: result.insertId }
      });
    } catch (error) {
      console.error('Error creating equipment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create equipment',
        error: error.message
      });
    }
  }

  // Update equipment
  async updateEquipment(req, res) {
    try {
      const { id } = req.params;
      const {
        name,
        serial_number,
        category_id,
        department_id,
        assigned_to,
        purchase_date,
        warranty_expiry,
        location,
        maintenance_team_id,
        default_technician_id
      } = req.body;

      // Check if equipment exists
      const [existing] = await db.query(
        'SELECT id FROM equipment WHERE id = ?',
        [id]
      );

      if (existing.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Equipment not found'
        });
      }

      // Check if serial number is being changed and if it already exists
      if (serial_number) {
        const [duplicate] = await db.query(
          'SELECT id FROM equipment WHERE serial_number = ? AND id != ?',
          [serial_number, id]
        );

        if (duplicate.length > 0) {
          return res.status(409).json({
            success: false,
            message: 'Serial number already exists'
          });
        }
      }

      const query = `
        UPDATE equipment 
        SET 
          name = COALESCE(?, name),
          serial_number = COALESCE(?, serial_number),
          category_id = ?,
          department_id = ?,
          assigned_to = ?,
          purchase_date = ?,
          warranty_expiry = ?,
          location = ?,
          maintenance_team_id = ?,
          default_technician_id = ?
        WHERE id = ?
      `;

      await db.query(query, [
        name,
        serial_number,
        category_id,
        department_id,
        assigned_to,
        purchase_date,
        warranty_expiry,
        location,
        maintenance_team_id,
        default_technician_id,
        id
      ]);

      res.json({
        success: true,
        message: 'Equipment updated successfully'
      });
    } catch (error) {
      console.error('Error updating equipment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update equipment',
        error: error.message
      });
    }
  }

  // Delete equipment
  async deleteEquipment(req, res) {
    try {
      const { id } = req.params;

      // Check if equipment has open maintenance requests
      const [openRequests] = await db.query(
        'SELECT COUNT(*) as count FROM maintenance_requests WHERE equipment_id = ? AND status = "open"',
        [id]
      );

      if (openRequests[0].count > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete equipment with open maintenance requests'
        });
      }

      const [result] = await db.query('DELETE FROM equipment WHERE id = ?', [id]);

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: 'Equipment not found'
        });
      }

      res.json({
        success: true,
        message: 'Equipment deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting equipment:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete equipment',
        error: error.message
      });
    }
  }

  // Get maintenance requests for specific equipment
  async getEquipmentRequests(req, res) {
    try {
      const { id } = req.params;

      const query = `
        SELECT 
          mr.*,
          e.name as equipment_name,
          e.serial_number,
          mt.name as team_name,
          emp.name as assigned_to_name,
          creator.name as created_by_name
        FROM maintenance_requests mr
        LEFT JOIN equipment e ON mr.equipment_id = e.id
        LEFT JOIN maintenance_teams mt ON mr.maintenance_team_id = mt.id
        LEFT JOIN employees emp ON mr.assigned_to = emp.id
        LEFT JOIN employees creator ON mr.created_by = creator.id
        WHERE mr.equipment_id = ?
        ORDER BY mr.created_at DESC
      `;

      const [requests] = await db.query(query, [id]);

      res.json({
        success: true,
        data: requests
      });
    } catch (error) {
      console.error('Error fetching equipment requests:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch maintenance requests',
        error: error.message
      });
    }
  }

  // Get filter options (departments, categories, employees)
  async getFilterOptions(req, res) {
    try {
      const [departments] = await db.query(
        'SELECT id, name, code FROM departments ORDER BY name'
      );
      
      const [categories] = await db.query(
        'SELECT id, name FROM equipment_categories ORDER BY name'
      );
      
      const [employees] = await db.query(
        'SELECT id, name, email FROM employees WHERE is_active = TRUE ORDER BY name'
      );
      
      const [teams] = await db.query(
        'SELECT id, name FROM maintenance_teams ORDER BY name'
      );

      res.json({
        success: true,
        data: {
          departments,
          categories,
          employees,
          teams
        }
      });
    } catch (error) {
      console.error('Error fetching filter options:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch filter options',
        error: error.message
      });
    }
  }
}

module.exports = new EquipmentController();