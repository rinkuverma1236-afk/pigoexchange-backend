const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  balances: [{
    currency: {
      type: String,
      required: true,
      uppercase: true
    },
    available: {
      type: Number,
      default: 0,
      min: 0
    },
    locked: {
      type: Number,
      default: 0,
      min: 0
    }
  }],
  transactions: [{
    type: {
      type: String,
      enum: ['deposit', 'withdrawal', 'trade', 'fee'],
      required: true
    },
    currency: {
      type: String,
      required: true,
      uppercase: true
    },
    amount: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'cancelled'],
      default: 'pending'
    },
    txHash: String,
    description: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Method to get balance for a currency
walletSchema.methods.getBalance = function(currency) {
  const balance = this.balances.find(b => b.currency === currency.toUpperCase());
  return balance || { currency: currency.toUpperCase(), available: 0, locked: 0 };
};

// Method to update balance
walletSchema.methods.updateBalance = async function(currency, amount, type = 'available') {
  const balanceIndex = this.balances.findIndex(b => b.currency === currency.toUpperCase());
  
  if (balanceIndex === -1) {
    this.balances.push({
      currency: currency.toUpperCase(),
      [type]: amount
    });
  } else {
    this.balances[balanceIndex][type] += amount;
    if (this.balances[balanceIndex][type] < 0) {
      throw new Error('Insufficient balance');
    }
  }
  
  this.updatedAt = Date.now();
  await this.save();
  return this;
};

// Index for faster queries
walletSchema.index({ userId: 1 });
walletSchema.index({ 'transactions.timestamp': -1 });

module.exports = mongoose.model('Wallet', walletSchema);