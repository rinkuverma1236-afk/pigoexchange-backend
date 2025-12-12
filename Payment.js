const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

// All routes protected
router.use(protect);

router.post('/deposit', paymentController.createDeposit);
router.post('/verify', paymentController.verifyPayment);
router.post('/withdrawal', paymentController.createWithdrawal);
router.get('/history', paymentController.getPaymentHistory);
router.get('/:orderId', paymentController.getPayment);

module.exports = router;