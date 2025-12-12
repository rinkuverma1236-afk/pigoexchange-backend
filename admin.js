const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// All routes protected and admin only
router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard', adminController.getDashboardStats);
router.get('/users', adminController.getAllUsers);
router.get('/users/:id', adminController.getUserDetails);
router.put('/users/:id/block', adminController.blockUser);
router.get('/transactions', adminController.getAllTransactions);
router.put('/withdrawal/:id/approve', adminController.approveWithdrawal);
router.get('/statistics', adminController.getStatistics);

module.exports = router;