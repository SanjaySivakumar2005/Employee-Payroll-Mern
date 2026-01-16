const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const {
  getAllEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getEmployeesByDepartment
} = require('../controllers/employeeController');

const router = express.Router();

// Get all employees (HR and Admin only)
router.get('/', auth, authorize('hr', 'admin'), getAllEmployees);

// Get single employee
router.get('/:id', auth, getEmployee);

// Create new employee (HR and Admin only)
router.post('/', auth, authorize('hr', 'admin'), createEmployee);

// Update employee (HR and Admin only)
router.put('/:id', auth, authorize('hr', 'admin'), updateEmployee);

// Delete employee (Admin only)
router.delete('/:id', auth, authorize('admin'), deleteEmployee);

// Get employees by department (HR and Admin only)
router.get('/department/:dept', auth, authorize('hr', 'admin'), getEmployeesByDepartment);

module.exports = router;
