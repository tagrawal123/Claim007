# PayerAssist Healthcare — Claims Administration
Original local training application for an agentic QA project. All information is fictional. It is not AMISYS or connected to any real payer system, and it does not issue real payments.

## Start on Windows
Extract the ZIP, open the folder containing package.json in VS Code, then open a terminal and run:
```powershell
npm start
```
Open http://127.0.0.1:3001 in Chrome. Node.js 22.13+ is required. No npm install is necessary.

## Reproduce the open ticket TA01
The database starts with one accepted claim (CLM1001). Click **Load sample claim** to load matching fields and click **Submit claim**. The current baseline incorrectly accepts the duplicate and adds a simulated payment. This is intentional: the future agent will read the Jira acceptance criteria, design tests, and implement the missing feature. Restart the server to reset the in-memory database. Do not enter real patient data.

## Source code
- src/claims.mjs: SQLite storage, claim submission and audit business logic.
- src/server.mjs: REST endpoints GET/POST /api/claims and GET /api/audit.
- public/: original browser interface.
- tests/baseline.test.mjs: passing regression check for existing functionality. Tests against TA01 are intentionally not written yet.

Run existing regression with `npm test`. The new ticket is still open; Jira integration, the agent, and GitHub are future steps.
