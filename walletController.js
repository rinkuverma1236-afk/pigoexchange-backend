const Wallet = require('../models/Wallet');
const OTP = require('../models/OTP');
const { sendOTPEmail } = require('../utils/emailService');
const { generateOTP } = require('../utils/otpGenerator');

// @desc    Get user wallet
// @route   GET /api/wallet
// @access  Private
exports.getWallet = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      wallet = await Wallet.create({
        userId: req.user.id,
        balances: []
      });
    }

    res.status(200).json({
      success: true,
      wallet
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get balance for specific currency
// @route   GET /api/wallet/balance/:currency
// @access  Private
exports.getBalance = async (req, res) => {
  try {
    const { currency } = req.params;
    const wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    const balance = wallet.getBalance(currency);

    res.status(200).json({
      success: true,
      balance
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get transaction history
// @route   GET /api/wallet/transactions
// @access  Private
exports.getTransactions = async (req, res) => {
  try {
    const { limit = 50, skip = 0, type, currency } = req.query;
    
    const wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    let transactions = wallet.transactions;

    // Filter by type
    if (type) {
      transactions = transactions.filter(t => t.type === type);
    }

    // Filter by currency
    if (currency) {
      transactions = transactions.filter(t => t.currency.toUpperCase() === currency.toUpperCase());
    }

    // Sort by timestamp (newest first)
    transactions.sort((a, b) => b.timestamp - a.timestamp);

    // Pagination
    const paginatedTransactions = transactions.slice(parseInt(skip), parseInt(skip) + parseInt(limit));

    res.status(200).json({
      success: true,
      count: transactions.length,
      transactions: paginatedTransactions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Deposit funds
// @route   POST /api/wallet/deposit
// @access  Private
exports.deposit = async (req, res) => {
  try {
    const { currency, amount, txHash } = req.body;

    if (!currency || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid deposit details'
      });
    }

    const wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    // Add transaction
    wallet.transactions.push({
      type: 'deposit',
      currency: currency.toUpperCase(),
      amount,
      status: 'completed',
      txHash,
      description: `Deposit ${amount} ${currency.toUpperCase()}`
    });

    // Update balance
    await wallet.updateBalance(currency, amount);

    res.status(200).json({
      success: true,
      message: 'Deposit successful',
      wallet
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Withdraw funds
// @route   POST /api/wallet/withdraw
// @access  Private
exports.withdraw = async (req, res) => {
  try {
    const { currency, amount, address, otp } = req.body;

    if (!currency || !amount || !address || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid withdrawal details'
      });
    }

    // Verify OTP for withdrawal
    if (!otp) {
      // Send OTP
      const otpCode = generateOTP();
      const otpExpiry = new Date(Date.now() + process.env.OTP_EXPIRE_MINUTES * 60 * 1000);

      await OTP.create({
        email: req.user.email,
        otp: otpCode,
        type: 'withdrawal',
        expiresAt: otpExpiry
      });

      await sendOTPEmail(req.user.email, otpCode, 'withdrawal');

      return res.status(200).json({
        success: true,
        message: 'OTP sent to your email. Please verify to complete withdrawal.',
        requiresOTP: true
      });
    }

    // Verify OTP
    const otpRecord = await OTP.findOne({
      email: req.user.email,
      otp,
      type: 'withdrawal',
      isUsed: false,
      expiresAt: { $gt: Date.now() }
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP'
      });
    }

    const wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    // Check balance
    const balance = wallet.getBalance(currency);
    if (balance.available < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance'
      });
    }

    // Calculate fee (0.1%)
    const fee = amount * 0.001;
    const totalAmount = amount + fee;

    if (balance.available < totalAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance including fees'
      });
    }

    // Add transaction
    wallet.transactions.push({
      type: 'withdrawal',
      currency: currency.toUpperCase(),
      amount: -totalAmount,
      status: 'completed',
      description: `Withdrawal ${amount} ${currency.toUpperCase()} to ${address}`
    });

    // Update balance
    await wallet.updateBalance(currency, -totalAmount);

    // Mark OTP as used
    otpRecord.isUsed = true;
    await otpRecord.save();

    res.status(200).json({
      success: true,
      message: 'Withdrawal successful',
      wallet,
      fee
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};