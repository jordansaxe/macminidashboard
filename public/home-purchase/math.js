(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DashboardMortgageMath = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const INSURED_PRICE_LIMIT = 1500000;
  const ONTARIO_CMHC_PST = 0.08;
  const CMHC_AMORTIZATION_SURCHARGE = 0.002;

  function monthlyPayment(principal, annualRatePct, amortYears) {
    if (!principal || !annualRatePct || !amortYears) return 0;
    const r = Math.pow(1 + annualRatePct / 200, 1 / 6) - 1;
    const n = amortYears * 12;
    return principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  function minimumLegalDownPayment(purchasePrice) {
    if (!purchasePrice) return 0;
    if (purchasePrice >= INSURED_PRICE_LIMIT) return purchasePrice * 0.20;
    if (purchasePrice <= 500000) return purchasePrice * 0.05;
    return 25000 + (purchasePrice - 500000) * 0.10;
  }

  function cmhcPremiumRate(purchasePrice, downAmt, amortYears) {
    if (!purchasePrice || purchasePrice >= INSURED_PRICE_LIMIT) return 0;

    const baseMortgage = Math.max(purchasePrice - downAmt, 0);
    const ltv = baseMortgage / purchasePrice;
    if (ltv <= 0.80) return 0;

    let rate = 0;
    if (ltv <= 0.85) rate = 0.028;
    else if (ltv <= 0.90) rate = 0.031;
    else if (ltv <= 0.95) rate = 0.040;
    else rate = 0.040;

    if (amortYears > 25) rate += CMHC_AMORTIZATION_SURCHARGE;
    return rate;
  }

  function cmhcPremium(purchasePrice, downAmt, amortYears) {
    const baseMortgage = Math.max(purchasePrice - downAmt, 0);
    return baseMortgage * cmhcPremiumRate(purchasePrice, downAmt, amortYears);
  }

  function lttBase(price) {
    let t = 0;
    if (price > 0)       t += Math.min(price, 55000)            * 0.005;
    if (price > 55000)   t += Math.min(price - 55000, 195000)   * 0.010;
    if (price > 250000)  t += Math.min(price - 250000, 150000)  * 0.015;
    if (price > 400000)  t += Math.min(price - 400000, 1600000) * 0.020;
    if (price > 2000000) t += (price - 2000000)                 * 0.025;
    return t;
  }

  function calcLTT(price, ftbStatus) {
    const ontario = lttBase(price);
    const toronto = lttBase(price);
    const base = ontario + toronto;
    if (ftbStatus === 'none') return base;
    return base - Math.min(ontario, 4000) - Math.min(toronto, 4475);
  }

  function optimizeDownPayment({ purchasePrice, effectiveMinDown, cashAvailableForDownBeforePst, amortizationYears }) {
    if (cashAvailableForDownBeforePst < effectiveMinDown) return effectiveMinDown;

    let downAmt = Math.min(purchasePrice, cashAvailableForDownBeforePst);
    for (let i = 0; i < 20; i += 1) {
      const premium = cmhcPremium(purchasePrice, downAmt, amortizationYears);
      const pst = premium * ONTARIO_CMHC_PST;
      const next = Math.min(purchasePrice, Math.max(effectiveMinDown, cashAvailableForDownBeforePst - pst));
      if (Math.abs(next - downAmt) < 0.01) return next;
      downAmt = next;
    }
    return downAmt;
  }

  function calculate(inp, rates) {
    const {
      purchasePrice = 0,
      downPaymentPct = 0,
      depositPct = 0,
      personalContribution = 0,
      parentsContribution = 0,
      amortizationYears = 0,
      propertyTaxAnnual = 0,
      legalFeesPurchase = 0,
      appraisalFee = 0,
      adjustments = 0,
      utilitiesMonthly = 0,
      insuranceMonthly = 0,
      ftbStatus = 'none',
      salePrice = 0,
      legalFeesSale = 0,
      mortgagePayout = 0,
      mortgagePenalties = 0,
      reCommissionPct = 0,
    } = inp;

    const targetDownAmt = purchasePrice * (downPaymentPct / 100);
    const legalMinDownAmt = minimumLegalDownPayment(purchasePrice);
    const effectiveMinDownAmt = Math.min(purchasePrice, Math.max(targetDownAmt, legalMinDownAmt));
    const effectiveMinDownPct = purchasePrice ? (effectiveMinDownAmt / purchasePrice) * 100 : 0;
    const depositAmt = purchasePrice * ((depositPct || 0) / 100);
    const personal = personalContribution || 0;
    const parents = parentsContribution || 0;
    const totalContrib = personal + parents;

    const legalTaxPurchase = legalFeesPurchase * 0.13;
    const lttAmt = calcLTT(purchasePrice, ftbStatus);
    const fixedClosingCosts = legalFeesPurchase + legalTaxPurchase + appraisalFee + lttAmt + adjustments;

    const commissions = salePrice * (reCommissionPct / 100) * 1.13;
    const saleLegalTax = legalFeesSale * 0.13;
    const netProceeds = salePrice - legalFeesSale - saleLegalTax - mortgagePayout - mortgagePenalties - commissions;
    const totalCashAvailable = netProceeds + totalContrib;
    const cashAvailableForDownBeforePst = totalCashAvailable - fixedClosingCosts;

    const optimizedDownAmt = optimizeDownPayment({
      purchasePrice,
      effectiveMinDown: effectiveMinDownAmt,
      cashAvailableForDownBeforePst,
      amortizationYears,
    });
    const optimizedDownPct = purchasePrice ? (optimizedDownAmt / purchasePrice) * 100 : 0;
    const baseMortgageAmt = Math.max(purchasePrice - optimizedDownAmt, 0);
    const ltv = purchasePrice ? baseMortgageAmt / purchasePrice : 0;
    const cmhcRate = cmhcPremiumRate(purchasePrice, optimizedDownAmt, amortizationYears);
    const cmhcAmt = baseMortgageAmt * cmhcRate;
    const cmhcPst = cmhcAmt * ONTARIO_CMHC_PST;
    const mortgageAmt = baseMortgageAmt + cmhcAmt;
    const totalCashRequired = optimizedDownAmt + fixedClosingCosts + cmhcPst;
    const cashBalance = totalCashAvailable - totalCashRequired;

    const depositCredit = Math.min(depositAmt, optimizedDownAmt);
    const remainingDown = Math.max(optimizedDownAmt - depositCredit, 0);
    const monthlyTax = propertyTaxAnnual / 12;
    const monthlyMaint = (purchasePrice * 0.01) / 12;

    const byRate = {};
    for (const key of ['3yr_fixed', '5yr_fixed', '5yr_variable']) {
      const rate = rates[key];
      const payment = rate ? monthlyPayment(mortgageAmt, rate, amortizationYears) : null;
      byRate[key] = {
        payment,
        total: payment ? payment + monthlyMaint + utilitiesMonthly + monthlyTax + insuranceMonthly : null,
      };
    }

    return {
      targetDownAmt,
      legalMinDownAmt,
      effectiveMinDownAmt,
      effectiveMinDownPct,
      depositAmt,
      personal,
      parents,
      totalContrib,
      optimizedDownAmt,
      optimizedDownPct,
      baseMortgageAmt,
      ltv,
      cmhcRate,
      cmhcAmt,
      cmhcPst,
      mortgageAmt,
      legalTaxPurchase,
      lttAmt,
      fixedClosingCosts,
      totalCashRequired,
      monthlyTax,
      monthlyMaint,
      byRate,
      commissions,
      saleLegalTax,
      netProceeds,
      totalCashAvailable,
      cashAvailableForDownBeforePst,
      cashBalance,
      depositCredit,
      remainingDown,
    };
  }

  function compRange(comps) {
    if (!comps || comps.length === 0) return null;
    const valid = comps.filter(c => typeof c === 'number' && c > 0);
    if (valid.length === 0) return null;
    return {
      low: Math.min(...valid),
      high: Math.max(...valid),
      mid: valid.reduce((a, b) => a + b, 0) / valid.length,
    };
  }

  // Binary search assumes cashBalance increases monotonically with salePrice.
  function solveSalePrice(inp, rates, targetBalance) {
    let lo = 0, hi = 3_000_000; // covers realistic Toronto resale prices
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const result = calculate({ ...inp, salePrice: mid }, rates);
      if (result.cashBalance < targetBalance) lo = mid;
      else hi = mid;
    }
    return Math.round((lo + hi) / 2);
  }

  return {
    calculate,
    calcLTT,
    cmhcPremium,
    cmhcPremiumRate,
    minimumLegalDownPayment,
    monthlyPayment,
    compRange,
    solveSalePrice,
  };
});
