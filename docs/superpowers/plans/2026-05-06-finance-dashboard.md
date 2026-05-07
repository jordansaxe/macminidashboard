# Finance Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/finance` page to the existing dashboard that shows Lunch Money data in pre-built panels and lets you chat with an LLM about your finances.

**Architecture:** On each page load, the server fetches 12 months of raw data from Lunch Money and returns it as JSON. The frontend slices it by the selected period for panels, and always uses 12 months for the trend chart. Chat sends a structured context block with account balances, category totals, and all transactions to Claude (claude-sonnet-4-6), falling back to a local Ollama instance if Claude is unavailable. Responses stream back via SSE.

**Tech Stack:** Node.js / Express (existing), `@anthropic-ai/sdk`, Lunch Money REST API, plain HTML/CSS/JS (no framework, no chart library)

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `lib/lunch-money.js` | Create | Lunch Money API client — fetches 12 months of transactions, assets, plaid accounts, categories |
| `lib/finance-compute.js` | Create | Pure functions: `buildDateRange`, `computePanelData`, `buildChatContext` |
| `test/finance-compute.test.js` | Create | Node built-in tests for all pure compute functions |
| `server.js` | Modify | Add `/finance` static route, `GET /api/finance/data`, `POST /api/finance/chat` |
| `public/finance/index.html` | Create | Page markup — two-column layout, filter bar, panel slots, chat column |
| `public/finance/style.css` | Create | Finance-page-specific styles (layout, panels, chart bars, chat bubbles) |
| `public/finance/app.js` | Create | Data loading, panel rendering, drill-down state, filter bar, SSE chat |
| `public/index.html` | Modify | Add Finance nav link to header |

---

## Task 1: Install Anthropic SDK and create module files

**Files:**
- Modify: `package.json`
- Create: `lib/lunch-money.js`
- Create: `lib/finance-compute.js`

- [ ] **Step 1: Install the SDK**

```bash
npm install @anthropic-ai/sdk
```

Expected: `package.json` now lists `"@anthropic-ai/sdk"` in dependencies.

- [ ] **Step 2: Create `lib/lunch-money.js` skeleton**

```js
// lib/lunch-money.js
const LM_BASE = 'https://dev.lunchmoney.app';

async function fetchLunchMoneyData() {
  throw new Error('not implemented');
}

module.exports = { fetchLunchMoneyData };
```

- [ ] **Step 3: Create `lib/finance-compute.js` skeleton**

```js
// lib/finance-compute.js

function buildDateRange(period) {
  throw new Error('not implemented');
}

function computePanelData(transactions, assets, plaidAccounts, categories) {
  throw new Error('not implemented');
}

function buildChatContext(panelData, transactions, period) {
  throw new Error('not implemented');
}

module.exports = { buildDateRange, computePanelData, buildChatContext };
```

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json lib/lunch-money.js lib/finance-compute.js
git commit -m "feat: scaffold finance lib modules and install anthropic sdk"
```

---

## Task 2: TDD — `buildDateRange`

**Files:**
- Create: `test/finance-compute.test.js`
- Modify: `lib/finance-compute.js`

- [ ] **Step 1: Write the failing tests**

```js
// test/finance-compute.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDateRange } = require('../lib/finance-compute');

function isValidDate(str) {
  return /^\d{4}-\d{2}-\d{2}$/.test(str) && !isNaN(Date.parse(str));
}

test('buildDateRange this_month starts on 1st', () => {
  const { start_date, end_date } = buildDateRange('this_month');
  assert.match(start_date, /^\d{4}-\d{2}-01$/);
  assert.ok(isValidDate(end_date));
  assert.ok(start_date <= end_date);
});

test('buildDateRange last_month ends on last day of prior month', () => {
  const { start_date, end_date } = buildDateRange('last_month');
  const endDay = parseInt(end_date.slice(8));
  assert.ok(endDay >= 28 && endDay <= 31);
  assert.ok(start_date.slice(8) === '01');
  assert.ok(start_date < end_date);
});

test('buildDateRange 3_months is roughly 3 months back', () => {
  const { start_date, end_date } = buildDateRange('3_months');
  const diffMs = Date.parse(end_date) - Date.parse(start_date);
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  assert.ok(diffDays >= 85 && diffDays <= 95);
});

test('buildDateRange 12_months is roughly 12 months back', () => {
  const { start_date } = buildDateRange('12_months');
  const now = new Date();
  const start = new Date(start_date);
  const monthsDiff = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  assert.ok(monthsDiff >= 11 && monthsDiff <= 13);
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- --test-name-pattern "buildDateRange"
```

Expected: 4 failures with "not implemented"

- [ ] **Step 3: Implement `buildDateRange`**

Replace the skeleton in `lib/finance-compute.js`:

```js
function buildDateRange(period) {
  const today = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (period === 'this_month') {
    return {
      start_date: fmt(new Date(today.getFullYear(), today.getMonth(), 1)),
      end_date: fmt(today),
    };
  }
  if (period === 'last_month') {
    return {
      start_date: fmt(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      end_date: fmt(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  const months = { '3_months': 3, '6_months': 6, '12_months': 12 };
  const m = months[period] ?? 12;
  const start = new Date(today);
  start.setMonth(start.getMonth() - m);
  return { start_date: fmt(start), end_date: fmt(today) };
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- --test-name-pattern "buildDateRange"
```

Expected: 4 passing

- [ ] **Step 5: Commit**

```bash
git add lib/finance-compute.js test/finance-compute.test.js
git commit -m "feat: implement and test buildDateRange"
```

---

## Task 3: TDD — `computePanelData`

**Files:**
- Modify: `test/finance-compute.test.js`
- Modify: `lib/finance-compute.js`

- [ ] **Step 1: Add tests**

Append to `test/finance-compute.test.js`:

```js
const { computePanelData } = require('../lib/finance-compute');

function makeTransactions() {
  return [
    { id: 1, date: '2026-05-01', payee: 'Loblaws', amount: '80.00', category_id: 10, is_income: false, is_recurring: false, plaid_account_id: 1 },
    { id: 2, date: '2026-05-03', payee: 'Uber', amount: '25.00', category_id: 20, is_income: false, is_recurring: true, plaid_account_id: 1 },
    { id: 3, date: '2026-05-05', payee: 'Employer', amount: '3000.00', category_id: null, is_income: true, is_recurring: false, plaid_account_id: 1 },
  ];
}

const assets = [{ id: 1, name: 'RRSP', balance: '10000.00', type_name: 'investment' }];
const plaidAccounts = [
  { id: 1, name: 'Chequing', balance: '2000.00', type: 'depository' },
  { id: 2, name: 'Visa', balance: '500.00', type: 'credit' },
];
const categories = [
  { id: 10, name: 'Groceries' },
  { id: 20, name: 'Transport' },
];

test('computePanelData totalSpent sums expense amounts', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  assert.equal(result.totalSpent, 105);
});

test('computePanelData totalIncome sums income amounts', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  assert.equal(result.totalIncome, 3000);
});

test('computePanelData netWorth = assets + depository - credit', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  assert.equal(result.netWorth, 10000 + 2000 - 500);
});

test('computePanelData spendingByCategory groups correctly', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  const groceries = result.spendingByCategory.find(c => c.name === 'Groceries');
  assert.equal(groceries.amount, 80);
});

test('computePanelData subscriptions counts recurring transactions', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  assert.equal(result.subscriptions.total, 25);
  assert.equal(result.subscriptions.count, 1);
});

test('computePanelData accounts includes all assets and plaid accounts', () => {
  const result = computePanelData(makeTransactions(), assets, plaidAccounts, categories);
  assert.equal(result.accounts.length, 3);
  const visa = result.accounts.find(a => a.name === 'Visa');
  assert.equal(visa.isLiability, true);
});
```

- [ ] **Step 2: Run to confirm failures**

```bash
npm test -- --test-name-pattern "computePanelData"
```

Expected: 6 failures

- [ ] **Step 3: Implement `computePanelData`**

Replace in `lib/finance-compute.js`:

```js
function computePanelData(transactions, assets, plaidAccounts, categories) {
  const catById = Object.fromEntries(categories.map(c => [c.id, c.name]));

  const expenses = transactions.filter(t => !t.is_income);
  const income = transactions.filter(t => t.is_income);

  const totalSpent = expenses.reduce((s, t) => s + parseFloat(t.amount), 0);
  const totalIncome = income.reduce((s, t) => s + parseFloat(t.amount), 0);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 1000) / 10 : 0;

  const assetSum = assets.reduce((s, a) => s + parseFloat(a.balance), 0);
  const plaidAssets = plaidAccounts
    .filter(a => a.type === 'depository' || a.type === 'investment')
    .reduce((s, a) => s + parseFloat(a.balance), 0);
  const plaidLiabilities = plaidAccounts
    .filter(a => a.type === 'credit' || a.type === 'loan')
    .reduce((s, a) => s + parseFloat(a.balance), 0);
  const netWorth = assetSum + plaidAssets - plaidLiabilities;

  const byCat = {};
  for (const t of expenses) {
    const name = catById[t.category_id] || 'Uncategorized';
    byCat[name] = (byCat[name] || 0) + parseFloat(t.amount);
  }
  const spendingByCategory = Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }));

  const byMerchant = {};
  for (const t of expenses) {
    const name = t.payee || 'Unknown';
    if (!byMerchant[name]) byMerchant[name] = { amount: 0, isRecurring: t.is_recurring };
    byMerchant[name].amount += parseFloat(t.amount);
  }
  const topMerchants = Object.entries(byMerchant)
    .sort((a, b) => b[1].amount - a[1].amount)
    .slice(0, 8)
    .map(([name, d]) => ({ name, amount: Math.round(d.amount * 100) / 100, isRecurring: d.isRecurring }));

  const recurringExpenses = expenses.filter(t => t.is_recurring);
  const subscriptions = {
    total: Math.round(recurringExpenses.reduce((s, t) => s + parseFloat(t.amount), 0) * 100) / 100,
    count: new Set(recurringExpenses.map(t => t.payee)).size,
  };

  const accounts = [
    ...assets.map(a => ({
      id: `asset_${a.id}`, name: a.name,
      balance: Math.round(parseFloat(a.balance) * 100) / 100,
      isLiability: false,
    })),
    ...plaidAccounts.map(a => ({
      id: `plaid_${a.id}`, name: a.name,
      balance: Math.round(parseFloat(a.balance) * 100) / 100,
      isLiability: a.type === 'credit' || a.type === 'loan',
    })),
  ];

  return { totalSpent: Math.round(totalSpent * 100) / 100, totalIncome: Math.round(totalIncome * 100) / 100, savingsRate, netWorth: Math.round(netWorth * 100) / 100, spendingByCategory, topMerchants, subscriptions, accounts };
}
```

- [ ] **Step 4: Run tests to confirm passing**

```bash
npm test -- --test-name-pattern "computePanelData"
```

Expected: 6 passing

- [ ] **Step 5: Commit**

```bash
git add lib/finance-compute.js test/finance-compute.test.js
git commit -m "feat: implement and test computePanelData"
```

---

## Task 4: TDD — `buildChatContext`

**Files:**
- Modify: `test/finance-compute.test.js`
- Modify: `lib/finance-compute.js`

- [ ] **Step 1: Add tests**

Append to `test/finance-compute.test.js`:

```js
const { buildChatContext } = require('../lib/finance-compute');

test('buildChatContext includes net worth', () => {
  const panelData = {
    netWorth: 48000,
    totalSpent: 2840,
    totalIncome: 7200,
    savingsRate: 60.5,
    spendingByCategory: [{ name: 'Groceries', amount: 620 }],
    topMerchants: [{ name: 'Loblaws', amount: 164, isRecurring: false }],
    subscriptions: { total: 89, count: 4 },
    accounts: [{ name: 'Chequing', balance: 4200, isLiability: false }],
  };
  const transactions = [
    { date: '2026-05-01', payee: 'Loblaws', amount: '80.00', is_income: false, category_id: 10 },
  ];
  const categories = [{ id: 10, name: 'Groceries' }];
  const ctx = buildChatContext(panelData, transactions, categories, 'this_month');
  assert.ok(ctx.includes('48000') || ctx.includes('48,000'));
  assert.ok(ctx.includes('Loblaws'));
  assert.ok(ctx.includes('Groceries'));
});

test('buildChatContext is a non-empty string', () => {
  const panelData = {
    netWorth: 0, totalSpent: 0, totalIncome: 0, savingsRate: 0,
    spendingByCategory: [], topMerchants: [], subscriptions: { total: 0, count: 0 }, accounts: [],
  };
  const ctx = buildChatContext(panelData, [], [], 'this_month');
  assert.ok(typeof ctx === 'string' && ctx.length > 0);
});
```

- [ ] **Step 2: Run to confirm failures**

```bash
npm test -- --test-name-pattern "buildChatContext"
```

Expected: 2 failures

- [ ] **Step 3: Implement `buildChatContext`**

Replace in `lib/finance-compute.js`:

```js
function buildChatContext(panelData, transactions, categories, period) {
  const catById = Object.fromEntries((categories || []).map(c => [c.id, c.name]));
  const fmt = n => Number(n).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const lines = [
    `FINANCIAL DATA CONTEXT (period: ${period})`,
    '',
    'ACCOUNTS & NET WORTH:',
    ...panelData.accounts.map(a =>
      `  ${a.name}: ${a.isLiability ? '-' : ''}$${fmt(a.balance)}`
    ),
    `  Net Worth: $${fmt(panelData.netWorth)}`,
    '',
    'PERIOD SUMMARY:',
    `  Total Spent: $${fmt(panelData.totalSpent)}`,
    `  Total Income: $${fmt(panelData.totalIncome)}`,
    `  Savings Rate: ${panelData.savingsRate}%`,
    '',
    'SPENDING BY CATEGORY:',
    ...panelData.spendingByCategory.map(c => `  ${c.name}: $${fmt(c.amount)}`),
    '',
    'TOP MERCHANTS:',
    ...panelData.topMerchants.map(m =>
      `  ${m.name}: $${fmt(m.amount)}${m.isRecurring ? ' (recurring)' : ''}`
    ),
    `  Subscriptions/Recurring total: $${fmt(panelData.subscriptions.total)} across ${panelData.subscriptions.count} payees`,
    '',
    'ALL TRANSACTIONS:',
    ...transactions.map(t =>
      `  ${t.date} | ${t.payee || 'Unknown'} | ${catById[t.category_id] || 'Uncategorized'} | ${t.is_income ? '+' : '-'}$${fmt(t.amount)}`
    ),
  ];

  return lines.join('\n');
}
```

- [ ] **Step 4: Run tests**

```bash
npm test -- --test-name-pattern "buildChatContext"
```

Expected: 2 passing

- [ ] **Step 5: Run full test suite to confirm no regressions**

```bash
npm test
```

Expected: all tests passing

- [ ] **Step 6: Commit**

```bash
git add lib/finance-compute.js test/finance-compute.test.js
git commit -m "feat: implement and test buildChatContext"
```

---

## Task 5: Implement Lunch Money API client

**Files:**
- Modify: `lib/lunch-money.js`

No automated test — this makes external HTTP calls. Manual verification in Task 6.

- [ ] **Step 1: Implement `fetchLunchMoneyData`**

Replace `lib/lunch-money.js` entirely:

```js
// lib/lunch-money.js
const LM_BASE = 'https://dev.lunchmoney.app';

async function lmFetch(path) {
  const key = process.env.LUNCH_MONEY_API_KEY;
  if (!key) throw new Error('LUNCH_MONEY_API_KEY is not set');
  const res = await fetch(`${LM_BASE}${path}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Lunch Money ${path} returned ${res.status}`);
  return res.json();
}

async function fetchLunchMoneyData() {
  const today = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const twelveMonthsAgo = new Date(today);
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
  const startDate = fmt(twelveMonthsAgo);
  const endDate = fmt(today);

  const [txData, assetsData, plaidData, catData] = await Promise.all([
    lmFetch(`/v1/transactions?start_date=${startDate}&end_date=${endDate}&limit=10000`),
    lmFetch('/v1/assets'),
    lmFetch('/v1/plaid_accounts'),
    lmFetch('/v1/categories'),
  ]);

  return {
    transactions: txData.transactions || [],
    assets: assetsData.assets || [],
    plaid_accounts: plaidData.plaid_accounts || [],
    categories: catData.categories || [],
    fetched_at: new Date().toISOString(),
  };
}

module.exports = { fetchLunchMoneyData };
```

- [ ] **Step 2: Commit**

```bash
git add lib/lunch-money.js
git commit -m "feat: implement Lunch Money API client"
```

---

## Task 6: Add `/api/finance/data` route

**Files:**
- Modify: `server.js`

- [ ] **Step 1: Add require and route to `server.js`**

At the top of `server.js`, after the existing requires, add:

```js
const { fetchLunchMoneyData } = require('./lib/lunch-money');
const { buildDateRange, computePanelData } = require('./lib/finance-compute');
```

Add the route in `server.js` before the `// ── Startup` comment:

```js
// ── Finance ───────────────────────────────────────────────────────────────────
app.get('/finance', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/finance/index.html'));
});

app.get('/api/finance/data', async (req, res) => {
  try {
    const raw = await fetchLunchMoneyData();
    const panelData = computePanelData(
      raw.transactions,
      raw.assets,
      raw.plaid_accounts,
      raw.categories
    );
    res.json({ ...raw, panelData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
```

- [ ] **Step 2: Set env var and test the route**

```bash
LUNCH_MONEY_API_KEY=<your-token> node --watch server.js
```

In another terminal:

```bash
curl http://localhost:3000/api/finance/data | head -c 500
```

Expected: JSON with `transactions`, `panelData`, `fetched_at` keys.

- [ ] **Step 3: Commit**

```bash
git add server.js
git commit -m "feat: add /api/finance/data route"
```

---

## Task 7: Add `/api/finance/chat` route with Claude streaming

**Files:**
- Modify: `server.js`

- [ ] **Step 1: Add Anthropic require to `server.js`**

After the existing requires at the top of `server.js`:

```js
const Anthropic = require('@anthropic-ai/sdk');
const { buildChatContext } = require('./lib/finance-compute');
```

- [ ] **Step 2: Add the chat route**

Add immediately after the `/api/finance/data` route:

```js
app.post('/api/finance/chat', async (req, res) => {
  const { message, period = 'this_month', account = 'all' } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });

  let raw;
  try {
    raw = await fetchLunchMoneyData();
  } catch (err) {
    return res.status(502).json({ error: `Lunch Money fetch failed: ${err.message}` });
  }

  const panelData = computePanelData(raw.transactions, raw.assets, raw.plaid_accounts, raw.categories);
  const context = buildChatContext(panelData, raw.transactions, raw.categories, period);

  const systemPrompt = `You are a knowledgeable personal finance coach with access to the user's real financial data. Answer questions concisely and specifically using the numbers provided. When you identify problems or opportunities, cite the actual dollar amounts. Do not give generic advice — always ground your response in the data below.\n\n${context}`;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const claudeKey = process.env.ANTHROPIC_API_KEY;
  if (claudeKey) {
    try {
      const anthropic = new Anthropic({ apiKey: claudeKey });
      const stream = anthropic.messages.stream({
        model: 'claude-sonnet-4-6',
        max_tokens: 2048,
        system: systemPrompt,
        messages: [{ role: 'user', content: message }],
      });
      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          res.write(`data: ${JSON.stringify({ delta: chunk.delta.text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true, source: 'claude' })}\n\n`);
      res.end();
      return;
    } catch (err) {
      // fall through to Ollama
    }
  }

  // Ollama fallback
  try {
    const ollamaModel = process.env.OLLAMA_MODEL || 'llama3.2';
    const ollamaRes = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ],
        stream: true,
      }),
    });

    if (!ollamaRes.ok) throw new Error(`Ollama returned ${ollamaRes.status}`);

    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value).split('\n').filter(Boolean)) {
        try {
          const obj = JSON.parse(line);
          if (obj.message?.content) {
            res.write(`data: ${JSON.stringify({ delta: obj.message.content })}\n\n`);
          }
          if (obj.done) {
            res.write(`data: ${JSON.stringify({ done: true, source: 'ollama' })}\n\n`);
          }
        } catch { /* skip malformed line */ }
      }
    }
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: 'Both Claude and Ollama are unavailable.' })}\n\n`);
    res.end();
  }
});
```

- [ ] **Step 3: Smoke test the chat route**

```bash
curl -X POST http://localhost:3000/api/finance/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"What are my top spending categories?","period":"this_month"}' \
  --no-buffer
```

Expected: SSE stream with `data: {"delta":"..."}` lines followed by `data: {"done":true,"source":"claude"}`.

- [ ] **Step 4: Commit**

```bash
git add server.js
git commit -m "feat: add /api/finance/chat route with Claude and Ollama fallback"
```

---

## Task 8: Finance page HTML

**Files:**
- Create: `public/finance/index.html`

- [ ] **Step 1: Create the HTML**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Finance — Dashboard</title>
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/finance/style.css">
  <script src="/theme.js"></script>
</head>
<body>
  <header>
    <div class="header-inner">
      <div class="header-left">
        <a href="/" class="back-link">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        </a>
        <div class="header-logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
        </div>
        <h1>Finance</h1>
      </div>
      <div class="header-right">
        <span id="last-synced" class="last-updated"></span>
        <button class="theme-toggle" id="theme-toggle" aria-label="Toggle theme">
          <svg class="icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          <svg class="icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        </button>
      </div>
    </div>
  </header>

  <main>
    <!-- Filter bar -->
    <div class="filter-bar">
      <div class="filter-group">
        <span class="filter-label">Period</span>
        <div class="filter-chips" id="period-chips">
          <button class="chip active" data-period="this_month">This month</button>
          <button class="chip" data-period="last_month">Last month</button>
          <button class="chip" data-period="3_months">3 months</button>
          <button class="chip" data-period="6_months">6 months</button>
          <button class="chip" data-period="12_months">12 months</button>
        </div>
      </div>
      <div class="filter-group">
        <span class="filter-label">Account</span>
        <select class="account-select" id="account-select">
          <option value="all">All accounts</option>
        </select>
      </div>
    </div>

    <!-- Two-column body -->
    <div class="finance-layout">

      <!-- Left: panels -->
      <div class="panels-col" id="panels-col">
        <div class="loading-state" id="loading-state">
          <div class="loading-spinner"></div>
          <span>Loading your finances…</span>
        </div>

        <!-- Overview panels (shown when not drilling down) -->
        <div id="overview-panels" style="display:none">
          <!-- Stat bar -->
          <div class="stat-bar" id="stat-bar"></div>

          <!-- Category + Merchants row -->
          <div class="panels-row">
            <div class="panel" id="category-panel">
              <div class="panel-title">Spending by category</div>
              <div class="panel-body" id="category-body"></div>
            </div>
            <div class="panel" id="merchants-panel">
              <div class="panel-title">Top merchants</div>
              <div class="panel-body" id="merchants-body"></div>
            </div>
          </div>

          <!-- Trend chart -->
          <div class="panel" id="trend-panel">
            <div class="panel-title">Monthly spending</div>
            <div class="panel-body" id="trend-body"></div>
          </div>

          <!-- Accounts -->
          <div class="panel" id="accounts-panel">
            <div class="panel-title">Accounts</div>
            <div class="panel-body" id="accounts-body"></div>
          </div>
        </div>

        <!-- Drill-down view (shown when drilling in) -->
        <div id="drilldown-view" style="display:none">
          <button class="back-btn" id="back-btn">← Back to overview</button>
          <div class="stat-bar" id="drilldown-stat-bar"></div>
          <div class="panel">
            <div class="panel-title" id="drilldown-title"></div>
            <div class="panel-body" id="drilldown-body"></div>
          </div>
        </div>
      </div>

      <!-- Right: persistent chat -->
      <div class="chat-col">
        <div class="chat-header">Ask your finances</div>
        <div class="chat-messages" id="chat-messages">
          <div class="chat-welcome">Load a period above, then ask anything about your money.</div>
        </div>
        <div class="chat-quick-prompts" id="quick-prompts">
          <button class="quick-btn" data-prompt="Act as a top personal finance coach. Analyze my current money situation in detail. Identify the 3 biggest leaks, risks, and missed opportunities.">Financial audit</button>
          <button class="quick-btn" data-prompt="Based on my spending habits and patterns, what are my biggest money leaks this period?">Money leaks</button>
          <button class="quick-btn" data-prompt="Create a realistic zero-based monthly budget for my income and spending patterns. Include guilt-free fun money and automation rules.">Build a budget</button>
          <button class="quick-btn" data-prompt="What is my savings rate and how does my spending compare to healthy benchmarks for each category?">Savings rate</button>
        </div>
        <div class="chat-input-row">
          <textarea class="chat-input" id="chat-input" placeholder="Ask a question about your finances…" rows="1"></textarea>
          <button class="chat-send" id="chat-send" aria-label="Send">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </div>
      </div>

    </div>
  </main>

  <script src="/finance/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Commit**

```bash
git add public/finance/index.html
git commit -m "feat: add finance page HTML"
```

---

## Task 9: Finance page CSS

**Files:**
- Create: `public/finance/style.css`

- [ ] **Step 1: Create `public/finance/style.css`**

```css
/* Filter bar */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-subtle);
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 12px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  white-space: nowrap;
}

.filter-chips {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.chip {
  background: var(--card);
  border: 1px solid var(--border-subtle);
  border-radius: 20px;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 12px;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}

.chip:hover { background: var(--card-hover); color: var(--text); }
.chip.active { background: var(--accent); border-color: var(--accent); color: #fff; }

.account-select {
  background: var(--card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 13px;
  padding: 4px 10px;
  cursor: pointer;
}

/* Two-column layout */
.finance-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 20px;
  align-items: start;
}

/* Panels */
.panels-col { display: flex; flex-direction: column; gap: 12px; }

.stat-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 4px;
}

.stat-card { /* inherits from shared style.css */ }

.stat-delta {
  font-size: 11px;
  font-family: var(--font-mono);
  margin-top: 2px;
}

.stat-delta.positive { color: var(--green); }
.stat-delta.negative { color: var(--red); }

.panels-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.panel {
  background: var(--card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  padding: 16px;
}

.panel-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  margin-bottom: 12px;
}

/* Category rows */
.cat-row {
  cursor: pointer;
  padding: 5px 6px;
  border-radius: 4px;
  transition: background 0.1s;
  margin-bottom: 2px;
}

.cat-row:hover { background: var(--card-hover); }

.cat-row-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 13px;
  margin-bottom: 3px;
}

.cat-row-name { color: var(--text); }
.cat-row-amount { color: var(--red); font-family: var(--font-mono); font-size: 12px; }

.cat-bar-track {
  height: 3px;
  background: var(--border-subtle);
  border-radius: 2px;
  overflow: hidden;
}

.cat-bar-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 2px;
  transition: width 0.4s ease;
}

/* Merchant rows */
.merchant-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 13px;
}

.merchant-row:last-child { border-bottom: none; }
.merchant-name { color: var(--text); }
.merchant-amount { color: var(--red); font-family: var(--font-mono); font-size: 12px; }

.subscriptions-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0 0;
  margin-top: 4px;
  border-top: 1px solid var(--border-subtle);
  font-size: 11px;
  color: var(--text-muted);
}

/* Trend chart */
.trend-chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 64px;
  padding-top: 8px;
}

.trend-bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.trend-bar {
  width: 100%;
  background: var(--accent);
  border-radius: 3px 3px 0 0;
  opacity: 0.6;
  transition: opacity 0.2s;
  min-height: 2px;
}

.trend-bar.current { opacity: 1; background: var(--green); }

.trend-label {
  font-size: 10px;
  font-family: var(--font-mono);
  color: var(--text-faint);
  white-space: nowrap;
}

/* Accounts */
.account-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.1s;
}

.account-row:hover { background: var(--card-hover); }
.account-name { color: var(--text); }
.account-balance { font-family: var(--font-mono); font-size: 12px; }
.account-balance.positive { color: var(--green); }
.account-balance.negative { color: var(--red); }

/* Drill-down */
.back-btn {
  background: none;
  border: none;
  color: var(--accent);
  cursor: pointer;
  font-size: 13px;
  padding: 0 0 12px;
  text-align: left;
}

.back-btn:hover { text-decoration: underline; }

.tx-row {
  display: grid;
  grid-template-columns: 80px 1fr auto;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 12px;
  align-items: baseline;
}

.tx-row:last-child { border-bottom: none; }
.tx-date { color: var(--text-faint); font-family: var(--font-mono); }
.tx-payee { color: var(--text); }
.tx-amount { color: var(--red); font-family: var(--font-mono); text-align: right; }
.tx-amount.income { color: var(--green); }

.show-more-btn {
  background: none;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  color: var(--text-muted);
  cursor: pointer;
  font-size: 12px;
  margin-top: 8px;
  padding: 6px 12px;
  width: 100%;
  transition: background 0.15s;
}

.show-more-btn:hover { background: var(--card-hover); }

/* Loading state */
.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 60px 0;
  color: var(--text-faint);
  font-size: 13px;
}

/* Chat column */
.chat-col {
  position: sticky;
  top: 76px;
  background: var(--card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  display: flex;
  flex-direction: column;
  height: calc(100vh - 110px);
  overflow: hidden;
}

.chat-header {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--accent);
  padding: 14px 16px 10px;
  border-bottom: 1px solid var(--border-subtle);
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chat-welcome {
  color: var(--text-faint);
  font-size: 13px;
  text-align: center;
  padding: 20px 0;
}

.chat-bubble {
  max-width: 100%;
  padding: 8px 11px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
}

.chat-bubble.user {
  background: var(--accent);
  color: #fff;
  align-self: flex-end;
  border-radius: 8px 8px 2px 8px;
}

.chat-bubble.assistant {
  background: var(--surface);
  border: 1px solid var(--border-subtle);
  border-left: 2px solid var(--accent);
  color: var(--text);
  align-self: flex-start;
  white-space: pre-wrap;
}

.chat-bubble.assistant.error {
  border-left-color: var(--red);
  color: var(--red);
}

.chat-source {
  font-size: 10px;
  color: var(--text-faint);
  margin-top: 3px;
  text-align: right;
}

.chat-quick-prompts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 14px;
  border-top: 1px solid var(--border-subtle);
}

.quick-btn {
  background: var(--surface);
  border: 1px solid var(--border-subtle);
  border-radius: 20px;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 11px;
  padding: 3px 10px;
  transition: background 0.15s, color 0.15s;
}

.quick-btn:hover { background: var(--card-hover); color: var(--text); }

.chat-input-row {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding: 8px 14px 12px;
  border-top: 1px solid var(--border-subtle);
}

.chat-input {
  background: var(--surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
  color: var(--text);
  flex: 1;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  padding: 7px 10px;
  resize: none;
  transition: border-color 0.15s;
}

.chat-input:focus { border-color: var(--accent); outline: none; }

.chat-send {
  background: var(--accent);
  border: none;
  border-radius: var(--radius);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  width: 34px;
  flex-shrink: 0;
  transition: opacity 0.15s;
}

.chat-send:hover { opacity: 0.85; }
.chat-send:disabled { opacity: 0.4; cursor: default; }

/* Responsive */
@media (max-width: 900px) {
  .finance-layout { grid-template-columns: 1fr; }
  .chat-col { position: static; height: 400px; }
  .stat-bar { grid-template-columns: repeat(2, 1fr); }
  .panels-row { grid-template-columns: 1fr; }
}
```

- [ ] **Step 2: Commit**

```bash
git add public/finance/style.css
git commit -m "feat: add finance page CSS"
```

---

## Task 10: Finance app.js — data loading + overview panels

**Files:**
- Create: `public/finance/app.js`

- [ ] **Step 1: Create `public/finance/app.js` with data loading and panel rendering**

```js
// public/finance/app.js

let rawData = null;      // full 12-month payload from server
let activePeriod = 'this_month';
let activeAccount = 'all';
let drilldownState = null; // null = overview, { type, id } = drill-down

// ── Utilities ──────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtShort = n => '$' + (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : Math.round(n).toString());

function periodDateRange(period) {
  const today = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (period === 'this_month') {
    return { start: fmt(new Date(today.getFullYear(), today.getMonth(), 1)), end: fmt(today) };
  }
  if (period === 'last_month') {
    return {
      start: fmt(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      end: fmt(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  const months = { '3_months': 3, '6_months': 6, '12_months': 12 };
  const m = months[period] ?? 12;
  const s = new Date(today); s.setMonth(s.getMonth() - m);
  const e = new Date(today);
  return { start: fmt(s), end: fmt(e) };
}

function filterByPeriod(transactions, period, accountId) {
  const { start, end } = periodDateRange(period);
  return transactions.filter(t => {
    if (t.date < start || t.date > end) return false;
    if (accountId !== 'all') {
      const id = t.plaid_account_id ? `plaid_${t.plaid_account_id}` : t.asset_id ? `asset_${t.asset_id}` : null;
      if (id !== accountId) return false;
    }
    return true;
  });
}

// ── Data loading ───────────────────────────────────────────────────────────────
async function loadData() {
  $('loading-state').style.display = 'flex';
  $('overview-panels').style.display = 'none';
  $('drilldown-view').style.display = 'none';
  drilldownState = null;
  try {
    const res = await fetch('/api/finance/data');
    if (!res.ok) throw new Error(await res.text());
    rawData = await res.json();
    populateAccountFilter(rawData);
    $('last-synced').textContent = 'Synced ' + new Date(rawData.fetched_at).toLocaleTimeString();
    renderOverview();
  } catch (err) {
    $('loading-state').innerHTML = `<span style="color:var(--red)">Failed to load: ${err.message}</span>`;
  }
}

function populateAccountFilter(data) {
  const select = $('account-select');
  select.innerHTML = '<option value="all">All accounts</option>';
  const accounts = [
    ...(data.assets || []).map(a => ({ id: `asset_${a.id}`, name: a.name })),
    ...(data.plaid_accounts || []).map(a => ({ id: `plaid_${a.id}`, name: a.name })),
  ];
  for (const a of accounts) {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.name;
    select.appendChild(opt);
  }
}

// ── Overview rendering ─────────────────────────────────────────────────────────
function renderOverview() {
  if (!rawData) return;
  $('loading-state').style.display = 'none';
  $('drilldown-view').style.display = 'none';
  $('overview-panels').style.display = 'block';

  const txns = filterByPeriod(rawData.transactions, activePeriod, activeAccount);
  const pd = rawData.panelData; // pre-computed from server (uses full 12 months for accounts/networth)

  // Re-compute period-specific metrics client-side
  const expenses = txns.filter(t => !t.is_income);
  const income = txns.filter(t => t.is_income);
  const totalSpent = expenses.reduce((s, t) => s + parseFloat(t.amount), 0);
  const totalIncome = income.reduce((s, t) => s + parseFloat(t.amount), 0);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalSpent) / totalIncome) * 1000) / 10 : 0;

  renderStatBar($('stat-bar'), {
    netWorth: pd.netWorth,
    totalSpent,
    totalIncome,
    savingsRate,
  });
  renderCategoryPanel(expenses, rawData.categories);
  renderMerchantsPanel(expenses);
  renderTrendChart(rawData.transactions);
  renderAccountsPanel(pd.accounts);
}

function renderStatBar(container, { netWorth, totalSpent, totalIncome, savingsRate }) {
  container.innerHTML = [
    { label: 'Net Worth', value: '$' + fmt(netWorth), delta: null, positive: true },
    { label: 'Spent', value: '$' + fmt(totalSpent), delta: null, positive: false },
    { label: 'Income', value: '$' + fmt(totalIncome), delta: null, positive: true },
    { label: 'Savings Rate', value: savingsRate + '%', delta: null, positive: savingsRate >= 20 },
  ].map(s => `
    <div class="stat-card">
      <div class="stat-top">
        <span class="stat-label">${s.label}</span>
      </div>
      <div class="stat-value" style="color:var(${s.positive ? '--green' : '--red'})">${s.value}</div>
    </div>
  `).join('');
}

function renderCategoryPanel(expenses, categories) {
  const catById = Object.fromEntries((categories || []).map(c => [c.id, c.name]));
  const byCat = {};
  for (const t of expenses) {
    const name = catById[t.category_id] || 'Uncategorized';
    byCat[name] = (byCat[name] || 0) + parseFloat(t.amount);
  }
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] || 1;

  $('category-body').innerHTML = rows.map(([name, amount]) => `
    <div class="cat-row" data-drill="category" data-name="${name}">
      <div class="cat-row-top">
        <span class="cat-row-name">${name}</span>
        <span class="cat-row-amount">$${fmt(amount)}</span>
      </div>
      <div class="cat-bar-track">
        <div class="cat-bar-fill" style="width:${Math.round((amount / max) * 100)}%"></div>
      </div>
    </div>
  `).join('') || '<div style="color:var(--text-faint);font-size:13px;padding:8px 0">No expenses this period</div>';

  $('category-body').querySelectorAll('[data-drill="category"]').forEach(el => {
    el.addEventListener('click', () => enterDrilldown('category', el.dataset.name));
  });
}

function renderMerchantsPanel(expenses) {
  const byMerchant = {};
  for (const t of expenses) {
    const name = t.payee || 'Unknown';
    if (!byMerchant[name]) byMerchant[name] = { amount: 0, isRecurring: t.is_recurring };
    byMerchant[name].amount += parseFloat(t.amount);
  }
  const top8 = Object.entries(byMerchant).sort((a, b) => b[1].amount - a[1].amount).slice(0, 8);
  const subTotal = expenses.filter(t => t.is_recurring).reduce((s, t) => s + parseFloat(t.amount), 0);
  const subCount = new Set(expenses.filter(t => t.is_recurring).map(t => t.payee)).size;

  $('merchants-body').innerHTML = top8.map(([name, d]) => `
    <div class="merchant-row">
      <span class="merchant-name">${name}</span>
      <span class="merchant-amount">$${fmt(d.amount)}</span>
    </div>
  `).join('') + (subCount > 0 ? `
    <div class="subscriptions-row">
      <span>Subscriptions (${subCount} payees)</span>
      <span>$${fmt(subTotal)}</span>
    </div>
  ` : '');
}

function renderTrendChart(allTransactions) {
  const today = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push({
      label: d.toLocaleString('default', { month: 'short' }),
      year: d.getFullYear(),
      month: d.getMonth(),
      total: 0,
      isCurrent: i === 0,
    });
  }
  for (const t of allTransactions) {
    if (t.is_income) continue;
    const d = new Date(t.date);
    const slot = months.find(m => m.year === d.getFullYear() && m.month === d.getMonth());
    if (slot) slot.total += parseFloat(t.amount);
  }
  const maxTotal = Math.max(...months.map(m => m.total), 1);

  $('trend-body').innerHTML = `
    <div class="trend-chart">
      ${months.map(m => `
        <div class="trend-bar-group">
          <div class="trend-bar${m.isCurrent ? ' current' : ''}"
               style="height:${Math.round((m.total / maxTotal) * 56)}px"
               title="${m.label}: $${fmt(m.total)}"></div>
          <span class="trend-label">${m.label}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderAccountsPanel(accounts) {
  $('accounts-body').innerHTML = accounts.map(a => `
    <div class="account-row" data-drill="account" data-id="${a.id}">
      <span class="account-name">${a.name}</span>
      <span class="account-balance ${a.isLiability ? 'negative' : 'positive'}">
        ${a.isLiability ? '−' : ''}$${fmt(a.balance)}
      </span>
    </div>
  `).join('');

  $('accounts-body').querySelectorAll('[data-drill="account"]').forEach(el => {
    el.addEventListener('click', () => enterDrilldown('account', el.dataset.id));
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add public/finance/app.js
git commit -m "feat: finance app.js data loading and overview panels"
```

---

## Task 11: Finance app.js — filter bar and drill-down

**Files:**
- Modify: `public/finance/app.js`

- [ ] **Step 1: Append filter bar init and drill-down to `app.js`**

```js
// ── Drill-down ─────────────────────────────────────────────────────────────────
function enterDrilldown(type, id) {
  if (!rawData) return;
  drilldownState = { type, id };
  $('overview-panels').style.display = 'none';
  $('drilldown-view').style.display = 'block';

  const txns = filterByPeriod(rawData.transactions, activePeriod, activeAccount);
  const catById = Object.fromEntries((rawData.categories || []).map(c => [c.id, c.name]));

  let filtered, titleText;
  if (type === 'category') {
    filtered = txns.filter(t => (catById[t.category_id] || 'Uncategorized') === id && !t.is_income);
    titleText = id;
  } else {
    // account drill-down
    filtered = txns.filter(t => {
      const txId = t.plaid_account_id ? `plaid_${t.plaid_account_id}` : t.asset_id ? `asset_${t.asset_id}` : null;
      return txId === id;
    });
    const account = rawData.panelData.accounts.find(a => a.id === id);
    titleText = account ? account.name : id;
  }

  filtered.sort((a, b) => b.date.localeCompare(a.date));

  const totalSpent = filtered.filter(t => !t.is_income).reduce((s, t) => s + parseFloat(t.amount), 0);
  const totalIncome = filtered.filter(t => t.is_income).reduce((s, t) => s + parseFloat(t.amount), 0);
  const txCount = filtered.length;

  if (type === 'category') {
    // Compute 3-month average for this category using full 12-month dataset
    const catById2 = Object.fromEntries((rawData.categories || []).map(c => [c.id, c.name]));
    const { start: rangeStart } = periodDateRange('3_months');
    const { end: rangeEnd } = periodDateRange('last_month');
    const prior3m = rawData.transactions.filter(t => {
      return !t.is_income && t.date >= rangeStart && t.date <= rangeEnd &&
        (catById2[t.category_id] || 'Uncategorized') === id;
    });
    const prior3mTotal = prior3m.reduce((s, t) => s + parseFloat(t.amount), 0);
    const monthlyAvg = prior3mTotal / 3;
    const deltaPct = monthlyAvg > 0 ? Math.round(((totalSpent - monthlyAvg) / monthlyAvg) * 100) : null;

    $('drilldown-stat-bar').innerHTML = [
      { label: 'Total', value: '$' + fmt(totalSpent), positive: false },
      { label: 'Transactions', value: txCount.toString(), positive: true },
      { label: '3-Mo Monthly Avg', value: monthlyAvg > 0 ? '$' + fmt(monthlyAvg) : '—', positive: true },
      { label: 'vs Avg', value: deltaPct !== null ? (deltaPct >= 0 ? '+' : '') + deltaPct + '%' : '—', positive: deltaPct !== null && deltaPct < 0 },
    ].map(s => `
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">${s.label}</span></div>
        <div class="stat-value" style="color:var(${s.positive ? '--green' : '--red'})">${s.value}</div>
      </div>
    `).join('');
  } else {
    // Account drill-down: balance / debits / credits
    const account = rawData.panelData.accounts.find(a => a.id === id);
    $('drilldown-stat-bar').innerHTML = [
      { label: 'Balance', value: (account?.isLiability ? '−' : '') + '$' + fmt(account?.balance ?? 0), positive: !account?.isLiability },
      { label: 'Debits', value: '$' + fmt(totalSpent), positive: false },
      { label: 'Credits', value: '$' + fmt(totalIncome), positive: true },
      { label: 'Transactions', value: txCount.toString(), positive: true },
    ].map(s => `
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">${s.label}</span></div>
        <div class="stat-value" style="color:var(${s.positive ? '--green' : '--red'})">${s.value}</div>
      </div>
    `).join('');
  }

  $('drilldown-title').textContent = titleText;
  renderTransactionList($('drilldown-body'), filtered, catById);
}

function renderTransactionList(container, transactions, catById) {
  const PAGE = 50;
  let shown = Math.min(PAGE, transactions.length);

  function render() {
    const rows = transactions.slice(0, shown).map(t => `
      <div class="tx-row">
        <span class="tx-date">${t.date.slice(5)}</span>
        <span class="tx-payee">${t.payee || 'Unknown'}</span>
        <span class="tx-amount${t.is_income ? ' income' : ''}">
          ${t.is_income ? '+' : '−'}$${fmt(parseFloat(t.amount))}
        </span>
      </div>
    `).join('');

    const more = transactions.length > shown
      ? `<button class="show-more-btn" id="show-more-btn">Show ${Math.min(PAGE, transactions.length - shown)} more (${transactions.length - shown} remaining)</button>`
      : '';

    container.innerHTML = rows + more;

    const btn = document.getElementById('show-more-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        shown = Math.min(shown + PAGE, transactions.length);
        render();
      });
    }
  }

  render();
}

// ── Filter bar ─────────────────────────────────────────────────────────────────
function initFilters() {
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activePeriod = chip.dataset.period;
      if (drilldownState) {
        enterDrilldown(drilldownState.type, drilldownState.id);
      } else {
        renderOverview();
      }
    });
  });

  $('account-select').addEventListener('change', e => {
    activeAccount = e.target.value;
    if (drilldownState) {
      enterDrilldown(drilldownState.type, drilldownState.id);
    } else {
      renderOverview();
    }
  });

  $('back-btn').addEventListener('click', () => {
    drilldownState = null;
    $('drilldown-view').style.display = 'none';
    $('overview-panels').style.display = 'block';
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add public/finance/app.js
git commit -m "feat: finance app.js filter bar and drill-down"
```

---

## Task 12: Finance app.js — chat

**Files:**
- Modify: `public/finance/app.js`

- [ ] **Step 1: Append chat logic to `app.js`**

```js
// ── Chat ──────────────────────────────────────────────────────────────────────
function initChat() {
  const input = $('chat-input');
  const send = $('chat-send');

  send.addEventListener('click', () => submitChat());
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitChat();
    }
  });
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  });

  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      input.value = btn.dataset.prompt;
      submitChat();
    });
  });
}

function appendBubble(role, text) {
  const messages = $('chat-messages');
  const welcome = messages.querySelector('.chat-welcome');
  if (welcome) welcome.remove();

  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

async function submitChat() {
  const input = $('chat-input');
  const send = $('chat-send');
  const message = input.value.trim();
  if (!message) return;

  input.value = '';
  input.style.height = 'auto';
  send.disabled = true;

  appendBubble('user', message);
  const assistantBubble = appendBubble('assistant', '…');

  try {
    const res = await fetch('/api/finance/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, period: activePeriod, account: activeAccount }),
    });

    if (!res.ok) {
      const err = await res.json();
      assistantBubble.textContent = err.error || 'Request failed';
      assistantBubble.classList.add('error');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let source = 'claude';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value).split('\n')) {
        if (!line.startsWith('data: ')) continue;
        try {
          const obj = JSON.parse(line.slice(6));
          if (obj.delta) {
            text += obj.delta;
            assistantBubble.textContent = text;
            $('chat-messages').scrollTop = $('chat-messages').scrollHeight;
          }
          if (obj.done) {
            source = obj.source || 'claude';
          }
          if (obj.error) {
            assistantBubble.textContent = obj.error;
            assistantBubble.classList.add('error');
          }
        } catch { /* skip */ }
      }
    }

    // source indicator
    const sourceEl = document.createElement('div');
    sourceEl.className = 'chat-source';
    sourceEl.textContent = source === 'ollama' ? 'via Ollama (local)' : 'via Claude';
    assistantBubble.insertAdjacentElement('afterend', sourceEl);

  } catch (err) {
    assistantBubble.textContent = 'Network error: ' + err.message;
    assistantBubble.classList.add('error');
  } finally {
    send.disabled = false;
    input.focus();
  }
}
```

- [ ] **Step 2: Append the bootstrap at the bottom of `app.js`**

```js
// ── Bootstrap ─────────────────────────────────────────────────────────────────
initFilters();
initChat();
loadData();
```

- [ ] **Step 3: Commit**

```bash
git add public/finance/app.js
git commit -m "feat: finance app.js chat with SSE streaming"
```

---

## Task 13: Add Finance nav link to main dashboard + env setup

**Files:**
- Modify: `public/index.html`
- Modify: `com.dashboard.plist`

- [ ] **Step 1: Add Finance link to main dashboard header**

In `public/index.html`, replace the `<div class="header-left">` block with:

```html
<div class="header-left">
  <div class="header-logo">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>
    </svg>
  </div>
  <h1>Dashboard</h1>
  <nav class="header-nav">
    <a href="/home-purchase" class="nav-link">Home Purchase</a>
    <a href="/finance" class="nav-link">Finance</a>
  </nav>
</div>
```

Add to `public/style.css` (append at end):

```css
.header-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: 8px;
}

.nav-link {
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: var(--radius);
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
}

.nav-link:hover {
  background: var(--card);
  color: var(--text);
}
```

- [ ] **Step 2: Add env vars to `com.dashboard.plist`**

Open `com.dashboard.plist` and add the following keys inside the `<dict>` that is the value of the `EnvironmentVariables` key (create that key if it doesn't exist):

```xml
<key>EnvironmentVariables</key>
<dict>
  <key>LUNCH_MONEY_API_KEY</key>
  <string>YOUR_LUNCH_MONEY_TOKEN</string>
  <key>ANTHROPIC_API_KEY</key>
  <string>YOUR_ANTHROPIC_KEY</string>
  <key>OLLAMA_MODEL</key>
  <string>llama3.2</string>
</dict>
```

Then reload the launch service:

```bash
launchctl unload ~/Library/LaunchAgents/com.dashboard.plist
launchctl load ~/Library/LaunchAgents/com.dashboard.plist
```

- [ ] **Step 3: Commit**

```bash
git add public/index.html public/style.css com.dashboard.plist
git commit -m "feat: add finance nav link and env var config"
```

---

## Task 14: End-to-end verification

- [ ] **Step 1: Run all tests**

```bash
npm test
```

Expected: all passing (including buildDateRange, computePanelData, buildChatContext, existing home-purchase-math tests)

- [ ] **Step 2: Start server with env vars**

```bash
LUNCH_MONEY_API_KEY=<token> ANTHROPIC_API_KEY=<key> npm run dev
```

- [ ] **Step 3: Open the finance page**

Open `http://localhost:3000/finance` (or `http://100.126.165.53:3000/finance` from MacBook Air).

Expected: page loads, panels populate with real Lunch Money data within a few seconds.

- [ ] **Step 4: Test filters**

Click "Last month" — panels update. Switch account dropdown to a specific account — panels update. Click "This month" to reset.

- [ ] **Step 5: Test drill-down**

Click a spending category row. Expected: drill-down view shows transaction list with correct total in stat bar. Click "← Back to overview". Repeat with an account row.

- [ ] **Step 6: Test chat with Claude**

Type "What are my top 3 spending categories and how do they compare to typical benchmarks?" and press Enter or click send.

Expected: streaming response appears, sourced from "via Claude".

- [ ] **Step 7: Test Ollama fallback**

Stop the server. Set `ANTHROPIC_API_KEY=invalid` and restart. Ask a question.

Expected: streaming response appears, sourced from "via Ollama (local)". (Requires Ollama running with llama3.2 pulled: `ollama pull llama3.2`)

- [ ] **Step 8: Test both-unavailable error**

Set `ANTHROPIC_API_KEY=invalid` and ensure Ollama is not running. Ask a question.

Expected: error message "Both Claude and Ollama are unavailable." appears in the chat column.
