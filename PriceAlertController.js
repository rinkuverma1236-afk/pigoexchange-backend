const PriceAlert = require('../models/PriceAlert');
const { getCryptoPrice } = require('../utils/cryptoPrice');
const { sendOTPEmail } = require('../utils/emailService');

// @desc    Create price alert
// @route   POST /api/price-alerts
// @access  Private
exports.createPriceAlert = async (req, res) => {
  try {
    const { cryptocurrency, targetPrice, condition, notificationMethod } = req.body;

    if (!['above', 'below'].includes(condition)) {
      return res.status(400).json({
        success: false,
        message: 'Condition must be "above" or "below"'
      });
    }

    const alert = await PriceAlert.create({
      userId: req.user.id,
      cryptocurrency: cryptocurrency.toUpperCase(),
      targetPrice,
      condition,
      notificationMethod: notificationMethod || 'email'
    });

    res.status(201).json({
      success: true,
      message: 'Price alert created successfully',
      alert
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all price alerts
// @route   GET /api/price-alerts
// @access  Private
exports.getPriceAlerts = async (req, res) => {
  try {
    const { activeOnly } = req.query;

    const query = { userId: req.user.id };

    if (activeOnly === 'true') {
      query.isActive = true;
      query.isTriggered = false;
    }

    const alerts = await PriceAlert.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: alerts.length,
      alerts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Delete price alert
// @route   DELETE /api/price-alerts/:id
// @access  Private
exports.deletePriceAlert = async (req, res) => {
  try {
    const { id } = req.params;

    const alert = await PriceAlert.findOneAndDelete({
      _id: id,
      userId: req.user.id
    });

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Alert deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Check price alerts (cron job function)
// @access  Internal
exports.checkPriceAlerts = async () => {
  try {
    const activeAlerts = await PriceAlert.find({
      isActive: true,
      isTriggered: false
    }).populate('userId', 'email');

    for (const alert of activeAlerts) {
      try {
        const currentPrice = await getCryptoPrice(alert.cryptocurrency.toLowerCase(), 'usd');

        let shouldTrigger = false;

        if (alert.condition === 'above' && currentPrice >= alert.targetPrice) {
          shouldTrigger = true;
        } else if (alert.condition === 'below' && currentPrice <= alert.targetPrice) {
          shouldTrigger = true;
        }

        if (shouldTrigger) {
          alert.isTriggered = true;
          alert.isActive = false;
          alert.triggeredAt = Date.now();
          await alert.save();

          // Send notification
          const message = `Price Alert: ${alert.cryptocurrency} has ${alert.condition === 'above' ? 'reached' : 'dropped to'} $${currentPrice}. Your target was $${alert.targetPrice}.`;

          if (alert.notificationMethod === 'email' || alert.notificationMethod === 'all') {
            // Send email notification
            console.log(`Sending alert to ${alert.userId.email}: ${message}`);
          }
        }
      } catch (error) {
        console.error(`Error checking alert ${alert._id}:`, error);
      }
    }
  } catch (error) {
    console.error('Error in checkPriceAlerts:', error);
  }
};