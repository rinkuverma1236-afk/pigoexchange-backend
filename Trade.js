const mongoose = require('mongoose');

const tradeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  pair: {
    type: String,
    required: true,
    uppercase: true
  },
  baseCurrency: {
    type: String,
    required: true,
    uppercase: true
  },
  quoteCurrency: {
    type: String,
    required: true,
    uppercase: true
  },
  type: {
    type: String,
    enum: ['buy', 'sell'],
    required: true
  },
  orderType: {
    type: String,
    enum: ['market', 'limit'],
    default: 'market'
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  executedPrice: {
    type: Number
  },
  total: {
    type: Number,
    required: true
  },
  fee: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'cancelled', 'failed'],
    default: 'pending'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  executedAt: {
    type: Date
  }
});

// Index for faster queries
tradeSchema.index({ userId: 1, createdAt: -1 });
tradeSchema.index({ pair: 1, status: 1 });

module.exports = mongoose.model('Trade', tradeSchema);