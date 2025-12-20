const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const kycController = require('./controllers/kycController');
const { protect, authorize } = require('./middleware/auth');

/**
 * Middleware to handle validation errors
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  next();
};

/**
 * Rate limiter for KYC submission (max 5 requests per 15 minutes per user)
 */
const kycSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many KYC submissions, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.user?.role === 'admin' // Skip rate limiting for admins
});

/**
 * Rate limiter for admin review (max 100 requests per 15 minutes)
 */
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests, please try again later'
});

// ==================== USER ROUTES ====================

/**
 * POST /submit
 * Submit KYC information with validation
 */
router.post(
  '/submit',
  protect,
  kycSubmitLimiter,
  [
    body('firstName')
      .trim()
      .notEmpty()
      .withMessage('First name is required')
      .isLength({ min: 2, max: 50 })
      .withMessage('First name must be between 2 and 50 characters'),
    body('lastName')
      .trim()
      .notEmpty()
      .withMessage('Last name is required')
      .isLength({ min: 2, max: 50 })
      .withMessage('Last name must be between 2 and 50 characters'),
    body('email')
      .trim()
      .isEmail()
      .withMessage('Valid email is required'),
    body('documentType')
      .notEmpty()
      .withMessage('Document type is required')
      .isIn(['passport', 'drivers_license', 'national_id', 'aadhar'])
      .withMessage('Invalid document type'),
    body('documentNumber')
      .trim()
      .notEmpty()
      .withMessage('Document number is required')
      .isLength({ min: 5, max: 20 })
      .withMessage('Document number must be between 5 and 20 characters'),
    body('dateOfBirth')
      .isISO8601()
      .withMessage('Valid date of birth is required'),
    body('address')
      .trim()
      .notEmpty()
      .withMessage('Address is required')
      .isLength({ min: 10, max: 200 })
      .withMessage('Address must be between 10 and 200 characters'),
    body('city')
      .trim()
      .notEmpty()
      .withMessage('City is required'),
    body('country')
      .trim()
      .notEmpty()
      .withMessage('Country is required')
  ],
  handleValidationErrors,
  kycController.submitKYC
);

/**
 * GET /status
 * Get KYC status for current user
 */
router.get(
  '/status',
  protect,
  kycController.getKYCStatus
);

/**
 * GET /details
 * Get KYC details for current user
 */
router.get(
  '/details',
  protect,
  kycController.getKYCDetails
);

// ==================== ADMIN ROUTES ====================

/**
 * GET /admin/pending
 * Get all pending KYC submissions with pagination
 * Query params: page (default: 1), limit (default: 10)
 */
router.get(
  '/admin/pending',
  protect,
  authorize('admin'),
  adminLimiter,
  [
    param('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    param('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100')
  ],
  handleValidationErrors,
  kycController.getPendingKYCs
);

/**
 * PUT /admin/review/:id
 * Review and approve/reject KYC submission
 * Body: { status: 'approved' | 'rejected', remarks?: string }
 */
router.put(
  '/admin/review/:id',
  protect,
  authorize('admin'),
  adminLimiter,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid KYC ID'),
    body('status')
      .notEmpty()
      .withMessage('Status is required')
      .isIn(['approved', 'rejected'])
      .withMessage('Status must be approved or rejected'),
    body('remarks')
      .optional()
      .trim()
      .isLength({ min: 5, max: 500 })
      .withMessage('Remarks must be between 5 and 500 characters')
  ],
  handleValidationErrors,
  kycController.reviewKYC
);

module.exports = router;