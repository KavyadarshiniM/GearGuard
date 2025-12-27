const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'gear_guard_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Initialize Database with Sample Data
async function initializeDatabase() {
    try {
        const connection = await pool.getConnection();
        
        // Create tables if they don't exist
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

        await connection.query(`
            CREATE TABLE IF NOT EXISTS maintenance_teams (
                team_id INT PRIMARY KEY AUTO_INCREMENT,
                team_name VARCHAR(100) NOT NULL,
                specialty VARCHAR(100),
                description TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await connection.query(`
            CREATE TABLE IF NOT EXISTS equipment (
                equipment_id INT PRIMARY KEY AUTO_INCREMENT,
                equipment_name VARCHAR(200) NOT NULL,
                serial_number VARCHAR(100) UNIQUE,
                category VARCHAR(50),
                department VARCHAR(100),
                assigned_to_user_id INT,
                team_id INT,
                location VARCHAR(255),
                purchase_date DATE,
                warranty_expiry DATE,
                status ENUM('active', 'inactive', 'under_maintenance', 'scrapped') DEFAULT 'active'
            )
        `);

        await connection.query(`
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
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Check if demo users exist
        const [users] = await connection.query('SELECT COUNT(*) as count FROM users');
        if (users[0].count === 0) {
            // Create demo users with hashed passwords
            const demoUsers = [
                {
                    name: 'Admin User',
                    email: 'admin@gear.com',
                    password: 'admin123',
                    role: 'admin',
                    avatar_url: 'https://i.pravatar.cc/150?img=1'
                },
                {
                    name: 'John Technician',
                    email: 'john@gear.com',
                    password: 'tech123',
                    role: 'technician',
                    avatar_url: 'https://i.pravatar.cc/150?img=2'
                },
                {
                    name: 'Sarah Manager',
                    email: 'sarah@gear.com',
                    password: 'manager123',
                    role: 'manager',
                    avatar_url: 'https://i.pravatar.cc/150?img=3'
                },
                {
                    name: 'Mike Electrician',
                    email: 'mike@gear.com',
                    password: 'electric123',
                    role: 'technician',
                    avatar_url: 'https://i.pravatar.cc/150?img=4'
                }
            ];

            for (const user of demoUsers) {
                const passwordHash = await bcrypt.hash(user.password, 10);
                await connection.query(
                    'INSERT INTO users (name, email, password_hash, role, avatar_url) VALUES (?, ?, ?, ?, ?)',
                    [user.name, user.email, passwordHash, user.role, user.avatar_url]
                );
            }
            console.log('✅ Demo users created');
        }

        // Check if teams exist
        const [teams] = await connection.query('SELECT COUNT(*) as count FROM maintenance_teams');
        if (teams[0].count === 0) {
            await connection.query(`
                INSERT INTO maintenance_teams (team_name, specialty) VALUES
                ('Mechanical Team', 'Machinery repairs'),
                ('Electrical Team', 'Electrical systems'),
                ('IT Support Team', 'Computers and software'),
                ('General Maintenance', 'General repairs')
            `);
            console.log('✅ Demo teams created');
        }

        // Check if equipment exists
        const [equipment] = await connection.query('SELECT COUNT(*) as count FROM equipment');
        if (equipment[0].count === 0) {
            await connection.query(`
                INSERT INTO equipment (equipment_name, serial_number, category, department, team_id, location) VALUES
                ('CNC Machine', 'CNC-001', 'Production', 'Manufacturing', 1, 'Factory Floor A'),
                ('Industrial Printer', 'PRINT-002', 'Office', 'Administration', 3, 'Office Room 101'),
                ('Electric Motor', 'MOTOR-003', 'Electrical', 'Production', 2, 'Power Room'),
                ('Server Rack', 'SERVER-004', 'IT', 'IT Department', 3, 'Server Room'),
                ('Forklift', 'FORK-005', 'Vehicle', 'Warehouse', 1, 'Warehouse Bay 3'),
                ('Laptop Dell', 'LAPTOP-006', 'Computer', 'Sales', 3, 'Sales Department')
            `);
            console.log('✅ Demo equipment created');
        }

        connection.release();
        console.log('✅ Database initialized successfully');
    } catch (error) {
        console.error('❌ Database initialization failed:', error);
    }
}

// Initialize database on startup
initializeDatabase();

// ==============================
// AUTHENTICATION ROUTES
// ==============================

// REGISTER (Signup) endpoint
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name, email and password are required' 
            });
        }

        // Check if user already exists
        const [existingUsers] = await pool.query(
            'SELECT * FROM users WHERE email = ?', 
            [email]
        );
        
        if (existingUsers.length > 0) {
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
            'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
            [name, email, passwordHash, role || 'employee']
        );

        // Get the created user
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

// LOGIN endpoint
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Email and password are required' 
            });
        }

        // Find user
        const [users] = await pool.query(
            'SELECT * FROM users WHERE email = ?', 
            [email]
        );
        
        if (users.length === 0) {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid email or password' 
            });
        }

        const user = users[0];

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!validPassword) {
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

// LOGOUT endpoint
app.post('/api/auth/logout', (req, res) => {
    res.json({ 
        success: true, 
        message: 'Logout successful' 
    });
});

// ==============================
// USERS API
// ==============================

// Get all users
app.get('/api/users', async (req, res) => {
    try {
        const [users] = await pool.query(
            'SELECT user_id, name, email, role, avatar_url, is_active, created_at FROM users'
        );
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Create user
app.post('/api/users', async (req, res) => {
    try {
        const { name, email, password, role, avatar_url } = req.body;
        
        const passwordHash = await bcrypt.hash(password || 'password123', 10);
        
        const [result] = await pool.query(
            'INSERT INTO users (name, email, password_hash, role, avatar_url) VALUES (?, ?, ?, ?, ?)',
            [name, email, passwordHash, role || 'employee', avatar_url || `https://i.pravatar.cc/150?img=${Math.floor(Math.random() * 70)}`]
        );
        
        res.status(201).json({ 
            success: true, 
            message: 'User created',
            user_id: result.insertId 
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==============================
// TEAMS API
// ==============================

app.get('/api/teams', async (req, res) => {
    try {
        const [teams] = await pool.query('SELECT * FROM maintenance_teams');
        res.json({ success: true, data: teams });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==============================
// EQUIPMENT API
// ==============================

app.get('/api/equipment/simple/list', async (req, res) => {
    try {
        const [equipment] = await pool.query(`
            SELECT equipment_id, equipment_name, category, department, team_id 
            FROM equipment 
            WHERE status = 'active'
        `);
        res.json({ success: true, data: equipment });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==============================
// REQUESTS API
// ==============================

app.get('/api/requests/kanban', async (req, res) => {
    try {
        const [requests] = await pool.query(`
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
        res.json({ success: true, data: requests });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/requests', async (req, res) => {
    try {
        const { subject, description, equipment_id, priority, scheduled_date, created_by } = req.body;
        
        // Get equipment details
        const [equipment] = await pool.query(
            'SELECT category, team_id FROM equipment WHERE equipment_id = ?',
            [equipment_id]
        );
        
        if (equipment.length === 0) {
            return res.status(404).json({ success: false, message: 'Equipment not found' });
        }
        
        const { category, team_id } = equipment[0];
        
        // Create request
        const [result] = await pool.query(
            `INSERT INTO corrective_requests 
            (subject, description, equipment_id, equipment_category, team_id, priority, scheduled_date, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [subject, description, equipment_id, category, team_id, priority, scheduled_date, created_by || 1]
        );
        
        res.status(201).json({ 
            success: true, 
            message: 'Request created',
            request_id: result.insertId 
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==============================
// DASHBOARD STATS
// ==============================

app.get('/api/dashboard/stats', async (req, res) => {
    try {
        const [stats] = await pool.query(`
            SELECT 
                COUNT(CASE WHEN stage = 'new' THEN 1 END) as new_requests,
                COUNT(CASE WHEN stage = 'in_progress' THEN 1 END) as in_progress,
                COUNT(CASE WHEN stage = 'repaired' THEN 1 END) as repaired,
                COUNT(CASE WHEN stage = 'scrap' THEN 1 END) as scrapped,
                COUNT(CASE WHEN scheduled_date < CURDATE() AND stage IN ('new', 'in_progress') THEN 1 END) as overdue,
                COUNT(DISTINCT equipment_id) as total_equipment
            FROM corrective_requests
        `);
        res.json({ success: true, data: stats[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ==============================
// START SERVER
// ==============================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`🔗 API Endpoints:`);
    console.log(`   POST /api/auth/register  - User registration`);
    console.log(`   POST /api/auth/login     - User login`);
    console.log(`   GET  /api/users         - Get all users`);
    console.log(`   POST /api/requests      - Create maintenance request`);
});