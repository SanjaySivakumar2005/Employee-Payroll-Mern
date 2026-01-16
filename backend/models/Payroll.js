const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema({
  // Employee Reference
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    required: [true, 'Employee ID is required'],
    ref: 'Employee',
    index: true
  },
  employeeName: {
    type: String,
    required: true
  },
  employeeEmail: {
    type: String,
    required: true
  },
  employeeDepartment: {
    type: String,
    required: true
  },
  employeeDesignation: {
    type: String,
    required: true
  },
  
  // Pay Period
  month: {
    type: Number,
    required: [true, 'Month is required'],
    min: [1, 'Month must be between 1 and 12'],
    max: [12, 'Month must be between 1 and 12']
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: [2020, 'Year must be 2020 or later'],
    max: [2030, 'Year must be 2030 or earlier']
  },
  payPeriod: {
    type: String,
    enum: ['monthly', 'bi-weekly', 'weekly'],
    default: 'monthly'
  },
  
  // Salary Components
  baseSalary: {
    type: Number,
    required: [true, 'Base salary is required'],
    min: [0, 'Base salary cannot be negative']
  },
  grossSalary: {
    type: Number,
    required: [true, 'Gross salary is required'],
    min: [0, 'Gross salary cannot be negative']
  },
  
  // Allowances
  allowances: {
    housing: {
      type: Number,
      default: 0,
      min: 0
    },
    transportation: {
      type: Number,
      default: 0,
      min: 0
    },
    meal: {
      type: Number,
      default: 0,
      min: 0
    },
    medical: {
      type: Number,
      default: 0,
      min: 0
    },
    bonus: {
      type: Number,
      default: 0,
      min: 0
    },
    overtime: {
      type: Number,
      default: 0,
      min: 0
    },
    otherAllowances: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  
  // Deductions
  deductions: {
    tax: {
      type: Number,
      required: [true, 'Tax is required'],
      min: [0, 'Tax cannot be negative']
    },
    insurance: {
      type: Number,
      default: 0,
      min: 0
    },
    loan: {
      type: Number,
      default: 0,
      min: 0
    },
    providentFund: {
      type: Number,
      default: 0,
      min: 0
    },
    professionalTax: {
      type: Number,
      default: 0,
      min: 0
    },
    otherDeductions: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  
  // Calculated Fields
  totalAllowances: {
    type: Number,
    default: 0
  },
  totalDeductions: {
    type: Number,
    default: 0
  },
  netSalary: {
    type: Number,
    required: [true, 'Net salary is required'],
    min: [0, 'Net salary cannot be negative']
  },
  
  // Payment Information
  paymentStatus: {
    type: String,
    enum: ['pending', 'processed', 'paid', 'failed'],
    default: 'pending'
  },
  paymentDate: {
    type: Date
  },
  paymentMethod: {
    type: String,
    enum: ['bank_transfer', 'cash', 'check', 'direct_deposit'],
    default: 'bank_transfer'
  },
  transactionId: {
    type: String
  },
  
  // Status and Metadata
  status: {
    type: String,
    enum: ['draft', 'submitted', 'approved', 'rejected'],
    default: 'draft'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  remarks: {
    type: String,
    maxlength: [500, 'Remarks cannot exceed 500 characters']
  },
  
  // Audit Fields
  generatedAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for month-year combination
payrollSchema.virtual('monthYear').get(function() {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${monthNames[this.month - 1]} ${this.year}`;
});

// Virtual for total earnings
payrollSchema.virtual('totalEarnings').get(function() {
  return this.baseSalary + this.totalAllowances;
});

// Pre-save middleware to calculate totals
payrollSchema.pre('save', function(next) {
  // Calculate total allowances
  this.totalAllowances = Object.values(this.allowances).reduce((sum, val) => sum + val, 0);
  
  // Calculate total deductions
  this.totalDeductions = Object.values(this.deductions).reduce((sum, val) => sum + val, 0);
  
  // Calculate gross salary
  this.grossSalary = this.baseSalary + this.totalAllowances;
  
  // Calculate net salary
  this.netSalary = this.grossSalary - this.totalDeductions;
  
  // Set updated timestamp
  this.updatedAt = Date.now();
  
  next();
});

// Pre-find middleware to populate employee details
payrollSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'employeeId',
    select: 'firstName lastName email department designation employeeId'
  });
  next();
});

// Indexes for performance
payrollSchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });
payrollSchema.index({ month: 1, year: 1 });
payrollSchema.index({ employeeDepartment: 1 });
payrollSchema.index({ paymentStatus: 1 });
payrollSchema.index({ status: 1 });
payrollSchema.index({ generatedAt: -1 });

// Static method to find payroll by employee and period
payrollSchema.statics.findByEmployeeAndPeriod = function(employeeId, month, year) {
  return this.findOne({ employeeId, month, year });
};

// Static method to get payroll summary for a period
payrollSchema.statics.getPayrollSummary = function(month, year) {
  return this.aggregate([
    { $match: { month, year } },
    {
      $group: {
        _id: null,
        totalEmployees: { $sum: 1 },
        totalGrossSalary: { $sum: '$grossSalary' },
        totalNetSalary: { $sum: '$netSalary' },
        totalDeductions: { $sum: '$totalDeductions' },
        avgGrossSalary: { $avg: '$grossSalary' },
        avgNetSalary: { $avg: '$netSalary' }
      }
    }
  ]);
};

// Instance method to approve payroll
payrollSchema.methods.approve = function(approvedBy) {
  this.status = 'approved';
  this.approvedBy = approvedBy;
  this.approvedAt = Date.now();
  return this.save();
};

// Instance method to process payment
payrollSchema.methods.processPayment = function(paymentMethod, transactionId) {
  this.paymentStatus = 'processed';
  this.paymentMethod = paymentMethod;
  this.transactionId = transactionId;
  this.paymentDate = Date.now();
  return this.save();
};

module.exports = mongoose.model('Payroll', payrollSchema);
