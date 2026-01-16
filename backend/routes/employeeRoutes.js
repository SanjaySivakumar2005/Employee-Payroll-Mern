const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employeeController');
const { auth, authorize } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(auth);

// Admin and HR only routes
router.use(authorize('admin', 'hr'));

router
  .route('/')
  .get(employeeController.getAllEmployees)
  .post(employeeController.createEmployee);

router
  .route('/:id')
  .get(employeeController.getEmployee)
  .patch(employeeController.updateEmployee)
  .delete(authorize('admin'), employeeController.deleteEmployee);

// Department routes
router.get('/department/:department', employeeController.getEmployeesByDepartment);

module.exports = router;
