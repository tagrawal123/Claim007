import { DatabaseSync } from 'node:sqlite';

export function createClaimStore() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE claims (
      id TEXT PRIMARY KEY, memberId TEXT NOT NULL, providerId TEXT NOT NULL,
      serviceDate TEXT NOT NULL, cptCode TEXT NOT NULL, amountCents INTEGER NOT NULL,
      status TEXT NOT NULL, paymentCents INTEGER NOT NULL
    );
    CREATE TABLE audit (
      id INTEGER PRIMARY KEY, claimId TEXT NOT NULL, event TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    INSERT INTO claims VALUES ('CLM1001','M1001','P2001','2026-12-15','70553',50000,'Accepted',50000);
    INSERT INTO audit (claimId,event,createdAt) VALUES ('CLM1001','Accepted',CURRENT_TIMESTAMP);
  `);
  const list = () => db.prepare('SELECT * FROM claims ORDER BY id DESC').all();
  const audit = () => db.prepare('SELECT * FROM audit ORDER BY id DESC').all();
  function submit(input) {
    const required = ['memberId','providerId','serviceDate','cptCode'];
    const missing = required.filter(key => typeof input[key] !== 'string' || !input[key].trim());
    if (missing.length) return { error: 'Required fields missing: ' + missing.join(', ') };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.serviceDate) ||
        !Number.isFinite(Date.parse(input.serviceDate)) ||
        new Date(input.serviceDate).toISOString().slice(0,10) !== input.serviceDate)
      return {error:'Enter a valid service date.'};
    if (!/^\d{5}$/.test(input.cptCode)) return {error:'Enter a five-digit demo CPT code.'};
    if (typeof input.amount !== 'number' || !Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 1000000 ||
        Math.abs(input.amount * 100 - Math.round(input.amount * 100)) > 0.000001)
      return {error:'Enter a positive claim amount with up to two decimal places.'};
    const cents = Math.round(input.amount * 100);
    const id = 'CLM' + (1001 + db.prepare('SELECT COUNT(*) AS n FROM claims').get().n);

    // Baseline functionality: every valid claim is accepted.
    // Ticket TA01: duplicate claim detection and related audit behavior are not implemented yet.
    const status = 'Accepted';
    const payment = cents;
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?)').run(
        id, input.memberId.trim(), input.providerId.trim(), input.serviceDate,
        input.cptCode, cents, status, payment
      );
      db.prepare('INSERT INTO audit (claimId,event,createdAt) VALUES (?,?,?)').run(id,status,new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) { db.exec('ROLLBACK'); throw err; }
    return {claim: db.prepare('SELECT * FROM claims WHERE id=?').get(id)};
  }
  return {list,audit,submit,close:()=>db.close()};
}
