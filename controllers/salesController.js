const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Loan = require('../models/Loan');
const mongoose = require('mongoose');

// --- Helper Function ---
// Fetches the next sequential sale number (e.g., 1001, 1002, etc.)
const getNextSaleNumber = async () => {
    const lastSale = await Sale.findOne().sort({ saleNumber: -1 });
    // Start sequence at 1000 or 1, or whatever your business requires
    return lastSale ? lastSale.saleNumber + 1 : 1000;
};

// ====================================================================
// 1. CREATE REGULAR SALE (Handles POS and Loan Sales)
// ====================================================================
exports.createSale = async (req, res) => {
    console.log('📦 CREATE SALE REQUEST:', JSON.stringify(req.body, null, 2));
    
    const { items, paymentMethod, discount = 0, initialPayment, customer, customerName, dueDate } = req.body;

    // Use session for transaction
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        let subtotal = 0;
        let saleItems = [];

        // 1. Validate Stock and Calculate Subtotal
        for (const item of items) {
            console.log('Processing item:', item);
            
            const product = await Product.findById(item.product).session(session);
            
            if (!product) {
                throw new Error(`Product not found: ${item.product}`);
            }
            
            if (product.stock < item.quantity) {
                throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`);
            }

            const unitPrice = item.unitPrice || product.sellingPrice;
            const totalPrice = unitPrice * item.quantity;
            subtotal += totalPrice;

            saleItems.push({
                product: product._id,
                productName: product.name,
                sku: product.sku,
                category: product.category || 'General',
                quantity: item.quantity,
                unitPrice: unitPrice,
                totalPrice: totalPrice
            });
        }

        // 2. Calculate Final Amounts
        const TAX_RATE = 0.0;
        const tax = subtotal * TAX_RATE;
        const totalAmount = subtotal + tax - discount;
        const finalAmount = totalAmount; // For now, same as totalAmount

        // 3. Generate Sale Number
        const saleNumber = await getNextSaleNumber();

        // 4. Prepare customer object - CRITICAL FIX
        const customerData = {
            name: customer?.name || customerName || 'Walk-in Customer',
            phone: customer?.phone || req.body.customerPhone || '',
            email: customer?.email || req.body.customerEmail || ''
        };

        console.log('Customer data:', customerData);

        // 5. Build sale data according to your Sale model
        const saleData = {
            saleNumber,
            items: saleItems,
            totalAmount,
            finalAmount, // ✅ ADD THIS - required by model
            discount,
            paymentMethod,
            customer: customerData, // ✅ MUST be an object with name property
            soldBy: req.body.soldBy || req.user?.id,
            status: 'completed',
            saleDate: new Date(),
            // Optional: Add these if your model has them
            subtotal,
            tax
        };

        // 6. Handle Loan Creation if applicable
        if (paymentMethod === 'loan') {
            if (!dueDate) {
                throw new Error("Due date is required for loan sales.");
            }

            saleData.isLoan = true;
            saleData.loanDetails = {
                dueDate: new Date(dueDate),
                initialPayment: parseFloat(initialPayment) || 0,
                remainingAmount: finalAmount - (parseFloat(initialPayment) || 0),
                loanStatus: 'active'
            };
        }

        console.log('Final sale data:', JSON.stringify(saleData, null, 2));

        // 7. Create the Sale Document
        const newSale = new Sale(saleData);
        await newSale.save({ session });
        
        // 8. Decrement Inventory Stock
        for (const item of saleItems) {
            await Product.findByIdAndUpdate(
                item.product, 
                { $inc: { stock: -item.quantity } },
                { session }
            );
        }

        // 9. Commit Transaction
        await session.commitTransaction();
        session.endSession();

        console.log('✅ SALE CREATED SUCCESSFULLY:', newSale._id);
        
        res.status(201).json({ 
            success: true,
            message: 'Sale created successfully', 
            sale: newSale 
        });

    } catch (error) {
        // Rollback transaction if any step failed
        await session.abortTransaction();
        session.endSession();
        
        console.error('❌ SALE CREATION ERROR:', error.message);
        console.error('Error details:', error);
        
        res.status(400).json({ 
            success: false,
            message: 'Failed to create sale', 
            error: error.message,
            details: error.errors || error
        });
    }
};
// ====================================================================
// 2. CREATE MANUAL SALE (POST /api/sales/manual)
// ====================================================================
// In salesController.js - Update manualProductSold function
exports.manualProductSold = async (req, res) => {
  const { 
    items, 
    totalAmount, 
    paymentMethod, 
    customerName, 
    customerPhone, 
    customerEmail,
    dueDate, 
    initialPayment,
    soldBy 
  } = req.body;

  // Validate required fields
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ 
      message: 'Items array is required' 
    });
  }

  if (!totalAmount || totalAmount <= 0) {
    return res.status(400).json({ 
      message: 'Valid total amount is required' 
    });
  }

  if (!customerName) {
    return res.status(400).json({ 
      message: 'Customer name is required' 
    });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Generate sale number
    const saleNumber = await getNextSaleNumber();

    // Validate stock and prepare sale items
    const saleItems = [];
    let allStockValid = true;
    let stockError = '';

    for (const item of items) {
      const product = await Product.findById(item.product).session(session);
      
      if (!product) {
        stockError = `Product not found: ${item.product}`;
        allStockValid = false;
        break;
      }
      
      if (product.stock < item.quantity) {
        stockError = `Insufficient stock for ${product.name}. Available: ${product.stock}`;
        allStockValid = false;
        break;
      }

      // Add to sale items
      saleItems.push({
        product: product._id,
        productName: product.name || item.productName,
        sku: product.sku || item.sku,
        category: product.category || 'General',
        quantity: item.quantity,
        unitPrice: item.unitPrice || product.sellingPrice,
        totalPrice: item.totalPrice || (item.quantity * (item.unitPrice || product.sellingPrice))
      });

      // Decrement stock
      await Product.findByIdAndUpdate(
        item.product, 
        { $inc: { stock: -item.quantity } },
        { session }
      );
    }

    if (!allStockValid) {
      throw new Error(stockError);
    }

    // Prepare sale data according to your Sale model
    const saleData = {
      saleNumber,
      items: saleItems,
      totalAmount: parseFloat(totalAmount),
      finalAmount: parseFloat(totalAmount), // Same as totalAmount for now
      discount: 0,
      paymentMethod: paymentMethod || 'cash',
      customer: {
        name: customerName,
        phone: customerPhone || '',
        email: customerEmail || ''
      },
      soldBy: soldBy || req.user?.id,
      status: 'completed',
      saleDate: new Date(),
      ...(paymentMethod === 'loan' && {
        isLoan: true,
        loanDetails: {
          dueDate: dueDate ? new Date(dueDate) : undefined,
          initialPayment: parseFloat(initialPayment) || 0,
          remainingAmount: totalAmount - (parseFloat(initialPayment) || 0),
          loanStatus: 'active'
        }
      })
    };

    // Create and save sale
    const newSale = new Sale(saleData);
    await newSale.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({ 
      message: 'Manual sale recorded successfully', 
      sale: newSale 
    });

  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('Manual sale error:', error);
    res.status(400).json({ 
      message: 'Failed to record manual sale', 
      error: error.message 
    });
  }
};



// ====================================================================
// 3. READ OPERATIONS
// ====================================================================

// GET all sales with pagination/filtering
exports.getAllSales = async (req, res) => {
    try {
        const { page = 1, limit = 10, search, startDate, endDate } = req.query;
        const query = {};

        if (search) {
            // Simple search by sale number or customer name
            query.$or = [
                { saleNumber: isNaN(search) ? undefined : parseInt(search) }, 
                { customerName: new RegExp(search, 'i') }
            ].filter(Boolean); // Filter out undefined if search is not a number
        }

        if (startDate || endDate) {
            query.saleDate = {};
            if (startDate) query.saleDate.$gte = new Date(startDate);
            if (endDate) query.saleDate.$lte = new Date(endDate);
        }

        const sales = await Sale.find(query)
            .populate('items.product', 'name sku sellingPrice') // Populate product details
            .sort({ saleDate: -1 })
            .limit(parseInt(limit))
            .skip((parseInt(page) - 1) * parseInt(limit));

        const total = await Sale.countDocuments(query);

        res.json({
            sales,
            totalPages: Math.ceil(total / limit),
            currentPage: parseInt(page),
            totalSales: total,
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching sales', error: error.message });
    }
};

// GET single sale by ID
exports.getSaleById = async (req, res) => {
    try {
        const sale = await Sale.findById(req.params.id)
            .populate('items.product', 'name sku sellingPrice')
            .populate('loan'); // Optionally populate loan details

        if (!sale) {
            return res.status(404).json({ message: 'Sale not found' });
        }
        res.json(sale);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching sale', error: error.message });
    }
};

// ====================================================================
// 4. DASHBOARD/ANALYTICS (Simplified Example)
// ====================================================================

exports.getSalesAnalytics = async (req, res) => {
    try {
        // Example: Get total sales amount for the last 30 days
        const last30Days = new Date();
        last30Days.setDate(last30Days.getDate() - 30);

        const salesData = await Sale.aggregate([
            {
                $match: {
                    saleDate: { $gte: last30Days }
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$saleDate" } },
                    dailyTotal: { $sum: "$totalAmount" }
                }
            },
            {
                $sort: { _id: 1 }
            }
        ]);

        res.json({ analytics: salesData });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching analytics', error: error.message });
    }
};