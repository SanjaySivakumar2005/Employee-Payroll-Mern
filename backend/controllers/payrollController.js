const Payroll = require('../models/Payroll');
const Employee = require('../models/Employee');
const AppError = require('../utils/appError');
const APIFeatures = require('../utils/apiFeatures');

// @desc    Get all payroll records
// @route   GET /api/payrolls
// @access  Private/Admin,HR
const getAllPayrolls = async (req, res, next) => {
  try {
    // Execute query
    const features = new APIFeatures(Payroll.find(), req.query)
      .filter()
      .sort()
      .limitFields()
      .paginate();

    const payrolls = await features.query;
    const total = await Payroll.countDocuments(features.filterQuery);

    res.status(200).json({
      status: 'success',
      results: payrolls.length,
      total,
      data: {
        payrolls
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payroll records for a specific employee
// @route   GET /api/payrolls/employee/:employeeId
// @access  Private
const getEmployeePayroll = async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    
    // Check if user has permission to view this employee's payroll
    if (req.user.role === 'employee' && employeeId !== req.user._id.toString()) {
      return next(new AppError('Not authorized to view this payroll', 403));
    }

    const features = new APIFeatures(
      Payroll.find({ employeeId }),
      req.query
    )
      .filter()
      .sort()
      .limitFields()
      .paginate();

    const payrolls = await features.query;
    const total = await Payroll.countDocuments({ employeeId });

    res.status(200).json({
      status: 'success',
      results: payrolls.length,
      total,
      data: {
        payrolls
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate payroll for employees
// @route   POST /api/payrolls/generate
// @access  Private/Admin,HR
const generatePayroll = async (req, res, next) => {
  try {
    const { month, year, employeeIds, payPeriod = 'monthly' } = req.body;

    if (!month || !year) {
      return next(new AppError('Month and year are required', 400));
    }

    // Validate month and year
    if (month < 1 || month > 12) {
      return next(new AppError('Month must be between 1 and 12', 400));
    }

    if (year < 2020 || year > 2030) {
      return next(new AppError('Year must be between 2020 and 2030', 400));
    }

    // Get employees to generate payroll for
    const employees = employeeIds 
      ? await Employee.find({ _id: { $in: employeeIds }, status: 'active' })
      : await Employee.find({ status: 'active' });

    const generatedPayrolls = [];
    const errors = [];

    for (const employee of employees) {
      try {
        // Check if payroll already exists for this employee, month, and year
        const existingPayroll = await Payroll.findOne({
          employeeId: employee._id,
          month,
          year
        });

        if (existingPayroll) {
          errors.push({
            employeeId: employee._id,
            employeeName: `${employee.firstName} ${employee.lastName}`,
            message: 'Payroll already exists for this period'
          });
          continue;
        }

        // Calculate payroll components
        const baseSalary = employee.baseSalary;
        const allowances = employee.allowances || {};
        const deductions = employee.deductions || {};

        // Calculate totals
        const totalAllowances = Object.values(allowances).reduce((sum, val) => sum + (val || 0), 0);
        const totalDeductions = Object.values(deductions).reduce((sum, val) => sum + (val || 0), 0);
        
        // Calculate gross salary
        const grossSalary = baseSalary + totalAllowances;
        
        // Calculate tax (simplified tax calculation - can be enhanced)
        const tax = calculateTax(grossSalary);
        
        // Calculate net salary
        const netSalary = grossSalary - totalDeductions;

        // Create payroll record with enhanced fields
        const payroll = new Payroll({
          employeeId: employee._id,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          employeeEmail: employee.email,
          employeeDepartment: employee.department,
          employeeDesignation: employee.designation,
          month,
          year,
          payPeriod,
          baseSalary,
          allowances: allowances,
          deductions: deductions,
          grossSalary,
          tax,
          netSalary,
          status: 'draft',
          createdBy: req.user.id,
          generatedAt: new Date()
        });

        await payroll.save();
        generatedPayrolls.push(payroll);
      } catch (error) {
        errors.push({
          employeeId: employee._id,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          message: error.message
        });
      }
    }

    res.status(201).json({
      status: 'success',
      message: `Generated ${generatedPayrolls.length} payroll records`,
      data: {
        generatedPayrolls,
        errors,
        summary: {
          totalEmployees: employees.length,
          successful: generatedPayrolls.length,
          failed: errors.length,
          month,
          year
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Helper function to calculate tax (simplified progressive tax)
const calculateTax = (grossSalary) => {
  // Simplified tax calculation - can be enhanced with actual tax brackets
  if (grossSalary <= 5000) return 0;
  if (grossSalary <= 10000) return grossSalary * 0.10;
  if (grossSalary <= 20000) return grossSalary * 0.15;
  if (grossSalary <= 50000) return grossSalary * 0.20;
  return grossSalary * 0.25;
};

// @desc    Update payroll record
// @route   PATCH /api/payrolls/:id
// @access  Private/Admin,HR
const updatePayroll = async (req, res, next) => {
  try {
    // Don't allow updating certain fields
    const updateData = { ...req.body };
    delete updateData.employeeId;
    delete updateData.month;
    delete updateData.year;
    delete updateData.generatedAt;
    delete updateData.createdAt;
    
    // Add updatedBy field
    updateData.updatedBy = req.user.id;

    const payroll = await Payroll.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!payroll) {
      return next(new AppError('No payroll record found with that ID', 404));
    }

    res.status(200).json({
      status: 'success',
      data: {
        payroll
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve payroll
// @route   PATCH /api/payrolls/:id/approve
// @access  Private/Admin,HR
const approvePayroll = async (req, res, next) => {
  try {
    const payroll = await Payroll.findById(req.params.id);

    if (!payroll) {
      return next(new AppError('No payroll record found with that ID', 404));
    }

    if (payroll.status === 'approved') {
      return next(new AppError('Payroll is already approved', 400));
    }

    await payroll.approve(req.user.id);

    res.status(200).json({
      status: 'success',
      message: 'Payroll approved successfully',
      data: {
        payroll
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Process payroll payment
// @route   PATCH /api/payrolls/:id/process-payment
// @access  Private/Admin,HR
const processPayrollPayment = async (req, res, next) => {
  try {
    const { paymentMethod, transactionId } = req.body;

    if (!paymentMethod) {
      return next(new AppError('Payment method is required', 400));
    }

    const payroll = await Payroll.findById(req.params.id);

    if (!payroll) {
      return next(new AppError('No payroll record found with that ID', 404));
    }

    if (payroll.status !== 'approved') {
      return next(new AppError('Payroll must be approved before processing payment', 400));
    }

    await payroll.processPayment(paymentMethod, transactionId);

    res.status(200).json({
      status: 'success',
      message: 'Payment processed successfully',
      data: {
        payroll
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payroll by month and year
// @route   GET /api/payrolls/month/:month/year/:year
// @access  Private/Admin,HR
const getPayrollByPeriod = async (req, res, next) => {
  try {
    const { month, year } = req.params;

    const features = new APIFeatures(
      Payroll.find({ month: parseInt(month), year: parseInt(year) }),
      req.query
    )
      .filter()
      .sort()
      .limitFields()
      .paginate();

    const payrolls = await features.query;
    const total = await Payroll.countDocuments({ month: parseInt(month), year: parseInt(year) });

    res.status(200).json({
      status: 'success',
      results: payrolls.length,
      total,
      data: {
        payrolls,
        period: { month: parseInt(month), year: parseInt(year) }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payroll summary statistics
// @route   GET /api/payrolls/summary
// @access  Private/Admin,HR
const getPayrollSummary = async (req, res, next) => {
  try {
    const { month, year, department } = req.query;
    const filter = {};
    
    if (month) filter.month = parseInt(month);
    if (year) filter.year = parseInt(year);
    if (department) filter.employeeDepartment = department;

    const summary = await Payroll.getPayrollSummary(month, year);

    const statusStats = await Payroll.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalGrossSalary: { $sum: '$grossSalary' },
          totalNetSalary: { $sum: '$netSalary' }
        }
      }
    ]);

    const departmentStats = await Payroll.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$employeeDepartment',
          count: { $sum: 1 },
          totalGrossSalary: { $sum: '$grossSalary' },
          avgGrossSalary: { $avg: '$grossSalary' }
        }
      },
      { $sort: { totalGrossSalary: -1 } }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        summary: summary[0] || {},
        statusStats,
        departmentStats,
        filter
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payroll dashboard statistics
// @route   GET /api/payrolls/dashboard
// @access  Private/Admin,HR
const getPayrollDashboard = async (req, res, next) => {
  try {
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();

    // Current period stats
    const currentPeriodStats = await Payroll.aggregate([
      { $match: { month: currentMonth, year: currentYear } },
      {
        $group: {
          _id: null,
          totalEmployees: { $sum: 1 },
          totalGrossSalary: { $sum: '$grossSalary' },
          totalNetSalary: { $sum: '$netSalary' },
          totalTax: { $sum: '$tax' }
        }
      }
    ]);

    // Status distribution
    const statusDistribution = await Payroll.aggregate([
      { $match: { month: currentMonth, year: currentYear } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Monthly trend (last 6 months)
    const monthlyTrend = await Payroll.aggregate([
      {
        $match: {
          $or: [
            { year: currentYear, month: { $lte: currentMonth } },
            { year: currentYear - 1, month: { $gt: currentMonth } }
          ]
        }
      },
      {
        $group: {
          _id: { month: '$month', year: '$year' },
          totalGrossSalary: { $sum: '$grossSalary' },
          totalNetSalary: { $sum: '$netSalary' },
          employeeCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 6 }
    ]);

    // Top departments by payroll
    const topDepartments = await Payroll.aggregate([
      { $match: { month: currentMonth, year: currentYear } },
      {
        $group: {
          _id: '$employeeDepartment',
          totalGrossSalary: { $sum: '$grossSalary' },
          employeeCount: { $sum: 1 }
        }
      },
      { $sort: { totalGrossSalary: -1 } },
      { $limit: 5 }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        currentPeriod: currentPeriodStats[0] || {},
        statusDistribution,
        monthlyTrend,
        topDepartments,
        period: { month: currentMonth, year: currentYear }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete payroll record
// @route   DELETE /api/payrolls/:id
// @access  Private/Admin
const deletePayroll = async (req, res, next) => {
  try {
    const payroll = await Payroll.findByIdAndDelete(req.params.id);

    if (!payroll) {
      return next(new AppError('No payroll record found with that ID', 404));
    }

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    next(error);
  }
};


module.exports = {
  getAllPayrolls,
  getEmployeePayroll,
  generatePayroll,
  updatePayroll,
  approvePayroll,
  processPayrollPayment,
  getPayrollByPeriod,
  getPayrollSummary,
  getPayrollDashboard,
  deletePayroll
};
