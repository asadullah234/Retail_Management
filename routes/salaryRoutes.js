const express = require('express');
const router = express.Router();
const salaryController = require('../controllers/salaryController');

// All salary routes are prefixed with /salaries

// GET /api/salaries - Get all salaries (READ)
router.get('/', salaryController.getSalaries); 

// POST /api/salaries/calculate - Create or Calculate (CREATE)
router.post('/calculate', salaryController.createOrCalculateSalary);

// PUT /api/salaries/:salaryId - Manually update draft salary (UPDATE)
router.put('/:salaryId', salaryController.updateSalary); 

// PUT /api/salaries/:salaryId/finalize - Finalize payment status (UPDATE)
router.put('/:salaryId/finalize', salaryController.finalizeSalary);

// DELETE /api/salaries/:salaryId - Delete a draft record (DELETE)
router.delete('/:salaryId', salaryController.deleteSalary); 

module.exports = router;