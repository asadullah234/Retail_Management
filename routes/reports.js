const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');

router.get('/daily-sales', reportsController.getDailySales);
router.get('/sales-analytics', reportsController.getWeeklyMonthlySales);
router.get('/profit-loss', reportsController.getProfitLoss);

module.exports = router;