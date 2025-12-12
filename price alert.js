const express = require('express');
const router = express.Router();
const priceAlertController = require('../controllers/priceAlertController');
const { protect } = require('../middleware/auth');

// All routes protected
router.use(protect);

router.post('/', priceAlertController.createPriceAlert);
router.get('/', priceAlertController.getPriceAlerts);
router.delete('/:id', priceAlertController.deletePriceAlert);

module.exports = router;