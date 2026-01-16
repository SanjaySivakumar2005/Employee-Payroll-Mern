const { validationResult } = require('express-validator');
const AppError = require('../utils/appError');

// Middleware to validate request using express-validator
exports.validateRequest = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // Format errors for consistent response
    const errorMessages = errors.array().map(err => ({
      field: err.param,
      message: err.msg
    }));

    next(new AppError('Validation failed', 400, errorMessages));
  };
};
