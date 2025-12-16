// routes/products.js
const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

// Temporary in-memory storage until MongoDB is connected
let products = [];
let useMemoryStorage = true;

// Try to use MongoDB if available, otherwise fallback to memory
try {
  const Product = require('../models/Product');
  useMemoryStorage = false;
  console.log('✅ Using MongoDB for products');
} catch (error) {
  console.log('⚠️ Using in-memory storage for products (MongoDB not available)');
  useMemoryStorage = true;
}

// Get all products
router.get('/', async (req, res) => {
  try {
    console.log('📦 Fetching products...');
    
    if (!useMemoryStorage) {
      // MongoDB version
      const Product = require('../models/Product');
      const { category, lowStock, search } = req.query;
      
      let filter = {};
      
      if (category) {
        filter.category = { $regex: category, $options: 'i' };
      }
      
      if (lowStock === 'true') {
        filter.$expr = { $lte: ['$stock', '$minStock'] };
      }
      
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { sku: { $regex: search, $options: 'i' } },
          { brand: { $regex: search, $options: 'i' } }
        ];
      }
      
      const products = await Product.find(filter).sort({ createdAt: -1 });
      
      return res.json({
        success: true,
        data: products,
        total: products.length
      });
    } else {
      // In-memory version
      const { category, lowStock, search } = req.query;
      
      let filteredProducts = [...products];
      
      if (category) {
        filteredProducts = filteredProducts.filter(p => 
          p.category.toLowerCase().includes(category.toLowerCase())
        );
      }
      
      if (lowStock === 'true') {
        filteredProducts = filteredProducts.filter(p => p.stock <= p.minStock);
      }
      
      if (search) {
        filteredProducts = filteredProducts.filter(p =>
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.sku.toLowerCase().includes(search.toLowerCase()) ||
          (p.brand && p.brand.toLowerCase().includes(search.toLowerCase()))
        );
      }
      
      res.json({
        success: true,
        data: filteredProducts,
        total: filteredProducts.length
      });
    }
  } catch (error) {
    console.error('❌ Error fetching products:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching products: ' + error.message
    });
  }
});

// Create new product
router.post('/', async (req, res) => {
  try {
    console.log('🆕 Creating product:', req.body);
    
    const { 
      name, 
      sku, 
      category, 
      brand,
      purchasePrice, 
      sellingPrice, 
      stock, 
      minStock, 
      unit,
      supplier,
      description 
    } = req.body;

    // Validation
    if (!name || !sku || !category || !purchasePrice || !sellingPrice || stock === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, sku, category, purchasePrice, sellingPrice, stock'
      });
    }

    if (!useMemoryStorage) {
      // MongoDB version
      const Product = require('../models/Product');
      
      // Check if SKU already exists
      const existingProduct = await Product.findOne({ sku });
      if (existingProduct) {
        return res.status(400).json({
          success: false,
          message: 'Product with this SKU already exists'
        });
      }

      // Create new product
      const newProduct = new Product({
        name,
        sku,
        category,
        brand: brand || '',
        purchasePrice: parseFloat(purchasePrice),
        sellingPrice: parseFloat(sellingPrice),
        stock: parseInt(stock),
        minStock: parseInt(minStock) || 5,
        unit: unit || 'Pc',
        supplier: supplier || '',
        description: description || '',
        createdBy: 'Admin' // You can get this from auth later
      });

      await newProduct.save();

      return res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: newProduct
      });
    } else {
      // In-memory version
      // Check if SKU already exists
      const existingProduct = products.find(p => p.sku === sku);
      if (existingProduct) {
        return res.status(400).json({
          success: false,
          message: 'Product with this SKU already exists'
        });
      }

      // Create new product
      const newProduct = {
        _id: Date.now().toString(),
        name,
        sku,
        category,
        brand: brand || '',
        purchasePrice: parseFloat(purchasePrice),
        sellingPrice: parseFloat(sellingPrice),
        stock: parseInt(stock),
        minStock: parseInt(minStock) || 5,
        unit: unit || 'Pc',
        supplier: supplier || '',
        description: description || '',
        createdBy: 'Admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      products.push(newProduct);

      res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: newProduct
      });
    }
  } catch (error) {
    console.error('❌ Error creating product:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating product: ' + error.message
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Invalid product ID' });
      }
      const Product = require('../models/Product');
      const product = await Product.findById(req.params.id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

      return res.json({ success: true, data: product });
    } else {
      const product = products.find(p => p._id === req.params.id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.json({ success: true, data: product });
    }
  } catch (error) {
    console.error('❌ Error fetching product:', error);
    res.status(500).json({ success: false, message: 'Error fetching product: ' + error.message });
  }
});
// Get product by SKU
router.get('/sku/:sku', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      const Product = require('../models/Product');
      const product = await Product.findOne({ sku: req.params.sku });
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.json({ success: true, data: product });
    } else {
      const product = products.find(p => p.sku === req.params.sku);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.json({ success: true, data: product });
    }
  } catch (error) {
    console.error('❌ Error fetching product by SKU:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});


// Update product
router.put('/:id', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      const Product = require('../models/Product');
      const { name, sku, category, brand, purchasePrice, sellingPrice, stock, minStock, unit, supplier, description } = req.body;

      const existingProduct = await Product.findById(req.params.id);
      if (!existingProduct) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      if (sku && sku !== existingProduct.sku) {
        const skuExists = await Product.findOne({ sku, _id: { $ne: req.params.id } });
        if (skuExists) {
          return res.status(400).json({
            success: false,
            message: 'Product with this SKU already exists'
          });
        }
      }

      const updatedProduct = await Product.findByIdAndUpdate(
        req.params.id,
        {
          name: name || existingProduct.name,
          sku: sku || existingProduct.sku,
          category: category || existingProduct.category,
          brand: brand || existingProduct.brand,
          purchasePrice: purchasePrice ? parseFloat(purchasePrice) : existingProduct.purchasePrice,
          sellingPrice: sellingPrice ? parseFloat(sellingPrice) : existingProduct.sellingPrice,
          stock: stock !== undefined ? parseInt(stock) : existingProduct.stock,
          minStock: minStock !== undefined ? parseInt(minStock) : existingProduct.minStock,
          unit: unit || existingProduct.unit,
          supplier: supplier || existingProduct.supplier,
          description: description || existingProduct.description,
        },
        { new: true }
      );

      res.json({
        success: true,
        message: 'Product updated successfully',
        data: updatedProduct
      });
    } else {
      const productIndex = products.findIndex(p => p._id === req.params.id);
      
      if (productIndex === -1) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      const { name, sku, category, brand, purchasePrice, sellingPrice, stock, minStock, unit, supplier, description } = req.body;

      if (sku && sku !== products[productIndex].sku) {
        const existingProduct = products.find(p => p.sku === sku && p._id !== req.params.id);
        if (existingProduct) {
          return res.status(400).json({
            success: false,
            message: 'Product with this SKU already exists'
          });
        }
      }

      products[productIndex] = {
        ...products[productIndex],
        name: name || products[productIndex].name,
        sku: sku || products[productIndex].sku,
        category: category || products[productIndex].category,
        brand: brand || products[productIndex].brand,
        purchasePrice: purchasePrice ? parseFloat(purchasePrice) : products[productIndex].purchasePrice,
        sellingPrice: sellingPrice ? parseFloat(sellingPrice) : products[productIndex].sellingPrice,
        stock: stock !== undefined ? parseInt(stock) : products[productIndex].stock,
        minStock: minStock !== undefined ? parseInt(minStock) : products[productIndex].minStock,
        unit: unit || products[productIndex].unit,
        supplier: supplier || products[productIndex].supplier,
        description: description || products[productIndex].description,
        updatedAt: new Date().toISOString()
      };

      res.json({
        success: true,
        message: 'Product updated successfully',
        data: products[productIndex]
      });
    }
  } catch (error) {
    console.error('❌ Error updating product:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating product: ' + error.message
    });
  }
});

// Delete product
router.delete('/:id', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      const Product = require('../models/Product');
      const product = await Product.findByIdAndDelete(req.params.id);
      
      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      res.json({
        success: true,
        message: 'Product deleted successfully'
      });
    } else {
      const productIndex = products.findIndex(p => p._id === req.params.id);
      
      if (productIndex === -1) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      products.splice(productIndex, 1);

      res.json({
        success: true,
        message: 'Product deleted successfully'
      });
    }
  } catch (error) {
    console.error('❌ Error deleting product:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting product: ' + error.message
    });
  }
});

// Add to routes/products.js
router.get('/debug/all', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      const Product = require('../models/Product');
      const products = await Product.find({});
      
      console.log('📦 All products in database:', products.length);
      products.forEach(p => {
        console.log(`- ${p._id} | ${p.name} | ${p.sku} | Category: ${p.category} | Stock: ${p.stock}`);
      });
      
      res.json({
        success: true,
        count: products.length,
        products: products.map(p => ({
          id: p._id,
          name: p.name,
          sku: p.sku,
          category: p.category,
          stock: p.stock,
          sellingPrice: p.sellingPrice
        }))
      });
    } else {
      console.log('📦 All products in memory:', products.length);
      products.forEach(p => {
        console.log(`- ${p._id} | ${p.name} | ${p.sku} | Category: ${p.category} | Stock: ${p.stock}`);
      });
      
      res.json({
        success: true,
        count: products.length,
        products: products
      });
    }
  } catch (error) {
    console.error('❌ Debug error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add to routes/products.js
router.post('/create-sample', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      const Product = require('../models/Product');
      
      // Check if products already exist
      const existingCount = await Product.countDocuments();
      
      if (existingCount > 0) {
        return res.json({
          success: true,
          message: `Already have ${existingCount} products`,
          data: await Product.find({}).limit(5)
        });
      }
      
      // Create sample products
      const sampleProducts = [
        {
          name: 'iPhone 15',
          sku: 'IPHONE15-001',
          category: 'Electronics',
          brand: 'Apple',
          purchasePrice: 800,
          sellingPrice: 999,
          stock: 25,
          minStock: 5,
          unit: 'piece',
          description: 'Latest iPhone model'
        },
        {
          name: 'Samsung TV 55"',
          sku: 'SMTV55-001',
          category: 'Electronics',
          brand: 'Samsung',
          purchasePrice: 450,
          sellingPrice: 699,
          stock: 15,
          minStock: 3,
          unit: 'piece',
          description: '55-inch 4K Smart TV'
        },
        {
          name: 'Men\'s T-Shirt',
          sku: 'TSHIRT-M-001',
          category: 'Clothing',
          brand: 'Generic',
          purchasePrice: 8,
          sellingPrice: 19.99,
          stock: 100,
          minStock: 20,
          unit: 'piece',
          description: 'Cotton T-Shirt'
        },
        {
          name: 'Coffee Maker',
          sku: 'COFFEE-001',
          category: 'Home Appliances',
          brand: 'CoffeePro',
          purchasePrice: 40,
          sellingPrice: 79.99,
          stock: 30,
          minStock: 5,
          unit: 'piece',
          description: 'Automatic coffee maker'
        },
        {
          name: 'Football',
          sku: 'SPORT-FB-001',
          category: 'Sports',
          brand: 'Nike',
          purchasePrice: 12,
          sellingPrice: 24.99,
          stock: 50,
          minStock: 10,
          unit: 'piece',
          description: 'Size 5 football'
        }
      ];
      
      const createdProducts = await Product.insertMany(sampleProducts);
      
      res.json({
        success: true,
        message: `Created ${createdProducts.length} sample products`,
        data: createdProducts
      });
    } else {
      // In-memory version
      if (products.length > 0) {
        return res.json({
          success: true,
          message: `Already have ${products.length} products in memory`,
          data: products.slice(0, 5)
        });
      }
      
      const sampleProducts = [
        {
          _id: '1',
          name: 'Test Product 1',
          sku: 'TEST-001',
          category: 'Electronics',
          brand: 'Test',
          purchasePrice: 50,
          sellingPrice: 100,
          stock: 100,
          minStock: 10,
          unit: 'piece',
          description: 'Test product'
        },
        {
          _id: '2',
          name: 'Test Product 2',
          sku: 'TEST-002',
          category: 'Clothing',
          brand: 'Test',
          purchasePrice: 20,
          sellingPrice: 40,
          stock: 50,
          minStock: 5,
          unit: 'piece',
          description: 'Test clothing'
        }
      ];
      
      products.push(...sampleProducts);
      
      res.json({
        success: true,
        message: `Created ${sampleProducts.length} sample products in memory`,
        data: sampleProducts
      });
    }
  } catch (error) {
    console.error('❌ Error creating sample products:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get categories
router.get('/categories/list', async (req, res) => {
  try {
    if (!useMemoryStorage) {
      // MongoDB version
      const Product = require('../models/Product');
      const categories = await Product.distinct('category');
      res.json({ success: true, data: categories.filter(c => c) }); // filter out null/empty
    } else {
      // In-memory version
      const categories = [...new Set(products.map(p => p.category).filter(c => c))];
      res.json({ success: true, data: categories });
    }
  } catch (error) {
    console.error('❌ Error fetching categories:', error);
    res.status(500).json({ success: false, message: 'Error fetching categories: ' + error.message });
  }
});


module.exports = router;