const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const RATEHUB_URL = 'https://www.ratehub.ca/banks/td-bank-mortgage-rates';
const CACHE_PATH = path.join(__dirname, '../data/td-rates-cache.json');

let cachedRates = null;

function loadCache() {
  try {
    if (fs.existsSync(CACHE_PATH)) {
      cachedRates = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
      console.log('Loaded TD rates from cache, dated', cachedRates.updatedAt);
    }
  } catch (e) {
    console.error('Failed to load rates cache:', e.message);
  }
}

function saveCache(data) {
  try {
    fs.writeFileSync(CACHE_PATH, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Failed to save rates cache:', e.message);
  }
}

async function fetchTDRates() {
  try {
    const res = await fetch(RATEHUB_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-CA,en;q=0.9',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const html = await res.text();
    const $ = cheerio.load(html);

    // Find the table row for TD Bank — it must contain both "TD Bank" text
    // and rate cells (class containing "rateCell")
    let tdRow = null;
    $('tr').each((_, row) => {
      const $row = $(row);
      if ($row.text().includes('TD Bank') && $row.find('[class*="rateCell"]').length >= 2) {
        tdRow = row;
        return false;
      }
    });

    if (!tdRow) throw new Error('Could not find TD Bank row in comparison table');

    // Column order on Ratehub TD page: 5yr fixed | 5yr variable | 3yr fixed
    const rateValues = [];
    $(tdRow).find('p[class*="rh-title-2xl"]').each((_, p) => {
      const m = $(p).text().match(/(\d+\.\d+)\s*%/);
      if (m) rateValues.push(parseFloat(m[1]));
    });

    if (rateValues.length < 3) {
      throw new Error(`Only found ${rateValues.length} rate values, expected 3`);
    }

    const found = {
      '3yr_fixed': rateValues[2],   // 3rd column
      '5yr_fixed': rateValues[0],   // 1st column
      '5yr_variable': rateValues[1], // 2nd column
    };

    const result = {
      rates: found,
      updatedAt: new Date().toISOString(),
      stale: false,
      source: 'ratehub',
    };

    cachedRates = result;
    saveCache(result);
    console.log('TD rates refreshed:', found);
    return result;

  } catch (err) {
    console.error('TD rate fetch failed:', err.message);
    if (cachedRates) {
      console.log('Serving stale cached rates');
      return { ...cachedRates, stale: true };
    }
    return {
      rates: { '3yr_fixed': null, '5yr_fixed': null, '5yr_variable': null },
      updatedAt: null,
      stale: true,
      error: err.message,
    };
  }
}

function getRates() {
  return cachedRates || {
    rates: { '3yr_fixed': null, '5yr_fixed': null, '5yr_variable': null },
    updatedAt: null,
    stale: true,
  };
}

module.exports = { fetchTDRates, getRates, loadCache };
