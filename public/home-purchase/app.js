// ── Formatting ───────────────────────────────────────────────────────────────
function fmt(n) {
  if (n == null || isNaN(n)) return '—';
  const abs = Math.abs(n);
  const s = abs.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '(' : '') + '$' + s + (n < 0 ? ')' : '');
}
function fmtPct(n) { return n != null ? n.toFixed(2) + '%' : '—'; }
function parseMoney(value) {
  if (value == null) return 0;
  const raw = String(value).trim();
  const isNegative = raw.startsWith('(') && raw.endsWith(')');
  const cleaned = raw.replace(/[$,\s()]/g, '');
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed)) return 0;
  return isNegative ? -parsed : parsed;
}
function formatMoneyInputValue(value) {
  if (value == null || value === '') return '';
  const n = typeof value === 'number' ? value : parseMoney(value);
  if (isNaN(n)) return '';
  return n.toLocaleString('en-CA', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

const { calculate } = window.DashboardMortgageMath;

// ── DOM helpers ───────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
function set(id, v) { const el = $(id); if (el) el.textContent = v; }

// ── Render ────────────────────────────────────────────────────────────────────
function render(inp, rates) {
  const r = calculate(inp, rates);

  // Down payment preview in inputs card
  $('downPaymentAmt').textContent = fmt(r.targetDownAmt);
  $('depositAmt').textContent = fmt(r.depositAmt);

  // Mortgage breakdown
  set('o-purchasePrice', fmt(inp.purchasePrice));
  set('o-deposit',       fmt(r.depositAmt));
  set('o-downPayment',   fmt(r.effectiveMinDownAmt));
  set('o-optimizedDown', fmt(r.optimizedDownAmt));
  set('o-ltv',           fmtPct(r.ltv * 100));
  set('o-cmhcRate',      r.cmhcRate ? fmtPct(r.cmhcRate * 100) : '—');
  set('o-cmhc',          fmt(r.cmhcAmt));
  set('o-mortgageAmt',   fmt(r.mortgageAmt));

  // Closing costs
  set('o-dp2',           fmt(r.optimizedDownAmt));
  set('o-legalTax',      fmt(r.legalTaxPurchase));
  set('o-ltt',           fmt(r.lttAmt));
  set('o-cmhcPst',       fmt(r.cmhcPst));
  set('o-totalClosing',  fmt(r.totalCashRequired));

  // Monthly budget (fixed)
  set('o-maintenance', fmt(r.monthlyMaint));
  set('o-monthlyTax',  fmt(r.monthlyTax));

  // Per-rate values
  const map = { '3yr_fixed': '3yr', '5yr_fixed': '5yr', '5yr_variable': 'var' };
  for (const [key, suf] of Object.entries(map)) {
    const d = r.byRate[key];
    set(`o-payment-${suf}`, fmt(d.payment));
    set(`o-total-${suf}`,   fmt(d.total));
    set(`mt-total-${suf}`,  fmt(d.total));
  }

  // Current home sale
  set('o-salePrice',      fmt(inp.salePrice));
  set('o-saleLegalFees',  fmt(inp.legalFeesSale));
  set('o-saleLegalTax',   fmt(r.saleLegalTax));
  set('o-mortgagePayout', fmt(inp.mortgagePayout));
  set('o-commissions',    fmt(r.commissions));
  set('o-netProceeds',    fmt(r.netProceeds));

  // Sources and uses
  set('o-su-proceeds',       fmt(r.netProceeds));
  set('o-su-personal',       r.personal > 0 ? fmt(r.personal) : '$0.00');
  set('o-su-parents',        r.parents > 0 ? fmt(r.parents) : '$0.00');
  set('o-su-available',      fmt(r.totalCashAvailable));
  set('o-su-fixedCosts',     fmt(r.fixedClosingCosts));
  set('o-su-cmhcPst',        fmt(r.cmhcPst));
  set('o-su-downPayment',    fmt(r.optimizedDownAmt));
  set('o-su-cmhc',           fmt(r.cmhcAmt));
  set('o-su-mortgage',       fmt(r.mortgageAmt));
  set('o-su-required',       fmt(r.totalCashRequired));

  const cashBalanceEl = $('o-su-balance');
  if (r.cashBalance >= 0) {
    cashBalanceEl.className = 'surplus-pos';
    cashBalanceEl.textContent = fmt(r.cashBalance);
    $('su-label').textContent = 'Final Reserve';
    $('su-note').textContent = `${fmt(Math.abs(r.cashBalance))} left after maximizing the down payment from available cash.`;
  } else {
    cashBalanceEl.className = 'surplus-neg';
    cashBalanceEl.textContent = fmt(r.cashBalance);
    $('su-label').textContent = 'Additional Cash Needed';
    $('su-note').textContent = `${fmt(Math.abs(r.cashBalance))} needed to cover the minimum down payment, closing costs, and CMHC PST.`;
  }

  renderPrintSummary(inp, r);
}

function renderPrintSummary(inp, result) {
  const scenario = activeScenario();
  set('print-scenario-name', scenario?.name || 'Current Scenario');
  set('print-date', new Date().toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }));
  set('print-purchase-price', fmt(inp.purchasePrice));
  set('print-down-payment', fmt(result.optimizedDownAmt));
  set('print-deposit', fmt(result.depositAmt));
  set('print-mortgage', fmt(result.mortgageAmt));
  set('print-cash-required', fmt(result.totalCashRequired));
  set('print-fixed-costs', fmt(result.fixedClosingCosts));
  set('print-cmhc-pst', fmt(result.cmhcPst));
  set('print-sale-proceeds', fmt(result.netProceeds));
  set('print-personal', result.personal > 0 ? fmt(result.personal) : '$0.00');
  set('print-parents', result.parents > 0 ? fmt(result.parents) : '$0.00');
  set('print-balance-label', result.cashBalance >= 0 ? 'Final Reserve' : 'Additional Cash Needed');
  set('print-balance', fmt(result.cashBalance));

  const map = {
    '3yr_fixed': { total: 'print-total-3yr', rate: 'print-rate-3yr' },
    '5yr_fixed': { total: 'print-total-5yr', rate: 'print-rate-5yr' },
    '5yr_variable': { total: 'print-total-var', rate: 'print-rate-var' },
  };
  for (const [key, ids] of Object.entries(map)) {
    set(ids.total, fmt(result.byRate[key].total));
    set(ids.rate, rates[key] ? `${fmtPct(rates[key])} rate` : 'Rate unavailable');
  }
}

// ── Rate display ──────────────────────────────────────────────────────────────
function showRates(data) {
  const r = data.rates || {};
  const stale = data.stale;

  const vals = {
    '3yr_fixed': { hdr: 'hdr-3yr', col: 'col-3yr', householdCol: 'hh-col-3yr', mtRate: 'mt-rate-3yr' },
    '5yr_fixed': { hdr: 'hdr-5yr', col: 'col-5yr', householdCol: 'hh-col-5yr', mtRate: 'mt-rate-5yr' },
    '5yr_variable': { hdr: 'hdr-var', col: 'col-var', householdCol: 'hh-col-var', mtRate: 'mt-rate-var' },
  };

  for (const [key, ids] of Object.entries(vals)) {
    const val = r[key] ? fmtPct(r[key]) : '—';
    set(ids.hdr, val);
    set(ids.col, val);
    set(ids.householdCol, val);
    set(ids.mtRate, val);
    const hdrEl = $(ids.hdr);
    if (hdrEl) hdrEl.className = 'rate-chip-val' + (stale ? ' stale' : '');
  }

  const updEl = $('rates-updated');
  if (data.updatedAt) {
    const d = new Date(data.updatedAt);
    const isToday = d.toDateString() === new Date().toDateString();
    updEl.textContent = isToday
      ? `Updated ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : `Updated ${d.toLocaleDateString('en-CA')}`;
  } else {
    updEl.textContent = stale ? 'Rates unavailable' : '';
  }

  return r;
}

// ── Input / persistence ───────────────────────────────────────────────────────
const FIELDS = [
  'purchasePrice','downPaymentPct','depositPct','personalContribution','parentsContribution','propertyTaxAnnual',
  'salePrice','mortgagePayout','mortgagePenalties',
  'legalFeesPurchase','appraisalFee','adjustments',
  'utilitiesMonthly','insuranceMonthly','legalFeesSale',
  'amortizationYears','reCommissionPct','ftbStatus',
];
const MONEY_FIELDS = new Set([
  'purchasePrice','personalContribution','parentsContribution','propertyTaxAnnual',
  'salePrice','mortgagePayout','mortgagePenalties',
  'legalFeesPurchase','appraisalFee','adjustments',
  'utilitiesMonthly','insuranceMonthly','legalFeesSale',
]);

let inputs = {};
let rates  = {};
let saveTimer = null;
let scenarioData = { activeScenarioId: 'scenario-1', scenarios: [] };

function readInputs() {
  for (const id of FIELDS) {
    const el = $(id);
    if (!el) continue;
    if (el.tagName === 'SELECT') {
      inputs[id] = el.value;
    } else if (MONEY_FIELDS.has(id)) {
      inputs[id] = parseMoney(el.value);
    } else {
      inputs[id] = parseFloat(el.value) || 0;
    }
  }
}

function formatMoneyField(id) {
  const el = $(id);
  if (!el) return;
  el.value = formatMoneyInputValue(el.value);
}

function formatMoneyFields() {
  for (const id of MONEY_FIELDS) formatMoneyField(id);
}

function configureMoneyFields() {
  for (const id of MONEY_FIELDS) {
    const el = $(id);
    if (!el) continue;
    el.type = 'text';
    el.inputMode = 'decimal';
    el.autocomplete = 'off';
  }
}

function loadIntoDOM(data) {
  const normalized = {
    depositPct: 5,
    personalContribution: 0,
    parentsContribution: data.parentsContribution ?? data.parentsGift ?? 0,
    ...data,
  };
  if (normalized.parentsContribution == null) {
    normalized.parentsContribution = data.parentsGift ?? 0;
  }
  delete normalized.parentsGift;
  for (const [k, v] of Object.entries(data)) {
    const el = $(k);
    if (!el) continue;
    el.value = v;
  }
  for (const [k, v] of Object.entries(normalized)) {
    const el = $(k);
    if (!el) continue;
    el.value = MONEY_FIELDS.has(k) ? formatMoneyInputValue(v) : v;
  }
  inputs = { ...normalized };
}

function normalizeInputs(data = {}) {
  const normalized = {
    depositPct: 5,
    personalContribution: 0,
    parentsContribution: data.parentsContribution ?? data.parentsGift ?? 0,
    ...data,
  };
  if (normalized.parentsContribution == null) {
    normalized.parentsContribution = data.parentsGift ?? 0;
  }
  delete normalized.parentsGift;
  return normalized;
}

function normalizeScenarioData(data) {
  if (data?.scenarios?.length) {
    const scenarios = data.scenarios.map((scenario, idx) => ({
      id: scenario.id || makeScenarioId(),
      name: scenario.name || `Scenario ${idx + 1}`,
      inputs: normalizeInputs(scenario.inputs || {}),
    }));
    const activeScenarioId = scenarios.some(s => s.id === data.activeScenarioId)
      ? data.activeScenarioId
      : scenarios[0].id;
    return { activeScenarioId, scenarios };
  }

  return {
    activeScenarioId: 'scenario-1',
    scenarios: [
      {
        id: 'scenario-1',
        name: 'Current Scenario',
        inputs: normalizeInputs(data || {}),
      },
    ],
  };
}

function makeScenarioId() {
  return `scenario-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function activeScenario() {
  return scenarioData.scenarios.find(s => s.id === scenarioData.activeScenarioId) || scenarioData.scenarios[0];
}

function renderScenarioControls() {
  const select = $('scenarioSelect');
  select.innerHTML = scenarioData.scenarios
    .map(s => `<option value="${s.id}">${escHtml(s.name)}</option>`)
    .join('');
  select.value = scenarioData.activeScenarioId;
  $('scenarioName').value = activeScenario()?.name || '';
  $('deleteScenario').disabled = scenarioData.scenarios.length <= 1;
}

function loadScenario(scenarioId) {
  const scenario = scenarioData.scenarios.find(s => s.id === scenarioId);
  if (!scenario) return;
  // Flush unsaved changes into the current scenario before switching
  const current = activeScenario();
  if (current && current.id !== scenarioId) {
    readInputs();
    current.inputs = { ...inputs };
  }
  clearTimeout(saveTimer);
  scenarioData.activeScenarioId = scenario.id;
  loadIntoDOM(scenario.inputs);
  renderScenarioControls();
  render(inputs, rates);
}

function persistScenarioState() {
  clearTimeout(saveTimer);
  return fetch('/api/home-purchase/inputs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scenarioData),
  });
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      const scenario = activeScenario();
      if (!scenario) return;
      scenario.inputs = { ...inputs };
      await persistScenarioState();
    } catch (e) { console.error('Save failed:', e); }
  }, 600);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Boot ──────────────────────────────────────────────────────────────────────
async function init() {
  configureMoneyFields();

  // Load saved inputs
  try {
    const res  = await fetch('/api/home-purchase/inputs');
    const data = await res.json();
    scenarioData = normalizeScenarioData(data);
    renderScenarioControls();
    loadScenario(scenarioData.activeScenarioId);
  } catch (e) { console.error('Failed to load inputs:', e); }

  // Load rates
  try {
    const res  = await fetch('/api/mortgage-rates');
    const data = await res.json();
    rates = showRates(data);
  } catch (e) { console.error('Failed to load rates:', e); }

  // Initial render
  render(inputs, rates);

  $('scenarioSelect').addEventListener('change', (e) => {
    loadScenario(e.target.value);
    persistScenarioState().catch(err => console.error('Save failed:', err));
  });

  $('scenarioName').addEventListener('input', (e) => {
    const scenario = activeScenario();
    if (!scenario) return;
    scenario.name = e.target.value.trim() || 'Untitled Scenario';
    const selected = $('scenarioSelect').selectedOptions[0];
    if (selected) selected.textContent = scenario.name;
    scheduleSave();
  });

  $('saveScenario').addEventListener('click', async () => {
    readInputs();
    const scenario = activeScenario();
    if (!scenario) return;
    scenario.name = $('scenarioName').value.trim() || scenario.name || 'Untitled Scenario';
    scenario.inputs = { ...inputs };
    renderScenarioControls();
    await persistScenarioState();
  });

  $('copyScenario').addEventListener('click', async () => {
    readInputs();
    const current = activeScenario();
    const copy = {
      id: makeScenarioId(),
      name: `${$('scenarioName').value.trim() || current?.name || 'Scenario'} Copy`,
      inputs: { ...inputs },
    };
    scenarioData.scenarios.push(copy);
    scenarioData.activeScenarioId = copy.id;
    loadScenario(copy.id);
    await persistScenarioState();
  });

  $('deleteScenario').addEventListener('click', async () => {
    if (scenarioData.scenarios.length <= 1) return;
    const currentId = scenarioData.activeScenarioId;
    const idx = scenarioData.scenarios.findIndex(s => s.id === currentId);
    scenarioData.scenarios = scenarioData.scenarios.filter(s => s.id !== currentId);
    const next = scenarioData.scenarios[Math.max(0, idx - 1)] || scenarioData.scenarios[0];
    loadScenario(next.id);
    await persistScenarioState();
  });

  $('printScenario').addEventListener('click', () => {
    readInputs();
    render(inputs, rates);
    window.print();
  });

  // Wire up all input fields
  for (const id of FIELDS) {
    const el = $(id);
    if (!el) continue;
    const handler = () => {
      readInputs();
      render(inputs, rates);
      scheduleSave();
    };
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
    if (MONEY_FIELDS.has(id)) {
      el.addEventListener('blur', () => {
        formatMoneyField(id);
      });
    }
  }

  // Refresh rates button
  $('refresh-rates').addEventListener('click', async () => {
    const btn = $('refresh-rates');
    btn.classList.add('spinning');
    try {
      const res  = await fetch('/api/mortgage-rates/refresh', { method: 'POST' });
      const data = await res.json();
      rates = showRates(data);
      render(inputs, rates);
    } finally {
      btn.classList.remove('spinning');
    }
  });
}

init();
