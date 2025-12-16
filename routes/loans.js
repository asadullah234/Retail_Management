// routes/loans.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');

const Loan = require('../models/Loan');
const Sale = require('../models/Sale');

// Get all loans
router.get('/', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    let filter = {};
    if (status) {
      filter.status = status;
    }

    const loans = await Loan.find(filter)
      .populate('sale')
      .populate('createdBy', 'name')
      .sort({ dueDate: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Loan.countDocuments(filter);

    res.json({
      success: true,
      data: loans,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error('Error fetching loans:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching loans: ' + error.message
    });
  }
});

// Add payment to loan
router.post('/:id/payments', protect, async (req, res) => {
  try {
    const { amount, paymentMethod = 'cash', notes } = req.body;

    const loan = await Loan.findById(req.params.id);
    
    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    if (amount > loan.remainingAmount) {
      return res.status(400).json({
        success: false,
        message: `Payment amount cannot exceed remaining amount: ${loan.remainingAmount}`
      });
    }

    const paymentData = {
      amount,
      paymentMethod,
      receivedBy: req.user.id,
      notes
    };

    await loan.addPayment(paymentData);

    res.json({
      success: true,
      message: 'Payment added successfully',
      data: loan
    });

  } catch (error) {
    console.error('Error adding payment:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding payment: ' + error.message
    });
  }
});

// Get loan details
router.get('/:id', protect, async (req, res) => {
  try {
    const loan = await Loan.findById(req.params.id)
      .populate('sale')
      .populate('createdBy', 'name')
      .populate('payments.receivedBy', 'name');

    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    res.json({
      success: true,
      data: loan
    });

  } catch (error) {
    console.error('Error fetching loan:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching loan: ' + error.message
    });
  }
});

module.exports = router;