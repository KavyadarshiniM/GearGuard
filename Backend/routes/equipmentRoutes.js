// routes/equipmentRoutes.js
const express = require('express');
const router = express.Router();
const equipmentController = require('../controllers/equipmentController');

// Get filter options
router.get('/filter-options', equipmentController.getFilterOptions);

// Get all equipment (with optional filters)
router.get('/', equipmentController.getAllEquipment);

// Get single equipment
router.get('/:id', equipmentController.getEquipmentById);

// Create new equipment
router.post('/', equipmentController.createEquipment);

// Update equipment
router.put('/:id', equipmentController.updateEquipment);

// Delete equipment
router.delete('/:id', equipmentController.deleteEquipment);

// Get maintenance requests for equipment
router.get('/:id/requests', equipmentController.getEquipmentRequests);

module.exports = router;