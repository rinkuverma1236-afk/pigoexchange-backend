const express = require('express');
const router = express.Router();
const kycController = require('../controllers/kycController');
const { protect, authorize } = require('../middleware/auth');

// User routes
router.post('/submit', protect, kycController.submitKYC);
router.get('/status', protect, kycController.getKYCStatus);
router.get('/details', protect, kycController.getKYCDetails);

// Admin routes
router.get('/admin/pending', protect, authorize('admin'), kycController.getPendingKYCs);
router.put('/admin/review/:id', protect, authorize('admin'), kycController.reviewKYC);

module.exports = router;