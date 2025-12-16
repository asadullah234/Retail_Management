const mongoose = require('mongoose');

const salarySchema = new mongoose.Schema({
  staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: Number,
  year: Number,
  baseSalary: Number,
  absentDays: { type: Number, default: 0 },
  deduction: { type: Number, default: 0 },
  finalSalary: Number,
  status: { type: String, enum: ['draft', 'finalized'], default: 'draft' }
}, { timestamps: true });

module.exports = mongoose.model('Salary', salarySchema);
