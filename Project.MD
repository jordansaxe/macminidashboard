# Dashboard Project

## Overview

This project is a personal dashboard hosted on a Mac Mini at:

- Dashboard: http://100.126.165.53:3000
- Home Purchase Calculator: http://100.126.165.53:3000/home-purchase

The app is a lightweight Node/Express service with plain HTML, CSS, and JavaScript on the frontend. It is intended to run locally on the Mac Mini and be reachable from devices on the local network.

## Current Features

### Main Dashboard

- Shows live Mac Mini system stats:
  - CPU load
  - Memory usage
  - Disk usage
  - Uptime
  - Hostname and OS info
- Lists configured projects from `projects.json`.
- Checks whether each project URL is online.
- Makes the full project card clickable.

### Home Purchase Calculator

- Compares three mortgage rate scenarios:
  - 3 year fixed
  - 5 year fixed
  - 5 year variable
- Pulls TD mortgage rates from Ratehub and caches them locally.
- Shows current rates in the header, mortgage table, and household budget section.
- Calculates:
  - Minimum and optimized down payment
  - Editable deposit on purchase, defaulting to 5% of purchase price
  - Sources and Uses accounting, including sale proceeds, personal contribution, parents contribution, fixed closing costs, CMHC PST, optimized down payment, and final reserve or shortfall
  - Personal down payment contribution
  - Parents contribution
  - CMHC insurance premium and Ontario PST on the premium
  - Total mortgage amount
  - Purchase closing costs
  - Ontario + Toronto land transfer tax with first-time buyer rebate handling
  - Monthly mortgage payment by rate type
  - Maintenance, utilities, property tax, insurance
  - Total monthly home expenses by rate type
  - Current condo sale proceeds
  - Final reserve or additional cash required after maximizing down payment
- Saves calculator inputs to `data/home-purchase.json`.
- Supports saved scenarios for comparing different purchase prices, deposit amounts, and contribution mixes.
- Includes a print/PDF-friendly scenario summary for sharing key assumptions and outputs.
- Formats dollar inputs with comma separators while preserving numeric saved values.

## Key Files

- `server.js`: Express server and API routes.
- `projects.json`: Projects shown on the dashboard homepage.
- `public/index.html`: Main dashboard page.
- `public/app.js`: Main dashboard browser logic.
- `public/style.css`: Shared dashboard styling.
- `public/home-purchase/index.html`: Home purchase calculator markup.
- `public/home-purchase/app.js`: Calculator logic.
- `public/home-purchase/math.js`: Shared mortgage and Sources and Uses calculation engine.
- `public/home-purchase/style.css`: Calculator-specific styling.
- `test/home-purchase-math.test.js`: Focused regression tests for mortgage accounting.
- `scrapers/td-rates.js`: TD mortgage rate scraper and cache logic.
- `data/home-purchase.json`: Saved calculator inputs.
- `data/td-rates-cache.json`: Cached mortgage rate data.
- `com.dashboard.plist`: macOS launch service config.

## Current Deployment Notes

- Server listens on `0.0.0.0`, so it can accept local network connections.
- Default port is `3000`.
- Launch service is configured to run:
  - `/opt/homebrew/bin/node`
  - `/Users/jordansaxe/Documents/Projects/dashboard/server.js`
- Logs are configured at:
  - `dashboard.log`
  - `dashboard.error.log`

## Roadmap

### Recently Completed

- Replaced Cash to Close with Sources and Uses accounting:
  - Down Payment % is now the minimum target.
  - Available cash is automatically applied to optimized down payment.
  - CMHC premium, CMHC PST, total mortgage, and monthly payments use the optimized down payment.
  - Final reserve is shown only after cash has already reduced the mortgage.
- Added Ontario PST on CMHC premium as a closing cash cost.
- Added CMHC premium surcharge for insured mortgages with amortization over 25 years.
- Added focused Node tests for legal minimum down payment, CMHC tiers, PST, shortfall, surplus allocation, and 30-year insured surcharge.
- Made deposit percentage editable while keeping 5% as the default.
- Renamed Parents Gift / Extra Cash to Parents Contribution.
- Added scenario controls:
  - Select saved scenario
  - Rename scenario
  - Save current scenario
  - Save a copy
  - Delete extra scenarios
- Migrated `data/home-purchase.json` to store scenario data with an active scenario id.
- Added Print / PDF action and print-specific layout showing:
  - Scenario name and date
  - Purchase assumptions
  - Sources and Uses
  - Contributions
  - Monthly home expenses by mortgage type
- Added display formatting for dollar input fields, such as `1,200,000` and `270,690.06`.

### High Priority

- Add rate override fields, so calculations still work if TD/Ratehub data is unavailable or if a broker quotes a better rate.

### Medium Priority

- Add affordability guardrails:
  - Gross debt service estimate
  - Total debt service estimate
  - Monthly income input
  - Stress-test rate comparison
- Add cash buffer warnings, such as "less than 3 months expenses remaining after closing."
- Add side-by-side purchase price scenarios, for example `$1.1M`, `$1.2M`, `$1.3M`.
- Add visual charts for monthly payment breakdown and cash required at closing.
- Add a timestamp and source note near the rates, including stale-rate warning details.

### Lower Priority

- Add responsive polish for smaller screens, especially the three-column mortgage comparison table.
- Expand automated tests for land transfer tax, sale proceeds, and scenario persistence.
- Add a README with setup, launch service instructions, and troubleshooting notes.
- Add graceful empty/error states for missing saved inputs or failed rate refreshes.
- Add a backup/export button for saved calculator inputs.

## Design Notes

- The current design is compact and utilitarian, which fits the calculator use case.
- The main opportunity is not decorative polish, but decision clarity:
  - What do we need to close?
  - What do we have available?
  - How much does each mortgage choice cost per month?
  - What assumptions are driving the result?

## Known Assumptions

- Canadian mortgage payment math uses semi-annual compounding.
- Down Payment % is a minimum target; available cash is automatically applied above that minimum when possible.
- Land transfer tax currently assumes Ontario + Toronto.
- First-time buyer rebate logic applies full rebates for both `all` and `co`, matching the comment in the current code.
- CMHC premium uses the standard LTV tiers currently modeled in `public/home-purchase/math.js`.
- Ontario PST on CMHC premium is modeled as cash due at closing and is not added to the mortgage.
- Maintenance is calculated as 1% of purchase price per year.
- Real estate commission is calculated as commission percentage plus HST.
- Mortgage rates are scraped from Ratehub's TD Bank mortgage rate page and may break if the page structure changes.

## Suggested Next Build

The next best improvement is rate override fields, so a broker quote can be compared against the scraped TD/Ratehub rates.
