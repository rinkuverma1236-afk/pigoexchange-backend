const Payment = require('../models/Payment');
const Wallet = require('../models/Wallet');
const crypto = require('crypto');

// Generate unique order ID
const generateOrderId = () => {
  return 'ORD' + Date.now() + Math.random().toString(36).substr(2, 9).toUpperCase();
};

// @desc    Create deposit order
// @route   POST /api/payment/deposit
// @access  Private
exports.createDeposit = async (req, res) => {
  try {
    const { amount, method, currency = 'INR' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid amount'
      });
    }

    const orderId = generateOrderId();

    const payment = await Payment.create({
      userId: req.user.id,
      orderId,
      type: 'deposit',
      method,
      amount,
      currency,
      status: 'pending'
    });

    // In real implementation, integrate with Razorpay/Paytm
    // For now, return order details
    res.status(201).json({
      success: true,
      message: 'Deposit order created',
      payment: {
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Verify payment and credit wallet
// @route   POST /api/payment/verify
// @access  Private
exports.verifyPayment = async (req, res) => {
  try {
    const { orderId, gatewayPaymentId, gatewaySignature } = req.body;

    const payment = await Payment.findOne({ orderId, userId: req.user.id });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // In real implementation, verify signature from payment gateway
    // For demo, we'll mark as completed
    
    payment.status = 'completed';
    payment.gatewayPaymentId = gatewayPaymentId;
    payment.gatewaySignature = gatewaySignature;
    payment.completedAt = Date.now();
    await payment.save();

    // Credit wallet
    const wallet = await Wallet.findOne({ userId: req.user.id });
    await wallet.updateBalance(payment.currency, payment.amount);

    // Add transaction
    wallet.transactions.push({
      type: 'deposit',
      currency: payment.currency,
      amount: payment.amount,
      status: 'completed',
      description: `Deposit via ${payment.method}`
    });
    await wallet.save();

    res.status(200).json({
      success: true,
      message: 'Payment verified and wallet credited',
      payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Create withdrawal request
// @route   POST /api/payment/withdrawal
// @access  Private
exports.createWithdrawal = async (req, res) => {
  try {
    const { amount, method, currency = 'INR', paymentDetails } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid amount'
      });
    }

    // Check wallet balance
    const wallet = await Wallet.findOne({ userId: req.user.id });
    const balance = wallet.getBalance(currency);

    if (balance.available < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance'
      });
    }

    const orderId = generateOrderId();

    const payment = await Payment.create({
      userId: req.user.id,
      orderId,
      type: 'withdrawal',
      method,
      amount,
      currency,
      status: 'processing',
      paymentDetails
    });

    // Deduct from wallet
    await wallet.updateBalance(currency, -amount);

    // Add transaction
    wallet.transactions.push({
      type: 'withdrawal',
      currency: currency,
      amount: -amount,
      status: 'pending',
      description: `Withdrawal via ${method}`
    });
    await wallet.save();

    res.status(201).json({
      success: true,
      message: 'Withdrawal request created. Processing...',
      payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get payment history
// @route   GET /api/payment/history
// @access  Private
exports.getPaymentHistory = async (req, res) => {
  try {
    const { type, status, limit = 50, skip = 0 } = req.query;

    const query = { userId: req.user.id };

    if (type) {
      query.type = type;
    }

    if (status) {
      query.status = status;
    }

    const payments = await Payment.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await Payment.countDocuments(query);

    res.status(200).json({
      success: true,
      count: payments.length,
      total: totalCount,
      payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get payment by order ID
// @route   GET /api/payment/:orderId
// @access  Private
exports.getPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    const payment = await Payment.findOne({
      orderId,
      userId: req.user.id
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    res.status(200).json({
      success: true,
      payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};