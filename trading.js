const express = require('express');
const router = express.Router();
const tradingController = require('../controllers/tradingController');
const { protect } = require('../middleware/auth');

// All trading routes are protected
router.use(protect);

router.post('/buy', tradingController.buyOrder);
router.post('/sell', tradingController.sellOrder);
router.get('/orders', tradingController.getOrders);
router.get('/order/:id', tradingController.getOrderById);
router.delete('/order/:id', tradingController.cancelOrder);
router.get('/history', tradingController.getTradeHistory);

module.exports = router;