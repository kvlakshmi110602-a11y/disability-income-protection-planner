# Disability Income Protection Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** — Full Stack Developer (United States).
Contact: vlakshmik1106@gmail.com

> **Sample/fake data only.** Simplified educational model — not insurance advice, and not affiliated with any insurer. No real customer, employer, or proprietary data is used anywhere.

## What it does

If income stops because of a disability, expenses do not. This planner makes that gap concrete and compares four sample disability income policies against it:

- **Gap analysis** — target monthly benefit (default 60% of income), current gap in $/month and $/year, savings runway in months of expenses, and a status band (`exposed` → `partial` → `expenses-covered` → `covered`).
- **Policy evaluation** — payable monthly benefit after the policy's monthly cap and a simplified **80%-of-income total cap** (existing cover + new benefit), effective replacement %, and shortfall vs. expenses.
- **Elimination-period readiness** — the waiting period (30–180 days in the samples) must be bridged from savings: waiting cost, shortfall, and savings left after the wait.
- **Duration payouts** — total payout if disabled for 3, 6, 12, 24, or 60 months, respecting both the elimination period and the benefit-period limit. A short disability inside the wait pays $0 — shown, not hidden.
- **Transparent score /100** — target closeness (40) + wait readiness (25) + benefit period (20) + cost (15), with every component reported. The free employer-group sample does **not** automatically win: its 180-day wait costs it points.
- **Cost per $100 of monthly benefit**, saved scenarios via the REST API, and honest warnings (low runway, expenses above target, benefit trimmed by the cap).

### Worked sample (defaults)

Income $7,500/mo, expenses $4,800/mo, savings $14,400, no existing cover, 60% target → target benefit **$4,500/mo**, gap **$4,500/mo**, runway **3 months**.

| Rank | Sample policy | Benefit | Wait | Premium | Payout if disabled 24 mo | Score |
|---|---|---|---|---|---|---|
| 1 | Balanced (60%, cap $6,000, 5 yrs) | $4,500/mo | 60 days — savings cover it | $72/mo | $99,000 (22 payable months) | 92.8 |
| 2 | Comprehensive (65%, cap $8,000, 10 yrs) | $4,875/mo | 30 days — savings cover it | $118/mo | $112,125 (23 months) | 88.2 |
| 3 | Essential (50%, cap $4,000, 2 yrs) | $3,750/mo | 90 days — exactly the savings | $38/mo | $78,750 (21 months) | 77.5 |
| 4 | Employer Group (60%, cap $5,000, 2 yrs) | $4,500/mo | 180 days — savings short $14,400 | $0/mo | $81,000 (18 months) | 75.5 |

## Tech stack

React.js + TypeScript UI (`src/`), Node.js REST API with zero runtime dependencies (`server/`), shared core logic (`lib/protection.js`) used by both the API and the tests, HTML5/CSS3 accessible demo page (`public/index.html`), Jest-style tests run with Node's built-in test runner. Money is integer cents end to end. WCAG-minded UI: labelled inputs, `aria-live` summary, real data table with caption and scoped headers, values in text (never colour alone), visible focus.

## Architecture / flowchart

![Architecture diagram](docs/architecture.svg)

```mermaid
flowchart LR
  A[Profile inputs<br/>income · expenses · savings · existing cover] --> B[Gap analysis<br/>target % · gap · runway · status]
  B --> C[Policy engine<br/>monthly cap · 80% total cap · wait cost · payouts]
  C --> D[Ranked sample policies<br/>transparent score /100]
  D --> E[Node.js REST API<br/>/api/compare · /api/scenarios]
  E --> F[React / TypeScript UI<br/>accessible table + aria-live summary]
  F --> G[Tests<br/>14 hand-checked cases]
```

## Run it

```bash
node server/server.js   # then open http://localhost:3025
npm test                # 14 tests, zero install needed
```

No `npm install` is required for the API, demo page, or tests (React/TypeScript sources in `src/` are the component version of the same UI).

### API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check (`sampleDataOnly: true`) |
| GET | `/api/policies` | Sample policies + default profile |
| POST | `/api/compare` | Profile → gap analysis + ranked policy comparison (400 with field errors on invalid input) |
| GET | `/api/scenarios` | Saved scenarios with analysis |
| POST | `/api/scenarios` | Save a scenario (validated) |
| DELETE | `/api/scenarios/:id` | Delete a scenario (404 if unknown) |

Example:

```bash
curl -X POST http://localhost:3025/api/compare -H "Content-Type: application/json" -d '{
  "monthlyIncomeCents": 750000, "monthlyExpensesCents": 480000,
  "savingsCents": 1440000, "existingMonthlyBenefitCents": 0,
  "targetReplacementPercent": 60 }'
```

## Project structure

```
lib/protection.js                  sample policies, validation, gap analysis, policy engine, score, scenario store
server/server.js                   zero-dependency Node.js REST API + static demo
public/index.html                  accessible zero-install demo UI
src/App.tsx                        React entry
src/components/ProtectionPlanner.tsx  React/TypeScript UI (labelled inputs, table, aria-live)
src/types.ts                       shared TypeScript types
tests/protection.test.js           14 Node tests (hand-checked numbers)
docs/architecture.svg              flowchart/architecture diagram
```

## Model simplifications (stated honestly)

No own-occupation vs. any-occupation definitions, partial/residual disability, taxes on benefits, inflation riders, age/occupation pricing, or underwriting. Elimination days convert at 30 days = 1 month. Scenarios are in-memory and reset on restart. Real disability policies differ — this is a learning project with sample data.
