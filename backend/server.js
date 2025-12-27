const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(express.json());

// Database connection pool
const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'harshini@123',
  database: 'gear_guard_db',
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

// Initialize Database
async function initializeDatabase() {
  try {
    const connection = await pool.getConnection();
    
    // Create users table if not exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        user_id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255),
        role ENUM('admin', 'manager', 'technician', 'employee') DEFAULT 'employee',
        avatar_url VARCHAR(255) DEFAULT 'https://i.pravatar.cc/300',
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Check if admin user exists
    const [users] = await connection.query("SELECT * FROM users WHERE email = 'admin@gear.com'");
    
    if (users.length === 0) {
      // Create admin user with hashed password
      const passwordHash = await bcrypt.hash('admin123', 10);
      await connection.query(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
        ['Admin User', 'admin@gear.com', passwordHash, 'admin']
      );
      console.log('✓ Admin user created: admin@gear.com / admin123');
    }

    connection.release();
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

// Initialize database
initializeDatabase();

// ============================================
// AUTHENTICATION ENDPOINTS (FIXED)
// ============================================

// REGISTER endpoint
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    
    console.log('Registration attempt:', { name, email, role });
    
    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Name, email and password are required' 
      });
    }

    // Check if user exists
    const [existing] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'User already exists with this email' 
      });
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, role, avatar_url) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, role || 'employee', `https://i.pravatar.cc/150?img=${Date.now() % 70}`]
    );

    // Get created user without password
    const [newUser] = await pool.query(
      'SELECT user_id, name, email, role, avatar_url FROM users WHERE user_id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: newUser[0]
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Registration failed', 
      error: error.message 
    });
  }
});

// LOGIN endpoint (FIXED bcrypt error)
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    console.log('Login attempt:', { email });
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      });
    }

    // Find user
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    
    if (users.length === 0) {
      console.log('User not found:', email);
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    const user = users[0];
    console.log('User found:', { id: user.user_id, name: user.name, hasPasswordHash: !!user.password_hash });

    // Check if password_hash exists
    if (!user.password_hash) {
      console.log('No password hash for user:', user.email);
      return res.status(401).json({ 
        success: false, 
        message: 'Account setup incomplete. Please contact administrator.' 
      });
    }

    // Verify password using bcrypt
    const validPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!validPassword) {
      console.log('Invalid password for user:', user.email);
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Remove password hash from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful!',
      user: userWithoutPassword
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Login failed', 
      error: error.message 
    });
  }
});

// ============================================
// SIMPLIFIED BACKEND WITHOUT CRON (For Now)
// ============================================

// GET all users
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, name, email, role, avatar_url, is_active, created_at FROM users'
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET technicians
app.get('/api/users/technicians', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT user_id, name, email, role, avatar_url 
      FROM users 
      WHERE role IN ('technician', 'manager')
      ORDER BY name
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET equipment
app.get('/api/equipment', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT * FROM equipment WHERE status = 'active'
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET equipment for dropdown
app.get('/api/equipment/simple/list', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT equipment_id, equipment_name, category, department, team_id 
      FROM equipment 
      WHERE status = 'active'
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET teams
app.get('/api/teams', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM maintenance_teams');
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// REQUESTS ENDPOINTS
// ============================================

// Get all requests for kanban
app.get('/api/requests/kanban', async (req, res) => {
  try {
    // First check if tables exist
    const [tables] = await pool.query(`
      SHOW TABLES LIKE 'corrective_requests'
    `);
    
    if (tables.length === 0) {
      // Create table if it doesn't exist
      await pool.query(`
        CREATE TABLE IF NOT EXISTS corrective_requests (
          request_id INT PRIMARY KEY AUTO_INCREMENT,
          request_number VARCHAR(50) UNIQUE DEFAULT (CONCAT('CR-', DATE_FORMAT(NOW(), '%Y%m%d-'), LPAD(FLOOR(RAND()*10000), 4, '0'))),
          subject VARCHAR(255) NOT NULL,
          description TEXT,
          equipment_id INT,
          equipment_category VARCHAR(50),
          team_id INT,
          priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
          stage ENUM('new', 'in_progress', 'repaired', 'scrap') DEFAULT 'new',
          scheduled_date DATE NOT NULL,
          duration_hours DECIMAL(5,2),
          assigned_technician_id INT,
          created_by INT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          type ENUM('corrective', 'preventive') DEFAULT 'corrective'
        )
      `);
      
      // Insert sample data
      await pool.query(`
        INSERT INTO corrective_requests 
        (subject, description, equipment_id, equipment_category, team_id, priority, stage, scheduled_date, created_by) 
        VALUES 
        ('Oil Leaking', 'Hydraulic oil leak detected', 1, 'Production', 1, 'high', 'new', CURDATE(), 1),
        ('No Power', 'Server not powering on', 4, 'IT', 3, 'critical', 'in_progress', CURDATE(), 1),
        ('Screen Flickering', 'Monitor flickering issue', 6, 'Computer', 3, 'medium', 'repaired', DATE_SUB(CURDATE(), INTERVAL 2 DAY), 1)
      `);
    }

    const [rows] = await pool.query(`
      SELECT 
        cr.*,
        e.equipment_name,
        mt.team_name,
        u.name as technician_name,
        u.avatar_url as technician_avatar
      FROM corrective_requests cr
      LEFT JOIN equipment e ON cr.equipment_id = e.equipment_id
      LEFT JOIN maintenance_teams mt ON cr.team_id = mt.team_id
      LEFT JOIN users u ON cr.assigned_technician_id = u.user_id
      ORDER BY cr.priority DESC, cr.scheduled_date
    `);
    
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error fetching requests:', error);
    res.json({ success: true, data: [] }); // Return empty array instead of error
  }
});

// Create request
app.post('/api/requests', async (req, res) => {
  try {
    const { subject, description, equipment_id, priority, scheduled_date, created_by } = req.body;
    
    // Create request directly
    const [result] = await pool.query(`
      INSERT INTO corrective_requests 
      (subject, description, equipment_id, priority, scheduled_date, created_by) 
      VALUES (?, ?, ?, ?, ?, ?)
    `, [subject, description, equipment_id, priority, scheduled_date, created_by || 1]);
    
    res.status(201).json({ 
      success: true, 
      message: 'Request created successfully',
      request_id: result.insertId
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update request stage
app.patch('/api/requests/:id/stage', async (req, res) => {
  try {
    const { stage } = req.body;
    
    await pool.query(
      'UPDATE corrective_requests SET stage = ?, updated_at = NOW() WHERE request_id = ?',
      [stage, req.params.id]
    );
    
    res.json({ success: true, message: 'Stage updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// DASHBOARD STATS
// ============================================

app.get('/api/dashboard/stats', async (req, res) => {
  try {
    // Try to get stats, but handle if table doesn't exist
    try {
      const [stats] = await pool.query(`
        SELECT 
          COUNT(CASE WHEN stage = 'new' THEN 1 END) as new_requests,
          COUNT(CASE WHEN stage = 'in_progress' THEN 1 END) as in_progress,
          COUNT(CASE WHEN stage = 'repaired' THEN 1 END) as repaired,
          COUNT(CASE WHEN scheduled_date < CURDATE() AND stage IN ('new', 'in_progress') THEN 1 END) as overdue,
          (SELECT COUNT(*) FROM equipment WHERE status = 'active') as total_equipment,
          (SELECT COUNT(*) FROM users WHERE role = 'technician') as busy_technicians
        FROM corrective_requests
      `);
      
      res.json({ success: true, data: stats[0] || {
        new_requests: 0,
        in_progress: 0,
        repaired: 0,
        overdue: 0,
        total_equipment: 0,
        busy_technicians: 0
      }});
    } catch (statsError) {
      // If table doesn't exist, return default values
      res.json({ success: true, data: {
        new_requests: 0,
        in_progress: 0,
        repaired: 0,
        overdue: 0,
        total_equipment: 0,
        busy_technicians: 0
      }});
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// CREATE ADMIN SCRIPT (Manual endpoint)
// ============================================

app.post('/api/create-admin', async (req, res) => {
  try {
    const passwordHash = await bcrypt.hash('admin123', 10);
    
    // Check if admin exists
    const [existing] = await pool.query("SELECT * FROM users WHERE email = 'admin@gear.com'");
    
    if (existing.length > 0) {
      return res.json({ 
        success: true, 
        message: 'Admin already exists' 
      });
    }
    
    await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ['Admin User', 'admin@gear.com', passwordHash, 'admin']
    );
    
    res.json({ 
      success: true, 
      message: 'Admin user created: admin@gear.com / admin123' 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================
// SIMPLE PREVENTIVE ENDPOINTS (Without CRON)
// ============================================

app.get('/preventive-requests', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT * FROM corrective_requests WHERE type = 'preventive'
    `);
    res.json(rows);
  } catch (error) {
    res.json([]); // Return empty array
  }
});

app.get('/maintenance-schedules', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        e.equipment_id as id,
        e.equipment_name,
        e.serial_number,
        e.maintenance_frequency_days,
        e.last_maintenance_date,
        e.team_id as maintenance_team_id,
        e.assigned_to_user_id as default_technician_id,
        mt.team_name,
        u.name as technician_name,
        DATEDIFF(CURDATE(), COALESCE(e.last_maintenance_date, e.purchase_date)) as days_since_maintenance
      FROM equipment e
      LEFT JOIN maintenance_teams mt ON e.team_id = mt.team_id
      LEFT JOIN users u ON e.assigned_to_user_id = u.user_id
      WHERE e.status = 'active'
        AND e.maintenance_frequency_days IS NOT NULL
    `);
    res.json(rows);
  } catch (error) {
    res.json([]); // Return empty array
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'GearGuard API - Working!',
    endpoints: {
      'POST /api/auth/register': 'Register new user',
      'POST /api/auth/login': 'Login user',
      'POST /api/create-admin': 'Create admin user',
      'GET /api/users': 'Get all users',
      'GET /api/requests/kanban': 'Get requests for kanban',
      'GET /api/dashboard/stats': 'Get dashboard statistics'
    }
  });
});

// ============================================
// START SERVER
// ============================================
const PORT = 5000;
app.listen(PORT, () => {
  console.log('===========================================');
  console.log(`🚀 GearGuard Server running on port ${PORT}`);
  console.log(`📍 API URL: http://localhost:${PORT}`);
  console.log('===========================================');
  console.log('✅ To create admin user:');
  console.log('   POST http://localhost:5000/api/create-admin');
  console.log('   Username: admin@gear.com');
  console.log('   Password: admin123');
  console.log('===========================================');
});