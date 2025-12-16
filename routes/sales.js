// routes/sales.js - FIXED VERSION
const express = require('express');
const salesController = require('../controllers/salesController')
const router = express.Router();
const mongoose = require('mongoose'); 

const Product = require('../models/Product');
const Sale = require('../models/Sale');

const generateSaleNumber = () => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0,10).replace(/-/g,''); // YYYYMMDD
  const random = Math.floor(1000 + Math.random() * 9000); // 4 digits
  return `S-${dateStr}-${random}`;
}

router.post('/manual', salesController.manualProductSold);
// routes/sales.js (Example Fix)
;
// ... other imports

router.post('/', salesController.createSale); // ⭐ MUST EXIST for regular sales and loans

const dummyUserId = new mongoose.Types.ObjectId();

// Create new sale
router.post('/', async (req, res) => {
  try {
    const { 
      items, 
      discount = 0, 
      paymentMethod = 'cash', 
      customer,
      isLoan = false,
      loanDetails = {}
    } = req.body;

    console.log('🛒 Creating new sale:', { 
      items: items.length, 
      paymentMethod, 
      isLoan,
      customer: customer?.name 
    });

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Sale must contain at least one item'
      });
    }

    if (!customer || !customer.name) {
      return res.status(400).json({
        success: false,
        message: 'Customer name is required'
      });
    }

    if (isLoan && paymentMethod === 'loan') {
      if (!loanDetails.dueDate) {
        return res.status(400).json({
          success: false,
          message: 'Due date is required for loan sales'
        });
      }
      if (new Date(loanDetails.dueDate) <= new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Due date must be in the future'
        });
      }
    }

    let totalAmount = 0;
    const saleItems = [];

    // Process each item and update stock
    for (const item of items) {
      let product;
      
      // Try to find product by ID first, then by SKU
      if (item.productId) {
        product = await Product.findById(item.productId);
      } else if (item.sku) {
        product = await Product.findOne({ sku: item.sku });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Each item must have either productId or sku'
        });
      }
      
      if (!product) {
        console.error('❌ Product not found:', { 
          productId: item.productId, 
          sku: item.sku 
        });
        
        return res.status(404).json({
          success: false,
          message: `Product not found: ${item.productId || item.sku}`
        });
      }

      console.log('✅ Found product:', {
        id: product._id,
        name: product.name,
        sku: product.sku,
        stock: product.stock
      });

      if (product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}. Available: ${product.stock}`
        });
      }

      const itemTotal = product.sellingPrice * item.quantity;
      totalAmount += itemTotal;

      // Update product stock
      product.stock -= item.quantity;
      await product.save();

      saleItems.push({
        product: product._id,
        productName: product.name,
        sku: product.sku,
        category: product.category || 'Uncategorized', // Ensure category exists
        quantity: item.quantity,
        unitPrice: product.sellingPrice,
        totalPrice: itemTotal
      });
    }

    const finalAmount = totalAmount - discount;

    const saleData = {
      saleNumber: generateSaleNumber(),
      items: saleItems,
      totalAmount,
      discount,
      finalAmount,
      paymentMethod: isLoan ? 'loan' : paymentMethod,
      customer,
      soldBy: dummyUserId,
      status: 'completed', // ✅ Set status
      saleDate: new Date(), // ✅ Ensure saleDate is set
      isLoan,
      loanDetails: isLoan ? {
        dueDate: loanDetails.dueDate,
        initialPayment: loanDetails.initialPayment || 0,
        remainingAmount: finalAmount - (loanDetails.initialPayment || 0),
        loanStatus: 'active'
      } : {}
    };

    const sale = new Sale(saleData);
    await sale.save();
    await sale.populate('soldBy', 'name email');

    console.log('✅ Sale created successfully:', sale.saleNumber);

    res.status(201).json({
      success: true,
      message: `Sale completed successfully${isLoan ? ' (Loan)' : ''}`,
      data: sale
    });

  } catch (error) {
    console.error('❌ Error creating sale:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating sale: ' + error.message
    });
  }
});

// Get all sales
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      startDate, 
      endDate,
      paymentMethod,
      isLoan
    } = req.query;

    let filter = {};

    if (startDate || endDate) {
      filter.saleDate = {};
      if (startDate) filter.saleDate.$gte = new Date(startDate);
      if (endDate) filter.saleDate.$lte = new Date(endDate);
    }

    if (paymentMethod) {
      filter.paymentMethod = paymentMethod;
    }

    if (isLoan !== undefined) {
      filter.isLoan = isLoan === 'true';
    }

    const sales = await Sale.find(filter)
      .populate('soldBy', 'name email')
      .sort({ saleDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Sale.countDocuments(filter);

    res.json({
      success: true,
      data: sales,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error('Error fetching sales:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sales: ' + error.message
    });
  }
});

// ✅ FIXED: Get sales statistics for dashboard
router.get('/stats/dashboard', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Today's sales - REMOVED status filter
    const todaySales = await Sale.aggregate([
      { $match: { saleDate: { $gte: today } } },
      { 
        $group: { 
          _id: null,
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 }
        } 
      }
    ]);

    // Weekly sales by day - REMOVED status filter
    const weeklySales = await Sale.aggregate([
      { $match: { saleDate: { $gte: startOfWeek } } },
      { 
        $group: { 
          _id: { $dayOfWeek: '$saleDate' },
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 }
        } 
      },
      { $sort: { '_id': 1 } }
    ]);

    // Monthly sales - REMOVED status filter
    const monthlySales = await Sale.aggregate([
      { $match: { saleDate: { $gte: startOfMonth } } },
      { 
        $group: { 
          _id: null,
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 }
        } 
      }
    ]);

    // Payment method distribution - REMOVED status filter
    const paymentMethods = await Sale.aggregate([
      { $match: { saleDate: { $gte: startOfMonth } } },
      {
        $group: {
          _id: '$paymentMethod',
          totalAmount: { $sum: '$finalAmount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Loan statistics
    const loanStats = await Sale.aggregate([
      { $match: { isLoan: true } },
      {
        $group: {
          _id: null,
          totalLoanAmount: { $sum: '$finalAmount' },
          activeLoans: { $sum: 1 },
          totalRemaining: { $sum: '$loanDetails.remainingAmount' }
        }
      }
    ]);

    // Recent sales (last 5) - REMOVED status filter
    const recentSales = await Sale.find()
      .populate('soldBy', 'name')
      .sort({ saleDate: -1 })
      .limit(5)
      .select('saleNumber finalAmount saleDate paymentMethod isLoan customer');

    // ✅ Return data in format Dashboard expects
    res.json({
      success: true,
      data: {
        today: {
          totalSales: todaySales[0]?.totalSales || 0,
          transactions: todaySales[0]?.totalTransactions || 0, // ✅ Changed key
        },
        weekly: weeklySales,
        monthly: {
          totalSales: monthlySales[0]?.totalSales || 0,
          transactions: monthlySales[0]?.totalTransactions || 0, // ✅ Changed key
        },
        paymentMethods,
        loanStats: loanStats[0] || {
          totalLoanAmount: 0,
          activeLoans: 0,
          totalRemaining: 0
        },
        recentSales
      }
    });

  } catch (error) {
    console.error('Error fetching sales stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sales statistics: ' + error.message
    });
  }
});

// Get sales analytics
router.get('/analytics/:period', async (req, res) => {
  try {
    const { period } = req.params;
    let groupBy, match = {}; // ✅ REMOVED status filter

    const now = new Date();
    let startDate;

    switch (period) {
      case 'daily':
        startDate = new Date(now.setDate(now.getDate() - 30));
        groupBy = { $dateToString: { format: '%Y-%m-%d', date: '$saleDate' } };
        break;
      case 'weekly':
        startDate = new Date(now.setDate(now.getDate() - 90));
        groupBy = { 
          $concat: [
            { $toString: { $isoWeek: '$saleDate' } },
            '-',
            { $toString: { $isoWeekYear: '$saleDate' } }
          ]
        };
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1);
        groupBy = { $dateToString: { format: '%Y-%m', date: '$saleDate' } };
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid period. Use: daily, weekly, or monthly'
        });
    }

    match.saleDate = { $gte: startDate };

    const analytics = await Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: groupBy,
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 },
          averageSale: { $avg: '$finalAmount' },
          loanSales: { $sum: { $cond: [{ $eq: ['$isLoan', true] }, '$finalAmount', 0] } }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Error fetching sales analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sales analytics: ' + error.message
    });
  }
});

// Get loan sales
router.get('/loans', async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    let filter = { isLoan: true };

    if (status) {
      filter['loanDetails.loanStatus'] = status;
    }

    const loans = await Sale.find(filter)
      .populate('soldBy', 'name')
      .sort({ saleDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Sale.countDocuments(filter);

    res.json({
      success: true,
      data: loans,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error('Error fetching loan sales:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching loan sales: ' + error.message
    });
  }
});

module.exports = router;