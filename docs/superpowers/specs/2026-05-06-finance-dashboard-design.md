# Finance Dashboard — Design Spec
_2026-05-06_

## Context

The existing dashboard on the Mac Mini (100.126.165.53:3000) has two pages: a system stats overview and a home purchase calculator. This spec adds a third page — a personal finance dashboard — that connects to Lunch Money (the user's personal finance aggregator) and combines pre-built analysis panels with a persistent LLM chat interface. The goal is to be able to ask sophisticated questions about spending, savings, and financial health, and get grounded, data-driven answers without manually exporting CSVs or copy-pasting numbers into Claude.

---

## Page

- **Route:** `/finance`
- **Nav:** Add "Finance" link to the existing nav bar alongside "Home Purchase"
- **New files:**
  - `public/finance/index.html`
  - `public/finance/app.js`
  - `public/finance/style.css`

---

## Layout

Two-column layout matching the existing dashboard's compact dark style:

- **Left column (~65%):** filter bar at top, then stacked panels
- **Right column (~35%):** persistent chat interface, always visible

On smaller screens the chat column stacks below the panels (same responsive breakpoint used in the home purchase calculator).

---

## Filter Bar

Always visible above the panels. Controls apply to all panels and the active drill-down view.

| Control | Options |
|---|---|
| Period | This month · Last month · 3 months · 6 months · 12 months |
| Account | All accounts · [individual account names from Lunch Money] |

Changing either control re-fetches `/api/finance/data` and re-renders all panels.

---

## Panels (Overview State)

Rendered from the data payload. All values computed client-side from raw transactions.

1. **Stat bar** — net worth, spent this period, income this period, savings rate. Net worth delta vs. prior period shown as a secondary line.
2. **Spending by category** — sorted by total descending, with an inline proportional bar. Each row is clickable (triggers drill-down).
3. **Top merchants** — top 8 by total spend. Transactions where Lunch Money's `is_recurring` flag is true are grouped into a "Subscriptions" row with a subtotal and count.
4. **Monthly spending trend** — bar chart, one bar per month, last 6 months regardless of period filter. Current month highlighted.
5. **Accounts** — all Lunch Money asset and Plaid account balances. Liabilities shown in red. Each row is clickable (triggers account drill-down).

---

## Drill-Down State

Triggered by clicking a category row or an account row. Replaces the panels area; filter bar and chat column remain unchanged.

**Category drill-down:**
- Breadcrumb with "← Back to overview" link
- Stat bar: total for period, transaction count, delta vs. 3-month average
- Transaction list: date, merchant, amount — sorted newest first. All transactions loaded client-side; first 50 shown with a "Show more" button to reveal the rest.

**Account drill-down:**
- Same breadcrumb pattern
- Stat bar: current balance, total debits this period, total credits this period
- Transaction list: same format as category drill-down

---

## Data API

### `GET /api/finance/data`

**Query params:** `period` (this_month | last_month | 3_months | 6_months | 12_months), `account` (all | `<asset_id>`)

**Server calls (Lunch Money API):**
- `GET /v1/transactions` — filtered by date range, paginated
- `GET /v1/assets` — manual asset balances
- `GET /v1/plaid_accounts` — connected account balances
- `GET /v1/categories` — category names and IDs

**Response shape:**
```json
{
  "transactions": [...],
  "assets": [...],
  "plaid_accounts": [...],
  "categories": [...],
  "fetched_at": "2026-05-06T14:32:00Z"
}
```

No server-side caching. Data is fetched fresh on every request.

---

## Chat API

### `POST /api/finance/chat`

**Request body:** `{ message: string, period: string, account: string }`

**Server behaviour:**
1. Fetch the same Lunch Money data as `/api/finance/data` for the given period/account
2. Build a structured context block:
   - Account balances and net worth
   - Category totals and deltas vs. prior period
   - Top 10 merchants by spend
   - Full transaction list (date, merchant, category, amount) — raw, not summarised
3. Prepend a system prompt that establishes the LLM as a personal finance advisor with access to the user's real data
4. Send to Claude API (`claude-sonnet-4-6`) and stream the response back via SSE

**Fallback:** If the Claude API call fails (error or missing key), attempt once against the local Ollama endpoint (`http://localhost:11434/api/chat`) using the same prompt and the configured `OLLAMA_MODEL`. If Ollama also fails, return a non-streaming JSON error: `{ "error": "Both Claude and Ollama are unavailable." }` and display it in the chat column as a system message.

**Streaming format:** Server-sent events, one chunk per line:
```
data: {"delta": "..."}\n\n
data: {"done": true}\n\n
```
The frontend appends each `delta` to the in-progress message and finalises on `done`.

---

## Chat UI

- Message input at the bottom of the chat column
- Submit on Enter (Shift+Enter for newline)
- User messages right-aligned, Claude responses left-aligned with a subtle left border
- Quick-prompt chips above the input (pre-populated from the example questions the user cares about):
  - "Financial life audit"
  - "Where am I leaking money?"
  - "Build me a zero-based budget"
  - "Savings rate analysis"
- Chat history persists in memory for the page session (lost on reload — no persistence needed for v1)
- A small indicator shows whether the response came from Claude or Ollama

---

## Environment Variables

Add to the server's launch environment (`.env` or the `com.dashboard.plist`):

```
LUNCH_MONEY_API_KEY=<token>
ANTHROPIC_API_KEY=<key>
OLLAMA_MODEL=llama3.2
```

`OLLAMA_MODEL` defaults to `llama3.2` if not set. Ollama is only contacted as a fallback; it does not need to be running for normal operation.

---

## Files Modified

- `server.js` — two new route handlers (`/api/finance/data`, `/api/finance/chat`) and a static route for `/finance`
- `public/index.html` — add Finance nav link
- `com.dashboard.plist` — add `LUNCH_MONEY_API_KEY` and `ANTHROPIC_API_KEY` to the environment dictionary

---

## Verification

1. Open `http://100.126.165.53:3000/finance` — page loads, panels populate with real Lunch Money data
2. Switch period filter — panels update with correct date-range data
3. Switch account filter — panels update to show only that account's transactions
4. Click a category row — drill-down view shows correct transaction list with accurate totals
5. Click an account row — account drill-down shows correct balance and transactions
6. Type a question in chat — Claude streams a response grounded in the loaded data
7. Disable `ANTHROPIC_API_KEY` (or set it to an invalid value) — chat falls back to Ollama, response indicator shows "Ollama"
8. Quick-prompt chips — clicking one pre-fills and submits the question
