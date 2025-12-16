const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');

// ========== ADD CORS HEADERS TO THIS SPECIFIC ROUTE ==========
// This ensures the staff route has CORS headers
router.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  next();
});

// ========== STAFF ROUTES ==========
// GET /api/staff - Get all staff members
router.get('/', protect, authorize('admin'), async (req, res) => {
  try {
    console.log('[STAFF API] Fetching staff list...');
    
    const staffList = await User.find({ role: 'staff' })
      .select('name email role baseSalary workingDays createdAt _id')
      .lean();

    console.log(`[STAFF API] Found ${staffList.length} staff members`);
    
    res.status(200).json({
      success: true,
      count: staffList.length,
      data: staffList
    });
    
  } catch (error) {
    console.error('❌ STAFF API ERROR:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch staff list',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Handle OPTIONS preflight for this route specifically
router.options('/', (req, res) => {
  res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.sendStatus(200);
});

module.exports = router;