const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');

router.post('/checkin', protect, attendanceController.checkIn);
router.post('/checkout', protect, attendanceController.checkOut);
router.get('/report', protect, attendanceController.getReport);

module.exports = router;
