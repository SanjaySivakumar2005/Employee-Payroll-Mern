const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const {
  getAllPayrolls,
  getEmployeePayroll,
  generatePayroll,
  updatePayroll,
  processPayroll,
  payPayroll,
  getPayrollSummary
} = require('../controllers/payrollController');

const router = express.Router();

// Get all payroll records (HR and Admin only)
router.get('/', auth, authorize('hr', 'admin'), getAllPayrolls);

// Get payroll records for a specific employee
router.get('/employee/:employeeId', auth, getEmployeePayroll);

// Generate payroll for employees (HR and Admin only)
router.post('/generate', auth, authorize('hr', 'admin'), generatePayroll);

// Update payroll record (HR and Admin only)
router.put('/:id', auth, authorize('hr', 'admin'), updatePayroll);

// Process payroll (mark as processed) (HR and Admin only)
router.patch('/:id/process', auth, authorize('hr', 'admin'), processPayroll);

// Mark payroll as paid (HR and Admin only)
router.patch('/:id/pay', auth, authorize('hr', 'admin'), payPayroll);

// Get payroll summary statistics (HR and Admin only)
router.get('/summary/stats', auth, authorize('hr', 'admin'), getPayrollSummary);

module.exports = router;
