// models/Sale.js - CORRECT VERSION
const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema({
  saleNumber: {
    type: String,
    required: true,
    unique: true
  },
  items: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    },
    productName: String,
    sku: String,
    category: String,
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0
    }
  }],
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  finalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'upi', 'loan'],
    default: 'cash'
  },
  customer: {
    name: {
      type: String,
      required: true
    },
    phone: String,
    email: String
  },
  soldBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'cancelled', 'refunded'],
    default: 'completed'
  },
  saleDate: {
    type: Date,
    default: Date.now
  },
  isLoan: {
    type: Boolean,
    default: false
  },
  loanDetails: {
    dueDate: Date,
    initialPayment: {
      type: Number,
      default: 0
    },
    remainingAmount: Number,
    loanStatus: {
      type: String,
      enum: ['active', 'paid', 'overdue'],
      default: 'active'
    }
  }
}, {
  timestamps: true
});

// Indexes for better performance
saleSchema.index({ saleDate: -1 });
saleSchema.index({ status: 1 });
saleSchema.index({ 'customer.name': 'text' });

module.exports = mongoose.model('Sale', saleSchema);