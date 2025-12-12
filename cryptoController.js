const axios = require('axios');

const COINGECKO_API = process.env.COINGECKO_API_URL || 'https://api.coingecko.com/api/v3';

// Cache for prices (to avoid hitting API limits)
let priceCache = {};
let lastUpdate = null;
const CACHE_DURATION = 30000; // 30 seconds

// @desc    Get all crypto prices
// @route   GET /api/crypto/prices
// @access  Public
exports.getAllPrices = async (req, res) => {
  try {
    const { vs_currency = 'usd', limit = 100 } = req.query;

    // Check cache
    const now = Date.now();
    if (priceCache[vs_currency] && lastUpdate && (now - lastUpdate < CACHE_DURATION)) {
      return res.status(200).json({
        success: true,
        cached: true,
        data: priceCache[vs_currency]
      });
    }

    const response = await axios.get(`${COINGECKO_API}/coins/markets`, {
      params: {
        vs_currency,
        order: 'market_cap_desc',
        per_page: limit,
        page: 1,
        sparkline: false,
        price_change_percentage: '1h,24h,7d'
      }
    });

    // Update cache
    priceCache[vs_currency] = response.data;
    lastUpdate = now;

    res.status(200).json({
      success: true,
      cached: false,
      data: response.data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get price by symbol
// @route   GET /api/crypto/price/:symbol
// @access  Public
exports.getPriceBySymbol = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { vs_currency = 'usd' } = req.query;

    const response = await axios.get(`${COINGECKO_API}/simple/price`, {
      params: {
        ids: symbol.toLowerCase(),
        vs_currencies: vs_currency,
        include_24hr_change: true,
        include_24hr_vol: true,
        include_market_cap: true
      }
    });

    if (!response.data[symbol.toLowerCase()]) {
      return res.status(404).json({
        success: false,
        message: 'Cryptocurrency not found'
      });
    }

    res.status(200).json({
      success: true,
      data: response.data[symbol.toLowerCase()]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get detailed market data
// @route   GET /api/crypto/market-data/:id
// @access  Public
exports.getMarketData = async (req, res) => {
  try {
    const { id } = req.params;

    const response = await axios.get(`${COINGECKO_API}/coins/${id}`, {
      params: {
        localization: false,
        tickers: false,
        community_data: true,
        developer_data: true,
        sparkline: true
      }
    });

    res.status(200).json({
      success: true,
      data: response.data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get trending coins
// @route   GET /api/crypto/trending
// @access  Public
exports.getTrending = async (req, res) => {
  try {
    const response = await axios.get(`${COINGECKO_API}/search/trending`);

    res.status(200).json({
      success: true,
      data: response.data.coins
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get top gainers
// @route   GET /api/crypto/top-gainers
// @access  Public
exports.getTopGainers = async (req, res) => {
  try {
    const { vs_currency = 'usd', limit = 10 } = req.query;

    const response = await axios.get(`${COINGECKO_API}/coins/markets`, {
      params: {
        vs_currency,
        order: 'price_change_percentage_24h_desc',
        per_page: limit,
        page: 1,
        sparkline: false
      }
    });

    // Filter only positive changes
    const gainers = response.data.filter(coin => coin.price_change_percentage_24h > 0);

    res.status(200).json({
      success: true,
      data: gainers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get top losers
// @route   GET /api/crypto/top-losers
// @access  Public
exports.getTopLosers = async (req, res) => {
  try {
    const { vs_currency = 'usd', limit = 10 } = req.query;

    const response = await axios.get(`${COINGECKO_API}/coins/markets`, {
      params: {
        vs_currency,
        order: 'price_change_percentage_24h_asc',
        per_page: limit,
        page: 1,
        sparkline: false
      }
    });

    // Filter only negative changes
    const losers = response.data.filter(coin => coin.price_change_percentage_24h < 0);

    res.status(200).json({
      success: true,
      data: losers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};