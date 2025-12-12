const User = require('../models/User');
const Trade = require('../models/Trade');
const Wallet = require('../models/Wallet');
const Payment = require('../models/Payment');
const KYC = require('../models/KYC');

// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
exports.getDashboardStats = async (req, res) => {
  try {
    // Total users
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const verifiedUsers = await User.countDocuments({ kycStatus: 'verified' });

    // Total trades
    const totalTrades = await Trade.countDocuments({ status: 'completed' });
    const tradeVolume = await Trade.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);

    // Pending KYC
    const pendingKYC = await KYC.countDocuments({ status: 'pending' });

    // Pending withdrawals
    const pendingWithdrawals = await Payment.countDocuments({
      type: 'withdrawal',
      status: 'processing'
    });

    // Today's stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayUsers = await User.countDocuments({
      createdAt: { $gte: today }
    });

    const todayTrades = await Trade.countDocuments({
      createdAt: { $gte: today },
      status: 'completed'
    });

    res.status(200).json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          active: activeUsers,
          verified: verifiedUsers,
          today: todayUsers
        },
        trades: {
          total: totalTrades,
          volume: tradeVolume[0]?.total || 0,
          today: todayTrades
        },
        pending: {
          kyc: pendingKYC,
          withdrawals: pendingWithdrawals
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res) => {
  try {
    const { limit = 50, skip = 0, search, kycStatus } = req.query;

    const query = {};

    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } }
      ];
    }

    if (kycStatus) {
      query.kycStatus = kycStatus;
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await User.countDocuments(query);

    res.status(200).json({
      success: true,
      count: users.length,
      total: totalCount,
      users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get user details
// @route   GET /api/admin/users/:id
// @access  Private/Admin
exports.getUserDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get wallet
    const wallet = await Wallet.findOne({ userId: id });

    // Get trade stats
    const tradeStats = await Trade.aggregate([
      { $match: { userId: user._id, status: 'completed' } },
      {
        $group: {
          _id: null,
          totalTrades: { $sum: 1 },
          totalVolume: { $sum: '$total' }
        }
      }
    ]);

    // Get KYC
    const kyc = await KYC.findOne({ userId: id });

    res.status(200).json({
      success: true,
      user,
      wallet,
      tradeStats: tradeStats[0] || { totalTrades: 0, totalVolume: 0 },
      kyc
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Block/Unblock user
// @route   PUT /api/admin/users/:id/block
// @access  Private/Admin
exports.blockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'unblocked' : 'blocked'} successfully`,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all transactions
// @route   GET /api/admin/transactions
// @access  Private/Admin
exports.getAllTransactions = async (req, res) => {
  try {
    const { limit = 50, skip = 0, type, status } = req.query;

    const query = {};

    if (type) {
      query.type = type;
    }

    if (status) {
      query.status = status;
    }

    const payments = await Payment.find(query)
      .populate('userId', 'email firstName lastName')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await Payment.countDocuments(query);

    res.status(200).json({
      success: true,
      count: payments.length,
      total: totalCount,
      transactions: payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Approve withdrawal
// @route   PUT /api/admin/withdrawal/:id/approve
// @access  Private/Admin
exports.approveWithdrawal = async (req, res) => {
  try {
    const { id } = req.params;
    const { txHash } = req.body;

    const payment = await Payment.findById(id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    if (payment.type !== 'withdrawal') {
      return res.status(400).json({
        success: false,
        message: 'Not a withdrawal request'
      });
    }

    payment.status = 'completed';
    payment.completedAt = Date.now();
    if (txHash) {
      payment.paymentDetails.txHash = txHash;
    }
    await payment.save();

    res.status(200).json({
      success: true,
      message: 'Withdrawal approved successfully',
      payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get platform statistics
// @route   GET /api/admin/statistics
// @access  Private/Admin
exports.getStatistics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const dateQuery = {};
    if (startDate) dateQuery.$gte = new Date(startDate);
    if (endDate) dateQuery.$lte = new Date(endDate);

    // User registrations over time
    const userRegistrations = await User.aggregate([
      { $match: dateQuery.createdAt ? { createdAt: dateQuery } : {} },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Trading volume over time
    const tradingVolume = await Trade.aggregate([
      {
        $match: {
          status: 'completed',
          ...(dateQuery.createdAt ? { createdAt: dateQuery } : {})
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          volume: { $sum: '$total' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      statistics: {
        userRegistrations,
        tradingVolume
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};