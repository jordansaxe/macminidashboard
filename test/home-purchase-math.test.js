const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, minimumLegalDownPayment } = require('../public/home-purchase/math');

const rates = {
  '3yr_fixed': 4.74,
  '5yr_fixed': 4.59,
  '5yr_variable': 4.09,
};

function scenario(overrides = {}) {
  return {
    purchasePrice: 1000000,
    downPaymentPct: 10,
    depositPct: 5,
    personalContribution: 0,
    parentsContribution: 0,
    amortizationYears: 25,
    propertyTaxAnnual: 6000,
    legalFeesPurchase: 2000,
    appraisalFee: 400,
    adjustments: 1000,
    utilitiesMonthly: 250,
    insuranceMonthly: 100,
    ftbStatus: 'co',
    salePrice: 0,
    legalFeesSale: 1200,
    mortgagePayout: 0,
    mortgagePenalties: 0,
    reCommissionPct: 5,
    ...overrides,
  };
}

function closeTo(actual, expected, tolerance = 1) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} not within ${tolerance} of ${expected}`);
}

test('cash surplus is applied to down payment before reserve is shown', () => {
  const result = calculate(scenario({
    personalContribution: 350000,
  }), rates);

  assert.ok(result.optimizedDownAmt > result.effectiveMinDownAmt);
  closeTo(result.totalCashAvailable - result.fixedClosingCosts - result.cmhcPst - result.optimizedDownAmt, result.cashBalance, 1);
  assert.ok(result.cashBalance >= -1);
});

test('cash shortfall shows additional cash needed while keeping minimum down payment', () => {
  const result = calculate(scenario({
    personalContribution: 25000,
  }), rates);

  assert.equal(result.optimizedDownAmt, result.effectiveMinDownAmt);
  assert.ok(result.cashBalance < 0);
});

test('CMHC disappears when optimized down payment reaches 20%', () => {
  const result = calculate(scenario({
    downPaymentPct: 5,
    personalContribution: 230000,
  }), rates);

  assert.ok(result.optimizedDownPct >= 20);
  assert.equal(result.cmhcAmt, 0);
  assert.equal(result.cmhcPst, 0);
});

test('Ontario PST is included only when CMHC premium exists', () => {
  const insured = calculate(scenario({
    downPaymentPct: 10,
    personalContribution: 150000,
  }), rates);
  const uninsured = calculate(scenario({
    downPaymentPct: 20,
    personalContribution: 250000,
  }), rates);

  assert.ok(insured.cmhcAmt > 0);
  closeTo(insured.cmhcPst, insured.cmhcAmt * 0.08, 0.01);
  assert.equal(uninsured.cmhcAmt, 0);
  assert.equal(uninsured.cmhcPst, 0);
});

test('purchase price at or above 1.5M has no CMHC and requires 20% minimum down', () => {
  const result = calculate(scenario({
    purchasePrice: 1500000,
    downPaymentPct: 5,
    personalContribution: 400000,
  }), rates);

  assert.equal(minimumLegalDownPayment(1500000), 300000);
  assert.ok(result.effectiveMinDownAmt >= 300000);
  assert.equal(result.cmhcAmt, 0);
});

test('down payment below legal minimum is raised to legal minimum', () => {
  const result = calculate(scenario({
    purchasePrice: 1000000,
    downPaymentPct: 5,
    personalContribution: 150000,
  }), rates);

  assert.equal(result.legalMinDownAmt, 75000);
  assert.equal(result.effectiveMinDownAmt, 75000);
});

test('30-year insured mortgage applies 0.20% surcharge', () => {
  const insured25 = calculate(scenario({
    amortizationYears: 25,
    downPaymentPct: 10,
    personalContribution: 150000,
  }), rates);
  const insured30 = calculate(scenario({
    amortizationYears: 30,
    downPaymentPct: 10,
    personalContribution: 150000,
  }), rates);

  assert.ok(insured25.cmhcRate > 0);
  closeTo(insured30.cmhcRate - insured25.cmhcRate, 0.002, 0.000001);
});
