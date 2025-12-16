// controllers/attendanceController.js
const Attendance = require('../models/Attendance');
const mongoose = require('mongoose');
const Sale = require("../models/Sale");
const Product = require("../models/Product");
// controllers/attendanceController.js (assuming the function is getReport)


const User = require('../models/User'); // Import User model

exports.getReport = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        // 1. DATE VALIDATION & FORMATTING FIX
        // Ensure the date strings are valid for Mongoose date queries
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return res.status(400).json({ message: "Invalid date parameters provided." });
        }
        
        // 2. QUERY EXECUTION FIX
        const attendanceRecords = await Attendance.find({
            // Filter attendance records within the selected date range (inclusive)
            date: { 
                $gte: start, 
                $lte: end 
            }
        })
        // 3. POPULATION FIX
        // Link the 'staff' field (which holds the ID) to the actual User object
        .populate({
            path: 'staff',
            model: 'User', // 🛑 CRITICAL: Must be the EXACT name of your Mongoose User model
            select: 'name role' 
        })
        .sort({ date: 1, 'staff.name': 1 })
        .lean(); // Use .lean() for faster read performance

        // Filter out any records that are not linked to a staff user (safety check)
        const filteredRecords = attendanceRecords.filter(record => 
            record.staff && record.staff.role === 'staff'
        );

        // 4. SUCCESS LOG
        console.log(`Attendance Report Success: Found ${filteredRecords.length} records for ${start.toLocaleDateString()}`);

        res.json(filteredRecords);
        
    } catch (error) {
        // 5. ERROR REPORTING
        console.error("Attendance Report Database FAILURE:", error.message);
        // This is the error the frontend will see if it's a 500 error
        res.status(500).json({ 
            success: false,
            message: "Failed to generate attendance report due to internal server error." 
        });
    }
};
exports.checkIn = async (req, res) => {
  try {
    const userId = req.user?.id; // ← if this is undefined, it will fail
    if (!userId) return res.status(401).json({ message: "User not found" });

    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    let attendance = await Attendance.findOne({
      staff: userId,
      date: startOfDay
    });

    if (attendance && attendance.checkIn) {
      return res.status(400).json({ message: "Already checked in" });
    }

    if (!attendance) {
      attendance = new Attendance({ staff: userId, date: startOfDay });
    }

    attendance.checkIn = new Date();
    await attendance.save();

    res.json({ message: "Checked in successfully", attendance });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Check-in failed" });
  }
};


exports.checkOut = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const today = new Date();
    const dateOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    let att = await Attendance.findOne({ staff: userId, date: dateOnly });
    if (!att) return res.status(400).json({ message: "Check-in first" });

    if (att.checkOut) return res.status(400).json({ message: "Already checked out" });

    att.checkOut = new Date();
    att.hoursWorked = Math.round((att.checkOut - att.checkIn) / 3600000); // hours
    await att.save();

    res.json({ success: true, data: att });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
};
exports.dailySales = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const endDate = new Date(targetDate);
    endDate.setHours(23, 59, 59, 999);

    // Total sales, transactions, avg
    const dailySales = await Sale.aggregate([
      { $match: { saleDate: { $gte: targetDate, $lte: endDate }, status: "completed" } },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$finalAmount" },
          totalTransactions: { $sum: 1 },
          averageSale: { $avg: "$finalAmount" },
        },
      },
    ]);

    // Sales by hour
    const salesByHour = await Sale.aggregate([
      { $match: { saleDate: { $gte: targetDate, $lte: endDate }, status: "completed" } },
      { $group: { _id: { $hour: "$saleDate" }, totalSales: { $sum: "$finalAmount" }, transactions: { $sum: 1 } } },
      { $sort: { "_id": 1 } },
    ]);

    // Top products
    const topProducts = await Sale.aggregate([
      { $match: { saleDate: { $gte: targetDate, $lte: endDate }, status: "completed" } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          productName: { $first: "$items.productName" },
          sku: { $first: "$items.sku" },
          totalQuantity: { $sum: "$items.quantity" },
          totalRevenue: { $sum: "$items.totalPrice" },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 },
    ]);

    res.json({
      success: true,
      data: {
        summary: dailySales[0] || { totalSales: 0, totalTransactions: 0, averageSale: 0 },
        salesByHour,
        topProducts,
        date: targetDate.toISOString().split("T")[0],
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Error fetching daily sales: " + err.message });
  }
};

// ---------------------------
// Profit/Loss Report
// ---------------------------
exports.profitLoss = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate)
      return res.status(400).json({ success: false, message: "Start date and end date are required" });

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const salesData = await Sale.aggregate([
      { $match: { saleDate: { $gte: start, $lte: end }, status: "completed" } },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.product",
          foreignField: "_id",
          as: "productInfo",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$items.totalPrice" },
          totalCost: {
            $sum: {
              $multiply: ["$items.quantity", { $arrayElemAt: ["$productInfo.purchasePrice", 0] }],
            },
          },
          totalItemsSold: { $sum: "$items.quantity" },
        },
      },
    ]);

    const result = salesData[0] || { totalRevenue: 0, totalCost: 0, totalItemsSold: 0 };
    const grossProfit = result.totalRevenue - result.totalCost;
    const profitMargin = result.totalRevenue > 0 ? (grossProfit / result.totalRevenue) * 100 : 0;

    res.json({
      success: true,
      data: {
        revenue: result.totalRevenue,
        cost: result.totalCost,
        grossProfit,
        profitMargin,
        itemsSold: result.totalItemsSold,
        period: { start: startDate, end: endDate },
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Error fetching profit/loss report: " + err.message });
  }
};

// ---------------------------
// Sales Analytics
// ---------------------------
exports.salesAnalytics = async (req, res) => {
  try {
    const { period = "monthly" } = req.query;

    const groupStage =
      period === "weekly"
        ? { $dateToString: { format: "%Y-%U", date: "$saleDate" } }
        : { $dateToString: { format: "%Y-%m", date: "$saleDate" } };

    const analytics = await Sale.aggregate([
      { $match: { status: "completed" } },
      { $group: { _id: groupStage, totalSales: { $sum: "$finalAmount" }, totalTransactions: { $sum: 1 }, totalItems: { $sum: { $reduce: { input: "$items", initialValue: 0, in: { $add: ["$$value", "$$this.quantity"] } } } } } },
      { $sort: { "_id": 1 } },
      { $limit: period === "weekly" ? 8 : 12 },
    ]);

    res.json({ success: true, data: analytics });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Error fetching sales analytics: " + err.message });
  }
};

