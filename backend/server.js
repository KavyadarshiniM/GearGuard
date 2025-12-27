const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const cron = require('node-cron');

const app = express();
app.use(cors());
app.use(express.json());

// Database connection pool
const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'Kavya@2005',
  database: 'odoo',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection
pool.getConnection()
  .then(conn => {
    console.log('✓ Database connected successfully');
    conn.release();
  })
  .catch(err => {
    console.error('✗ Database connection failed:', err.message);
  });

// ============================================
// CRON JOB: Auto-generate Preventive Maintenance Requests
// ============================================

// Run every day at 1:00 AM to generate preventive maintenance requests
cron.schedule('0 1 * * *', async () => {
  console.log('🔄 Running CRON: Auto-generating preventive maintenance requests...');
  try {
    await generateScheduledMaintenanceRequests();
  } catch (error) {
    console.error('❌ CRON Error:', error);
  }
});

// Function to auto-generate preventive maintenance requests
async function generateScheduledMaintenanceRequests() {
  try {
    // Get all equipment with maintenance schedules
    const [equipment] = await pool.query(`
      SELECT 
        e.id,
        e.name,
        e.maintenance_team_id,
        e.default_technician_id,
        e.maintenance_frequency_days,
        e.last_maintenance_date
      FROM Equipment e
      WHERE e.status = 'Active'
        AND e.maintenance_frequency_days IS NOT NULL
        AND e.maintenance_frequency_days > 0
    `);

    let generatedCount = 0;
    const today = new Date();

    for (const eq of equipment) {
      // Calculate when next maintenance is due
      const lastMaintenance = eq.last_maintenance_date 
        ? new Date(eq.last_maintenance_date) 
        : new Date(today.getTime() - (eq.maintenance_frequency_days * 24 * 60 * 60 * 1000));
      
      const daysSinceLastMaintenance = Math.floor((today - lastMaintenance) / (1000 * 60 * 60 * 24));
      
      // If maintenance is due (or overdue)
      if (daysSinceLastMaintenance >= eq.maintenance_frequency_days) {
        // Check if a request already exists for this equipment in the next 7 days
        const scheduledDate = new Date(today);
        scheduledDate.setDate(scheduledDate.getDate() + 7); // Schedule 7 days ahead
        
        const [existingRequests] = await pool.query(`
          SELECT id FROM MaintenanceRequests
          WHERE equipment_id = ?
            AND type = 'Preventive'
            AND status IN ('New', 'In Progress')
            AND scheduled_date BETWEEN CURDATE() AND ?
        `, [eq.id, scheduledDate.toISOString().split('T')[0]]);

        if (existingRequests.length === 0) {
          // Create new preventive maintenance request
          const subject = `Scheduled Preventive Maintenance - ${eq.name}`;
          const notes = `Auto-generated preventive maintenance request based on ${eq.maintenance_frequency_days}-day schedule.`;
          
          await pool.query(`
            INSERT INTO MaintenanceRequests 
            (subject, type, equipment_id, team_id, assigned_to, scheduled_date, status, notes, created_by, created_at, updated_at)
            VALUES (?, 'Preventive', ?, ?, ?, ?, 'New', ?, 1, NOW(), NOW())
          `, [
            subject,
            eq.id,
            eq.maintenance_team_id,
            eq.default_technician_id,
            scheduledDate.toISOString().split('T')[0],
            notes
          ]);

          generatedCount++;
          console.log(`  ✓ Created request for: ${eq.name}`);
        }
      }
    }

    console.log(`✅ CRON Complete: Generated ${generatedCount} maintenance requests`);
  } catch (error) {
    console.error('Error generating maintenance requests:', error);
    throw error;
  }
}

// Manual trigger endpoint for testing CRON functionality
app.post('/api/generate-scheduled-maintenance', async (req, res) => {
  try {
    await generateScheduledMaintenanceRequests();
    res.json({ 
      success: true, 
      message: 'Scheduled maintenance requests generated successfully' 
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to generate maintenance requests',
      details: error.message 
    });
  }
});

// ============================================
// MAINTENANCE SCHEDULE ENDPOINTS
// ============================================

// GET /maintenance-schedules - Get all maintenance schedules
app.get('/maintenance-schedules', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        e.id,
        e.name as equipment_name,
        e.serial_number,
        e.maintenance_frequency_days,
        e.last_maintenance_date,
        e.maintenance_team_id,
        e.default_technician_id,
        mt.name as team_name,
        u.name as technician_name,
        DATEDIFF(CURDATE(), COALESCE(e.last_maintenance_date, e.purchase_date)) as days_since_maintenance,
        DATE_ADD(COALESCE(e.last_maintenance_date, e.purchase_date), INTERVAL e.maintenance_frequency_days DAY) as next_maintenance_date
      FROM Equipment e
      LEFT JOIN MaintenanceTeam mt ON e.maintenance_team_id = mt.id
      LEFT JOIN Users u ON e.default_technician_id = u.id
      WHERE e.status = 'Active'
        AND e.maintenance_frequency_days IS NOT NULL
      ORDER BY next_maintenance_date ASC
    `);
    
    console.log(`✓ Fetched ${rows.length} maintenance schedules`);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching schedules:', error);
    res.status(500).json({ 
      error: 'Failed to fetch maintenance schedules',
      details: error.message 
    });
  }
});

// POST /maintenance-schedules - Create/Update maintenance schedule
app.post('/maintenance-schedules', async (req, res) => {
  const { 
    equipment_id, 
    maintenance_frequency_days, 
    maintenance_team_id, 
    default_technician_id 
  } = req.body;
  
  try {
    await pool.query(`
      UPDATE Equipment 
      SET 
        maintenance_frequency_days = ?,
        maintenance_team_id = ?,
        default_technician_id = ?,
        updated_at = NOW()
      WHERE id = ?
    `, [
      maintenance_frequency_days,
      maintenance_team_id || null,
      default_technician_id || null,
      equipment_id
    ]);
    
    res.json({ 
      success: true, 
      message: 'Maintenance schedule updated successfully' 
    });
  } catch (error) {
    console.error('Error updating schedule:', error);
    res.status(500).json({ 
      error: 'Failed to update maintenance schedule',
      details: error.message 
    });
  }
});

// ============================================
// PREVENTIVE REQUEST ENDPOINTS
// ============================================

app.get('/', (req, res) => {
  res.json({ 
    message: 'GearGuard Preventive Maintenance API',
    version: '2.0.0',
    features: {
      'Auto-scheduling': 'CRON jobs run daily at 1:00 AM',
      'Manual trigger': 'POST /api/generate-scheduled-maintenance'
    },
    endpoints: {
      'GET /preventive-requests': 'Get all preventive requests',
      'POST /preventive-requests': 'Create manual preventive request',
      'PUT /preventive-requests/:id': 'Update request',
      'DELETE /preventive-requests/:id': 'Delete request',
      'GET /maintenance-schedules': 'Get equipment maintenance schedules',
      'POST /maintenance-schedules': 'Set maintenance schedule for equipment',
      'POST /api/generate-scheduled-maintenance': 'Manually trigger CRON job'
    }
  });
});

// GET all preventive requests
app.get('/preventive-requests', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        mr.id,
        mr.subject,
        mr.type,
        mr.equipment_id,
        mr.team_id,
        mr.assigned_to,
        mr.scheduled_date,
        mr.status,
        mr.duration_hours,
        mr.completed_at,
        mr.overdue,
        mr.notes,
        mr.created_by,
        mr.created_at,
        mr.updated_at,
        e.name as equipment_name,
        e.serial_number as equipment_serial,
        e.category as equipment_category,
        e.location as equipment_location,
        mt.name as team_name,
        u1.name as assigned_to_name,
        u1.email as assigned_to_email,
        u2.name as created_by_name
      FROM MaintenanceRequests mr
      LEFT JOIN Equipment e ON mr.equipment_id = e.id
      LEFT JOIN MaintenanceTeam mt ON mr.team_id = mt.id
      LEFT JOIN Users u1 ON mr.assigned_to = u1.id
      LEFT JOIN Users u2 ON mr.created_by = u2.id
      WHERE mr.type = 'Preventive'
      ORDER BY mr.scheduled_date DESC
    `);
    
    console.log(`✓ Fetched ${rows.length} preventive requests`);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching requests:', error);
    res.status(500).json({ 
      error: 'Failed to fetch requests',
      details: error.message 
    });
  }
});

// POST - Create manual preventive request
app.post('/preventive-requests', async (req, res) => {
  const { 
    subject, 
    equipment_id, 
    team_id, 
    assigned_to, 
    scheduled_date, 
    notes,
    created_by 
  } = req.body;
  
  if (!subject || !equipment_id || !scheduled_date) {
    return res.status(400).json({ 
      error: 'Missing required fields',
      required: ['subject', 'equipment_id', 'scheduled_date']
    });
  }
  
  try {
    const [result] = await pool.query(`
      INSERT INTO MaintenanceRequests 
      (subject, type, equipment_id, team_id, assigned_to, scheduled_date, status, notes, created_by, created_at, updated_at)
      VALUES (?, 'Preventive', ?, ?, ?, ?, 'New', ?, ?, NOW(), NOW())
    `, [
      subject, 
      equipment_id, 
      team_id || null, 
      assigned_to || null, 
      scheduled_date,
      notes || null,
      created_by || null
    ]);
    
    const [rows] = await pool.query(`
      SELECT 
        mr.*,
        e.name as equipment_name,
        mt.name as team_name,
        u1.name as assigned_to_name,
        u2.name as created_by_name
      FROM MaintenanceRequests mr
      LEFT JOIN Equipment e ON mr.equipment_id = e.id
      LEFT JOIN MaintenanceTeam mt ON mr.team_id = mt.id
      LEFT JOIN Users u1 ON mr.assigned_to = u1.id
      LEFT JOIN Users u2 ON mr.created_by = u2.id
      WHERE mr.id = ?
    `, [result.insertId]);
    
    console.log(`✓ Created manual request #${result.insertId}: ${subject}`);
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error('Error creating request:', error);
    res.status(500).json({ 
      error: 'Failed to create request',
      details: error.message 
    });
  }
});

// PUT - Update request
app.put('/preventive-requests/:id', async (req, res) => {
  const { 
    subject, equipment_id, team_id, assigned_to, 
    scheduled_date, status, duration_hours, 
    completed_at, overdue, notes
  } = req.body;
  
  try {
    const updates = [];
    const values = [];
    
    if (subject !== undefined) { updates.push('subject = ?'); values.push(subject); }
    if (equipment_id !== undefined) { updates.push('equipment_id = ?'); values.push(equipment_id); }
    if (team_id !== undefined) { updates.push('team_id = ?'); values.push(team_id || null); }
    if (assigned_to !== undefined) { updates.push('assigned_to = ?'); values.push(assigned_to || null); }
    if (scheduled_date !== undefined) { updates.push('scheduled_date = ?'); values.push(scheduled_date); }
    if (status !== undefined) { updates.push('status = ?'); values.push(status); }
    if (duration_hours !== undefined) { updates.push('duration_hours = ?'); values.push(duration_hours); }
    if (completed_at !== undefined) { updates.push('completed_at = ?'); values.push(completed_at); }
    if (overdue !== undefined) { updates.push('overdue = ?'); values.push(overdue); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes); }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    // If status is changed to Completed, update last_maintenance_date
    if (status === 'Completed') {
      const [request] = await pool.query('SELECT equipment_id FROM MaintenanceRequests WHERE id = ?', [req.params.id]);
      if (request.length > 0) {
        await pool.query('UPDATE Equipment SET last_maintenance_date = CURDATE() WHERE id = ?', [request[0].equipment_id]);
      }
    }
    
    updates.push('updated_at = NOW()');
    values.push(req.params.id);
    
    const [result] = await pool.query(`
      UPDATE MaintenanceRequests 
      SET ${updates.join(', ')}
      WHERE id = ? AND type = 'Preventive'
    `, values);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    const [rows] = await pool.query(`
      SELECT mr.*, e.name as equipment_name, mt.name as team_name,
             u1.name as assigned_to_name, u2.name as created_by_name
      FROM MaintenanceRequests mr
      LEFT JOIN Equipment e ON mr.equipment_id = e.id
      LEFT JOIN MaintenanceTeam mt ON mr.team_id = mt.id
      LEFT JOIN Users u1 ON mr.assigned_to = u1.id
      LEFT JOIN Users u2 ON mr.created_by = u2.id
      WHERE mr.id = ?
    `, [req.params.id]);
    
    console.log(`✓ Updated request #${req.params.id}`);
    res.json(rows[0]);
  } catch (error) {
    console.error('Error updating request:', error);
    res.status(500).json({ 
      error: 'Failed to update request',
      details: error.message 
    });
  }
});

// DELETE request
app.delete('/preventive-requests/:id', async (req, res) => {
  try {
    const [result] = await pool.query(`
      DELETE FROM MaintenanceRequests 
      WHERE id = ? AND type = 'Preventive'
    `, [req.params.id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    console.log(`✓ Deleted request #${req.params.id}`);
    res.json({ message: 'Request deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('Error deleting request:', error);
    res.status(500).json({ 
      error: 'Failed to delete request',
      details: error.message 
    });
  }
});

// GET equipment
app.get('/equipment', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        e.id, e.name, e.serial_number, e.category, e.department, 
        e.location, e.purchase_date, e.warranty_expiry, e.status,
        e.maintenance_team_id, e.default_technician_id,
        e.maintenance_frequency_days, e.last_maintenance_date,
        mt.name as maintenance_team_name,
        u.name as default_technician_name
      FROM Equipment e
      LEFT JOIN MaintenanceTeam mt ON e.maintenance_team_id = mt.id
      LEFT JOIN Users u ON e.default_technician_id = u.id
      WHERE e.status = 'Active'
      ORDER BY e.name
    `);
    console.log(`✓ Fetched ${rows.length} equipment items`);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching equipment:', error);
    res.status(500).json({ error: 'Failed to fetch equipment', details: error.message });
  }
});

// GET teams
app.get('/teams', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM MaintenanceTeam ORDER BY name');
    console.log(`✓ Fetched ${rows.length} teams`);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching teams:', error);
    res.status(500).json({ error: 'Failed to fetch teams', details: error.message });
  }
});

// GET users/technicians
app.get('/technicians', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, name, email, role, avatar_url
      FROM Users 
      WHERE role IN ('Technician', 'Manager')
      ORDER BY name
    `);
    console.log(`✓ Fetched ${rows.length} technicians`);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching technicians:', error);
    res.status(500).json({ error: 'Failed to fetch technicians', details: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('===========================================');
  console.log(`🚀 GearGuard Server running on port ${PORT}`);
  console.log(`📍 API URL: http://localhost:${PORT}`);
  console.log('⏰ CRON: Auto-scheduling enabled (daily 1:00 AM)');
  console.log('===========================================');
});