// models/Product.js - Revised for Robustness
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Product name is required'],
        trim: true
    },
    sku: {
        type: String,
        required: [true, 'SKU is required'],
        unique: true,
        uppercase: true
    },
    // The category is already defined correctly as a String.
    // The frontend must ensure it sends the selected category string.
    category: {
        type: String,
        default: 'Uncategorized',
        trim: true // Added trim for clean data
    },
    brand: String,
    description: String,
    // ⭐ CHANGE: Make purchasePrice optional or provide default
    purchasePrice: {
        type: Number,
        default: 0,
        min: 0
    },
    sellingPrice: {
        type: Number,
        required: [true, 'Selling price is required'],
        min: 0
    },
    stock: {
        type: Number,
        required: [true, 'Stock is required'],
        min: 0,
        default: 0
    },
    minStock: {
        type: Number,
        default: 5
    },
    unit: {
        type: String,
        default: 'piece'
    },
    supplier: String,
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Pre-save middleware
productSchema.pre('save', function(next) {
    // Ensure selling price is not less than purchase price
    if (this.sellingPrice < this.purchasePrice) {
        // If selling price is lower, set it equal to purchase price
        this.sellingPrice = this.purchasePrice;
    }
    next();
});

module.exports = mongoose.model('Product', productSchema);