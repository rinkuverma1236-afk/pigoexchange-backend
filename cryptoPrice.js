const axios = require('axios');

const COINGECKO_API = process.env.COINGECKO_API_URL || 'https://api.coingecko.com/api/v3';

// Get crypto price in USD
exports.getCryptoPrice = async (symbol, vsCurrency = 'usd') => {
  try {
    const response = await axios.get(`${COINGECKO_API}/simple/price`, {
      params: {
        ids: symbol.toLowerCase(),
        vs_currencies: vsCurrency
      }
    });

    if (!response.data[symbol.toLowerCase()]) {
      throw new Error(`Price not found for ${symbol}`);
    }

    return response.data[symbol.toLowerCase()][vsCurrency];
  } catch (error) {
    console.error('Error fetching crypto price:', error.message);
    throw new Error('Failed to fetch crypto price');
  }
};

// Get multiple crypto prices
exports.getMultiplePrices = async (symbols, vsCurrency = 'usd') => {
  try {
    const ids = symbols.map(s => s.toLowerCase()).join(',');
    
    const response = await axios.get(`${COINGECKO_API}/simple/price`, {
      params: {
        ids,
        vs_currencies: vsCurrency,
        include_24hr_change: true
      }
    });

    return response.data;
  } catch (error) {
    console.error('Error fetching multiple crypto prices:', error.message);
    throw new Error('Failed to fetch crypto prices');
  }
};