const Trade = require('../models/Trade');
const Wallet = require('../models/Wallet');
const { getCryptoPrice } = require('../utils/cryptoPrice');

// @desc    Buy crypto
// @route   POST /api/trading/buy
// @access  Private
exports.buyOrder = async (req, res) => {
  try {
    const { baseCurrency, quoteCurrency, amount, orderType, limitPrice } = req.body;

    const pair = `${baseCurrency}/${quoteCurrency}`.toUpperCase();
    
    // Get current price
    let price;
    if (orderType === 'market') {
      price = await getCryptoPrice(baseCurrency);
    } else {
      price = limitPrice;
    }

    const total = amount * price;
    const fee = total * 0.002; // 0.2% trading fee
    const totalWithFee = total + fee;

    // Get wallet
    const wallet = await Wallet.findOne({ userId: req.user.id });
    
    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    // Check quote currency balance
    const balance = wallet.getBalance(quoteCurrency);
    if (balance.available < totalWithFee) {
      return res.status(400).json({
        success: false,
        message: `Insufficient ${quoteCurrency} balance`
      });
    }

    // Create trade
    const trade = await Trade.create({
      userId: req.user.id,
      pair,
      baseCurrency: baseCurrency.toUpperCase(),
      quoteCurrency: quoteCurrency.toUpperCase(),
      type: 'buy',
      orderType,
      amount,
      price,
      executedPrice: price,
      total: totalWithFee,
      fee,
      status: orderType === 'market' ? 'completed' : 'pending',
      executedAt: orderType === 'market' ? Date.now() : null
    });

    if (orderType === 'market') {
      // Update wallet balances
      await wallet.updateBalance(quoteCurrency, -totalWithFee);
      await wallet.updateBalance(baseCurrency, amount);

      // Add transaction records
      wallet.transactions.push({
        type: 'trade',
        currency: baseCurrency.toUpperCase(),
        amount: amount,
        status: 'completed',
        description: `Buy ${amount} ${baseCurrency} at ${price} ${quoteCurrency}`
      });

      wallet.transactions.push({
        type: 'fee',
        currency: quoteCurrency.toUpperCase(),
        amount: -fee,
        status: 'completed',
        description: `Trading fee for ${pair}`
      });

      await wallet.save();
    }

    res.status(201).json({
      success: true,
      message: orderType === 'market' ? 'Buy order executed successfully' : 'Buy order placed successfully',
      trade
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Sell crypto
// @route   POST /api/trading/sell
// @access  Private
exports.sellOrder = async (req, res) => {
  try {
    const { baseCurrency, quoteCurrency, amount, orderType, limitPrice } = req.body;

    const pair = `${baseCurrency}/${quoteCurrency}`.toUpperCase();
    
    // Get current price
    let price;
    if (orderType === 'market') {
      price = await getCryptoPrice(baseCurrency);
    } else {
      price = limitPrice;
    }

    const total = amount * price;
    const fee = total * 0.002; // 0.2% trading fee
    const totalAfterFee = total - fee;

    // Get wallet
    const wallet = await Wallet.findOne({ userId: req.user.id });
    
    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found'
      });
    }

    // Check base currency balance
    const balance = wallet.getBalance(baseCurrency);
    if (balance.available < amount) {
      return res.status(400).json({
        success: false,
        message: `Insufficient ${baseCurrency} balance`
      });
    }

    // Create trade
    const trade = await Trade.create({
      userId: req.user.id,
      pair,
      baseCurrency: baseCurrency.toUpperCase(),
      quoteCurrency: quoteCurrency.toUpperCase(),
      type: 'sell',
      orderType,
      amount,
      price,
      executedPrice: price,
      total: totalAfterFee,
      fee,
      status: orderType === 'market' ? 'completed' : 'pending',
      executedAt: orderType === 'market' ? Date.now() : null
    });

    if (orderType === 'market') {
      // Update wallet balances
      await wallet.updateBalance(baseCurrency, -amount);
      await wallet.updateBalance(quoteCurrency, totalAfterFee);

      // Add transaction records
      wallet.transactions.push({
        type: 'trade',
        currency: baseCurrency.toUpperCase(),
        amount: -amount,
        status: 'completed',
        description: `Sell ${amount} ${baseCurrency} at ${price} ${quoteCurrency}`
      });

      wallet.transactions.push({
        type: 'fee',
        currency: quoteCurrency.toUpperCase(),
        amount: -fee,
        status: 'completed',
        description: `Trading fee for ${pair}`
      });

      await wallet.save();
    }

    res.status(201).json({
      success: true,
      message: orderType === 'market' ? 'Sell order executed successfully' : 'Sell order placed successfully',
      trade
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all orders
// @route   GET /api/trading/orders
// @access  Private
exports.getOrders = async (req, res) => {
  try {
    const { status, limit = 50, skip = 0 } = req.query;

    const query = { userId: req.user.id };
    if (status) {
      query.status = status;
    }

    const orders = await Trade.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await Trade.countDocuments(query);

    res.status(200).json({
      success: true,
      count: orders.length,
      total: totalCount,
      orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get order by ID
// @route   GET /api/trading/order/:id
// @access  Private
exports.getOrderById = async (req, res) => {
  try {
    const order = await Trade.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.status(200).json({
      success: true,
      order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Cancel order
// @route   DELETE /api/trading/order/:id
// @access  Private
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Trade.findOne({
      _id: req.params.id,
      userId: req.user.id,
      status: 'pending'
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or already executed'
      });
    }

    order.status = 'cancelled';
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get trade history
// @route   GET /api/trading/history
// @access  Private
exports.getTradeHistory = async (req, res) => {
  try {
    const { pair, startDate, endDate, limit = 50, skip = 0 } = req.query;

    const query = {
      userId: req.user.id,
      status: 'completed'
    };

    if (pair) {
      query.pair = pair.toUpperCase();
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const history = await Trade.find(query)
      .sort({ executedAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await Trade.countDocuments(query);

    res.status(200).json({
      success: true,
      count: history.length,
      total: totalCount,
      history
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};