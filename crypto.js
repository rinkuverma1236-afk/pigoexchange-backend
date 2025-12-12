const express = require('express');
const router = express.Router();
const cryptoController = require('../controllers/cryptoController');

// Public routes (no authentication needed for prices)
router.get('/prices', cryptoController.getAllPrices);
router.get('/price/:symbol', cryptoController.getPriceBySymbol);
router.get('/market-data/:id', cryptoController.getMarketData);
router.get('/trending', cryptoController.getTrending);
router.get('/top-gainers', cryptoController.getTopGainers);
router.get('/top-losers', cryptoController.getTopLosers);

module.exports = router;