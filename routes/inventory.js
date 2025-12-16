// inventory.js (Revised Mock Backend Logic for Category Support)

const express = require('express');
const router = express.Router();

// Mock database (in-memory array)
let mockProducts = [
    {
        _id: 'prod1',
        name: '4K Monitor 27"',
        sku: 'ELEC-MNT-001',
        category: 'Electronics', // Category included in product data
        purchasePrice: 450.00,
        sellingPrice: 599.99,
        stock: 15,
        minStock: 5,
        supplier: 'Tech Supplies Co.',
    },
    {
        _id: 'prod2',
        name: 'Cotton T-Shirt (Blue)',
        sku: 'CLTH-TSH-005',
        category: 'Clothing', // Category included
        purchasePrice: 15.00,
        sellingPrice: 29.99,
        stock: 3,
        minStock: 10,
        supplier: 'Apparel Hub',
    },
    {
        _id: 'prod3',
        name: 'Organic Coffee Beans',
        sku: 'FOOD-CFE-012',
        category: 'Food', // Category included
        purchasePrice: 10.50,
        sellingPrice: 18.99,
        stock: 0,
        minStock: 5,
        supplier: 'Global Roasters',
    },
    {
        _id: 'prod4',
        name: 'Hammer Drill Set',
        sku: 'HME-DRL-001',
        category: 'Home & Garden', // Category included
        purchasePrice: 80.00,
        sellingPrice: 120.00,
        stock: 25,
        minStock: 5,
        supplier: 'Tool Masters',
    }
];

// --- Mock Categories Data ---
// The frontend calls inventoryAPI.getCategories() to get this list.
const mockCategories = ['Electronics', 'Clothing', 'Food', 'Books', 'Home & Garden', 'Sports', 'Kitchen'];

// Helper to generate a unique ID
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);


// --- API Endpoints ---

// GET /api/inventory/categories - Endpoint to load categories for the form

// GET /api/inventory - Load All Products
router.get('/', (req, res) => {
    console.log('API Hit: Fetching all products');
    res.json({
        success: true,
        products: mockProducts 
    });
});

// POST /api/inventory - Create Product
router.post('/', (req, res) => {
    console.log('API Hit: Creating product with data:', req.body);
    const newProduct = {
        _id: generateId(),
        // IMPORTANT: Category is pulled directly from req.body (frontend form)
        ...req.body,
        purchasePrice: parseFloat(req.body.purchasePrice) || 0,
        sellingPrice: parseFloat(req.body.sellingPrice) || 0,
        stock: parseInt(req.body.stock) || 0,
        minStock: parseInt(req.body.minStock) || 5,
    };
    
    if (!newProduct.name || !newProduct.sku || !newProduct.category) {
         return res.status(400).json({ success: false, message: 'Name, SKU, and Category are required.' });
    }

    mockProducts.push(newProduct);
    res.status(201).json({ 
        success: true, 
        message: 'Product created successfully', 
        data: newProduct 
    });
});

// inventory.js (Backend)

// GET /api/inventory/categories - Endpoint to load categories for the form
router.get('/categories', (req, res) => {
    // This is the data the frontend now fetches successfully
    const mockCategories = ['Electronics', 'Clothing', 'Food', 'Books', 'Home & Garden', 'Sports', 'Kitchen']; 
    res.json({
        success: true,
        data: mockCategories 
    });
});
// PUT /api/inventory/:id - Update Product
router.put('/:id', (req, res) => {
    const { id } = req.params;
    const index = mockProducts.findIndex(p => p._id === id);

    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    console.log(`API Hit: Updating product ${id} with data:`, req.body);

    const updatedProduct = {
        ...mockProducts[index],
        // IMPORTANT: Category is pulled directly from req.body (frontend form)
        ...req.body,
        purchasePrice: parseFloat(req.body.purchasePrice) || 0,
        sellingPrice: parseFloat(req.body.sellingPrice) || 0,
        stock: parseInt(req.body.stock) || 0,
        minStock: parseInt(req.body.minStock) || 5,
    };

    mockProducts[index] = updatedProduct;
    res.json({ 
        success: true, 
        message: 'Product updated successfully', 
        data: updatedProduct 
    });
});

// DELETE /api/inventory/:id - Delete Product
router.delete('/:id', (req, res) => {
    const { id } = req.params;
    const initialLength = mockProducts.length;
    mockProducts = mockProducts.filter(p => p._id !== id);

    if (mockProducts.length === initialLength) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    res.json({ 
        success: true, 
        message: 'Product deleted successfully' 
    });
});

module.exports = router;