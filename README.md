# កាបូបថវិកាខ្ញុំ • My Wallet

A zero-dependency, **Mobile-First Progressive Web App (PWA)** for personal budget planning, multi-wallet tracking, and monthly/yearly income & expense management.

## Features
- **Bilingual UI (Khmer & English)**: Instant toggle between `ខ្មែរ` and `English`.
- **Dual Currency (`USD $` & `KHR ៛`)**: Multi-wallet balances, cross-currency transfers, and configurable exchange rate (`$1 = 4,000 ៛`).
- **Monthly & Yearly Budgets**: Overall spending caps, income goals, per-category limits with status indicators (`On Track`, `Near Limit`, `Over Budget`), and quick copy/annualize actions.
- **Recurring Income & Expenses**: Monthly and yearly recurring templates with projections and 1-tap posting.
- **Monthly & Yearly Analytics**: Offline SVG charts (12-month Income vs Expense bar chart, daily spending chart, category donut chart, and 12-month breakdown table).
- **Backup & Export**: Saved locally in `localStorage` with UTF-8 BOM CSV export (Excel-friendly for Khmer) and JSON backup/restore.

## Quick Start (Local)
- On Windows: double-click `start-app.bat` (starts a local PowerShell HTTP server on `http://localhost:4173/`).
- Unit tests: open `/tests/test-runner.html` in any browser (or run `node --test tests/engine.test.mjs` if Node.js is installed).

## Deployment
Works directly as a static site on **Vercel**, **Netlify**, or **GitHub Pages** with no build step required.
