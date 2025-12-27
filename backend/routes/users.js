const express = require('express');
const router = express.Router();

// Get All Users
router.get('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query('SELECT * FROM users');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get Single User
router.get('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query('SELECT * FROM users WHERE user_id = ?', [req.params.id]);
        res.json(rows[0] || {});
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get Technicians Only
router.get('/technicians', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query(
            "SELECT * FROM users WHERE role = 'technician'"
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create User
router.post('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { name, email, role, avatar_url } = req.body;
        
        const [result] = await db.query(
            'INSERT INTO users (name, email, role, avatar_url) VALUES (?, ?, ?, ?)',
            [name, email, role || 'technician', avatar_url]
        );
        
        res.status(201).json({ 
            message: 'User created', 
            user_id: result.insertId 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update User
router.put('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const { name, email, role, avatar_url } = req.body;
        
        await db.query(
            'UPDATE users SET name = ?, email = ?, role = ?, avatar_url = ? WHERE user_id = ?',
            [name, email, role, avatar_url, req.params.id]
        );
        
        res.json({ message: 'User updated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DELETE User
router.delete('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const userId = req.params.id;

        await db.query('DELETE FROM team_members WHERE user_id = ?', [userId]);
        await db.query('DELETE FROM users WHERE user_id = ?', [userId]);

        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;