// reportsController.js - Fixed version with proper data handling
const Sale = require('../models/Sale');
const Transaction = require('../models/Transaction');
const Product = require('../models/Product');

// ====================================================================
// 1. DAILY SALES REPORT
// ====================================================================


exports.getDailySales = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date) : new Date();
    
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

    const sales = await Sale.find({
      saleDate: { $gte: startOfDay, $lte: endOfDay }
    }).populate('items.product').sort({ saleDate: -1 });

    const totalSales = sales.reduce((sum, sale) => 
      sum + (sale.finalAmount || sale.totalAmount || 0), 0);
    
    res.json({
      success: true,
      date: targetDate.toISOString().split('T')[0],
      totalSales,
      numberOfTransactions: sales.length,
      sales
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      message: error.message 
    });
  }
};

exports.getWeeklyMonthlySales = async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    let startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 12);

    const salesData = await Sale.aggregate([
      { $match: { saleDate: { $gte: startDate } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: period === 'weekly' ? '%Y-W%V' : '%Y-%m',
              date: '$saleDate'
            }
          },
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({ success: true, data: salesData });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProfitLoss = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let dateFilter = {};
    if (startDate && endDate) {
      dateFilter.saleDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const salesData = await Sale.aggregate([
      { $match: dateFilter },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productInfo'
        }
      },
      { $unwind: { path: '$productInfo', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$items.totalPrice' },
          totalCost: { 
            $sum: { 
              $multiply: ['$items.quantity', { $ifNull: ['$productInfo.purchasePrice', 0] }] 
            } 
          },
          itemsSold: { $sum: '$items.quantity' }
        }
      }
    ]);

    const revenue = salesData[0]?.totalRevenue || 0;
    const cost = salesData[0]?.totalCost || 0;
    const grossProfit = revenue - cost;
    const netProfit = grossProfit;
    const profitMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    res.json({
      success: true,
      revenue,
      cost,
      grossProfit,
      expenses: 0,
      netProfit,
      profitMargin,
      itemsSold: salesData[0]?.itemsSold || 0
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};