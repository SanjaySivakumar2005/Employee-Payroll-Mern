const express = require('express');
const router = express.Router();
const payrollController = require('../controllers/payrollController');
const { protect, restrictTo } = require('../middleware/auth');
const { body, param } = require('express-validator');
const { validateRequest } = require('../middleware/validateRequest');

// Apply authentication middleware to all routes
router.use(protect);

/**
 * @swagger
 * tags:
 *   name: Payrolls
 *   description: Payroll management and processing
 */

/**
 * @swagger
 * /api/payrolls:
 *   get:
 *     summary: Get all payroll records (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: month
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *         description: Filter by month
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Filter by year
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, submitted, approved, rejected]
 *         description: Filter by status
 *     responses:
 *       200:
 *         description: List of payroll records
 */
router.get(
  '/',
  restrictTo('admin', 'hr'),
  payrollController.getAllPayrolls
);

/**
 * @swagger
 * /api/payrolls/generate:
 *   post:
 *     summary: Generate payroll for employees (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - month
 *               - year
 *             properties:
 *               month:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 12
 *                 description: Payroll month (1-12)
 *               year:
 *                 type: integer
 *                 minimum: 2020
 *                 maximum: 2030
 *                 description: Payroll year
 *               employeeIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Specific employee IDs (optional, generates for all active employees if not provided)
 *               payPeriod:
 *                 type: string
 *                 enum: [monthly, bi-weekly, weekly]
 *                 default: monthly
 *                 description: Pay period type
 *     responses:
 *       201:
 *         description: Payroll generated successfully
 */
router.post(
  '/generate',
  restrictTo('admin', 'hr'),
  [
    body('month', 'Month is required and must be between 1 and 12')
      .isInt({ min: 1, max: 12 }),
    body('year', 'Year is required and must be between 2020 and 2030')
      .isInt({ min: 2020, max: 2030 }),
    body('employeeIds', 'Employee IDs must be an array')
      .optional()
      .isArray(),
    body('payPeriod', 'Pay period must be valid')
      .optional()
      .isIn(['monthly', 'bi-weekly', 'weekly'])
  ],
  validateRequest,
  payrollController.generatePayroll
);

/**
 * @swagger
 * /api/payrolls/employee/{employeeId}:
 *   get:
 *     summary: Get payroll records for a specific employee
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: employeeId
 *         required: true
 *         schema:
 *           type: string
 *         description: Employee ID
 *     responses:
 *       200:
 *         description: Employee payroll records
 */
router.get(
  '/employee/:employeeId',
  [
    param('employeeId', 'Invalid employee ID').isMongoId(),
    validateRequest
  ],
  payrollController.getEmployeePayroll
);

/**
 * @swagger
 * /api/payrolls/month/{month}/year/{year}:
 *   get:
 *     summary: Get payroll records by month and year (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: month
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *         description: Payroll month
 *       - in: path
 *         name: year
 *         required: true
 *         schema:
 *           type: integer
 *         description: Payroll year
 *     responses:
 *       200:
 *         description: Payroll records for the specified period
 */
router.get(
  '/month/:month/year/:year',
  restrictTo('admin', 'hr'),
  [
    param('month', 'Month must be between 1 and 12').isInt({ min: 1, max: 12 }),
    param('year', 'Year must be between 2020 and 2030').isInt({ min: 2020, max: 2030 }),
    validateRequest
  ],
  payrollController.getPayrollByPeriod
);

/**
 * @swagger
 * /api/payrolls/summary:
 *   get:
 *     summary: Get payroll summary statistics (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         schema:
 *           type: integer
 *         description: Filter by month
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Filter by year
 *       - in: query
 *         name: department
 *         schema:
 *           type: string
 *         description: Filter by department
 *     responses:
 *       200:
 *         description: Payroll summary statistics
 */
router.get(
  '/summary',
  restrictTo('admin', 'hr'),
  payrollController.getPayrollSummary
);

/**
 * @swagger
 * /api/payrolls/dashboard:
 *   get:
 *     summary: Get payroll dashboard statistics (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard statistics and analytics
 */
router.get(
  '/dashboard',
  restrictTo('admin', 'hr'),
  payrollController.getPayrollDashboard
);

/**
 * @swagger
 * /api/payrolls/{id}:
 *   get:
 *     summary: Get specific payroll record
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll record ID
 *     responses:
 *       200:
 *         description: Payroll record details
 */
router.get(
  '/:id',
  [
    param('id', 'Invalid payroll ID').isMongoId(),
    validateRequest
  ],
  payrollController.getEmployeePayroll
);

/**
 * @swagger
 * /api/payrolls/{id}:
 *   patch:
 *     summary: Update payroll record (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll record ID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               allowances:
 *                 type: object
 *                 description: Allowance updates
 *               deductions:
 *                 type: object
 *                 description: Deduction updates
 *               remarks:
 *                 type: string
 *                 description: Payroll remarks
 *     responses:
 *       200:
 *         description: Payroll updated successfully
 */
router.patch(
  '/:id',
  restrictTo('admin', 'hr'),
  [
    param('id', 'Invalid payroll ID').isMongoId(),
    validateRequest
  ],
  payrollController.updatePayroll
);

/**
 * @swagger
 * /api/payrolls/{id}/approve:
 *   patch:
 *     summary: Approve payroll (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll record ID
 *     responses:
 *       200:
 *         description: Payroll approved successfully
 */
router.patch(
  '/:id/approve',
  restrictTo('admin', 'hr'),
  [
    param('id', 'Invalid payroll ID').isMongoId(),
    validateRequest
  ],
  payrollController.approvePayroll
);

/**
 * @swagger
 * /api/payrolls/{id}/process-payment:
 *   patch:
 *     summary: Process payroll payment (Admin/HR only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - paymentMethod
 *             properties:
 *               paymentMethod:
 *                 type: string
 *                 enum: [bank_transfer, cash, check, direct_deposit]
 *                 description: Payment method
 *               transactionId:
 *                 type: string
 *                 description: Transaction ID for tracking
 *     responses:
 *       200:
 *         description: Payment processed successfully
 */
router.patch(
  '/:id/process-payment',
  restrictTo('admin', 'hr'),
  [
    param('id', 'Invalid payroll ID').isMongoId(),
    body('paymentMethod', 'Payment method is required')
      .isIn(['bank_transfer', 'cash', 'check', 'direct_deposit']),
    body('transactionId', 'Transaction ID must be a string')
      .optional()
      .isString(),
    validateRequest
  ],
  payrollController.processPayrollPayment
);

/**
 * @swagger
 * /api/payrolls/{id}:
 *   delete:
 *     summary: Delete payroll record (Admin only)
 *     tags: [Payrolls]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll record ID
 *     responses:
 *       204:
 *         description: Payroll deleted successfully
 */
router.delete(
  '/:id',
  restrictTo('admin'),
  [
    param('id', 'Invalid payroll ID').isMongoId(),
    validateRequest
  ],
  payrollController.deletePayroll
);

module.exports = router;
