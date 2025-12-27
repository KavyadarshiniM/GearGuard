const express = require('express');
const router = express.Router();

// Get All Teams
router.get('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query('SELECT * FROM maintenance_teams');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get Team Members
router.get('/:id/members', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const [rows] = await db.query(`
            SELECT u.user_id, u.name, u.email, u.avatar_url, tm.is_lead
            FROM users u
            JOIN team_members tm ON u.user_id = tm.user_id
            WHERE tm.team_id = ?
        `, [req.params.id]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;