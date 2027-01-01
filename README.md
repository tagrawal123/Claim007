# PayerAssist Healthcare — Claims Administration
Original local training application for an agentic QA project. All information is fictional. It is not AMISYS or connected to any real payer system, and it does not issue real payments.

## Start on Windows
Extract the ZIP, open the folder containing package.json in VS Code, then open a terminal and run:
```powershell
npm start
```
Open http://127.0.0.1:3001 in Chrome. Node.js 22.13+ is required. No npm install is necessary.

## Duplicate claim detection (KAN-1 / TA01)
The database starts with one accepted claim (CLM1001). Click **Load sample claim** to load matching fields and click **Submit claim**. The new claim is recorded as Duplicate with no simulated payment, a warning is shown, and the audit history names the matching claim. Claims match on member ID, provider ID, date of service and CPT code; spaces around IDs and letter case are ignored. Restart the server to reset the in-memory database. Do not enter real patient data.

Not implemented yet: holding a claim that matches a Pending claim.

## Source code
- src/claims.mjs: SQLite storage, claim submission and audit business logic.
- src/server.mjs: REST endpoints GET/POST /api/claims and GET /api/audit.
- public/: original browser interface.
- tests/baseline.test.mjs: regression check for the original functionality.
- tests/duplicate.test.mjs: duplicate detection (KAN-1, KAN-4).

Run all tests with `npm test`.
