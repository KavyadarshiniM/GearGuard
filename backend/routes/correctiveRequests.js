const express = require('express');
const router = express.Router();

// GET Equipment List (For Dropdown)
router.get('/equipment', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query(`
            SELECT 
                e.equipment_id,
                e.equipment_name,
                e.category,
                e.department,
                t.team_name,
                t.team_id
            FROM equipment e
            LEFT JOIN maintenance_teams t ON e.default_team_id = t.team_id
            WHERE e.status = 'active'
            ORDER BY e.equipment_name
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// CREATE Request
router.post('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { 
            subject, 
            description, 
            equipment_id, 
            priority, 
            scheduled_date, 
            created_by 
        } = req.body;

        // Get Equipment with its default team
        const [equipment] = await db.query(`
            SELECT 
                e.default_team_id,
                e.equipment_name,
                t.team_name
            FROM equipment e
            LEFT JOIN maintenance_teams t ON e.default_team_id = t.team_id
            WHERE e.equipment_id = ?
        `, [equipment_id]);

        if (!equipment[0]) {
            return res.status(404).json({ error: 'Equipment not found' });
        }

        const team_id = equipment[0].default_team_id;
        
        // Get available technician
        const [technicians] = await db.query(`
            SELECT u.user_id 
            FROM users u
            JOIN team_members tm ON u.user_id = tm.user_id
            WHERE tm.team_id = ? 
            AND u.role = 'technician'
            LIMIT 1
        `, [team_id]);

        const assigned_technician_id = technicians[0]?.user_id || null;

        // Create request
        const [result] = await db.query(
            `INSERT INTO corrective_requests 
            (subject, description, equipment_id, team_id, 
             assigned_technician_id, priority, scheduled_date, created_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [subject, description, equipment_id, team_id, 
             assigned_technician_id, priority, scheduled_date, created_by || 2]
        );

        // Log history
        await db.query(
            `INSERT INTO request_history 
            (request_id, new_stage, changed_by, notes) 
            VALUES (?, 'new', ?, 'Request created')`,
            [result.insertId, created_by || 2]
        );

        res.status(201).json({ 
            message: 'Request created successfully',
            request_id: result.insertId,
            team_name: equipment[0].team_name
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET Kanban View
router.get('/kanban', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query(`
            SELECT 
                cr.request_id,
                cr.subject,
                cr.description,
                cr.priority,
                cr.stage,
                cr.scheduled_date,
                cr.created_at,
                cr.duration_hours,
                e.equipment_name,
                e.category as equipment_category,
                mt.team_name,
                mt.team_id,
                u.user_id as technician_id,
                u.name as technician_name,
                u.avatar_url as technician_avatar,
                CASE 
                    WHEN cr.scheduled_date < CURDATE() AND cr.stage IN ('new', 'in_progress')
                    THEN 1 
                    ELSE 0 
                END as is_overdue
            FROM corrective_requests cr
            LEFT JOIN equipment e ON cr.equipment_id = e.equipment_id
            LEFT JOIN maintenance_teams mt ON cr.team_id = mt.team_id
            LEFT JOIN users u ON cr.assigned_technician_id = u.user_id
            ORDER BY 
                CASE cr.priority
                    WHEN 'critical' THEN 1
                    WHEN 'high' THEN 2
                    WHEN 'medium' THEN 3
                    WHEN 'low' THEN 4
                END,
                cr.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// UPDATE Request Stage
router.patch('/:id/stage', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { stage, user_id, notes } = req.body;
        const requestId = req.params.id;

        const [oldData] = await db.query(
            'SELECT stage, equipment_id FROM corrective_requests WHERE request_id = ?',
            [requestId]
        );

        await db.query(
            'UPDATE corrective_requests SET stage = ? WHERE request_id = ?',
            [stage, requestId]
        );

        if (stage === 'scrap') {
            await db.query(
                'UPDATE equipment SET status = "scrapped" WHERE equipment_id = ?',
                [oldData[0].equipment_id]
            );
        }

        await db.query(
            'INSERT INTO request_history (request_id, old_stage, new_stage, changed_by, notes) VALUES (?, ?, ?, ?, ?)',
            [requestId, oldData[0].stage, stage, user_id || 1, notes || 'Stage changed']
        );

        res.json({ 
            message: 'Stage updated',
            equipment_scrapped: stage === 'scrap'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ASSIGN Technician
router.patch('/:id/assign', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { technician_id, user_id } = req.body;
        const requestId = req.params.id;

        await db.query(
            'UPDATE corrective_requests SET assigned_technician_id = ? WHERE request_id = ?',
            [technician_id, requestId]
        );

        await db.query(
            'INSERT INTO request_history (request_id, new_stage, changed_by, notes) VALUES (?, ?, ?, ?)',
            [requestId, 'in_progress', user_id || 1, `Assigned technician ${technician_id}`]
        );

        res.json({ message: 'Technician assigned successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE Request
router.delete('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const requestId = req.params.id;

        await db.query('DELETE FROM request_history WHERE request_id = ?', [requestId]);
        await db.query('DELETE FROM corrective_requests WHERE request_id = ?', [requestId]);

        res.json({ message: 'Request deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// UPDATE Request (PUT)
router.put('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const requestId = req.params.id;
        const { subject, description, priority, scheduled_date, assigned_technician_id, duration_hours } = req.body;

        await db.query(
            `UPDATE corrective_requests 
            SET subject = ?, description = ?, priority = ?, 
                scheduled_date = ?, assigned_technician_id = ?, duration_hours = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE request_id = ?`,
            [subject, description, priority, scheduled_date, assigned_technician_id, duration_hours, requestId]
        );

        res.json({ message: 'Request updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get Overdue Requests
router.get('/overdue', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query(`
            SELECT * FROM (
                SELECT 
                    cr.request_id,
                    cr.subject,
                    cr.priority,
                    cr.stage,
                    cr.scheduled_date,
                    e.equipment_name,
                    CASE 
                        WHEN cr.scheduled_date < CURDATE() AND cr.stage IN ('new', 'in_progress')
                        THEN 1 
                        ELSE 0 
                    END as is_overdue
                FROM corrective_requests cr
                LEFT JOIN equipment e ON cr.equipment_id = e.equipment_id
            ) as temp
            WHERE is_overdue = 1
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;