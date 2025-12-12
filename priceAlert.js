const mongoose = require('mongoose');

const priceAlertSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  cryptocurrency: {
    type: String,
    required: true,
    uppercase: true
  },
  targetPrice: {
    type: Number,
    required: true
  },
  condition: {
    type: String,
    enum: ['above', 'below'],
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isTriggered: {
    type: Boolean,
    default: false
  },
  triggeredAt: {
    type: Date
  },
  notificationMethod: {
    type: String,
    enum: ['email', 'sms', 'push', 'all'],
    default: 'email'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for faster queries
priceAlertSchema.index({ userId: 1, isActive: 1 });
priceAlertSchema.index({ cryptocurrency: 1, isActive: 1 });

module.exports = mongoose.model('PriceAlert', priceAlertSchema);