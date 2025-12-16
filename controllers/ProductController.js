// controllers/productController.js
const Product = require('../models/Product');

exports.getAll = async (req, res) => {
  const products = await Product.find().sort('name');
  res.json(products);
};

exports.getBySKU = async (req, res) => {
  const { sku } = req.params;
  const product = await Product.findOne({ sku }) || await Product.findOne({ barcode: sku });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
};

exports.findById = async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) return res.status(404).json({ message: 'Not found' });
  res.json(p);
};
