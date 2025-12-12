const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

// All wallet routes are protected
router.use(protect);

router.get('/', walletController.getWallet);
router.get('/balance/:currency', walletController.getBalance);
router.get('/transactions', walletController.getTransactions);
router.post('/deposit', walletController.deposit);
router.post('/withdraw', walletController.withdraw);

module.exports = router;