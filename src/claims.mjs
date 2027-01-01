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
        Math.round(input.amount * 100) / 100 !== input.amount)
      return {error:'Enter a positive claim amount with up to two decimal places.'};
    const cents = Math.round(input.amount * 100);
    const id = 'CLM' + (1001 + db.prepare('SELECT COUNT(*) AS n FROM claims').get().n);

    const memberId = input.memberId.trim();
    const providerId = input.providerId.trim();

    // KAN-1 / TA01: a claim matching an accepted claim on all four fields is a duplicate and is not paid.
    // IDs match regardless of letter case; they are compared as text, so leading zeros are significant.
    // The lookup and insert run synchronously, so concurrent requests cannot interleave between them.
    // Pending and Held rules are not implemented yet: no claim can become Pending.
    const match = db.prepare(`
      SELECT id FROM claims
      WHERE status = 'Accepted' AND memberId = ? COLLATE NOCASE AND providerId = ? COLLATE NOCASE
        AND serviceDate = ? AND cptCode = ?
      ORDER BY rowid LIMIT 1
    `).get(memberId, providerId, input.serviceDate, input.cptCode);
    const status = match ? 'Duplicate' : 'Accepted';
    const payment = match ? 0 : cents;
    const event = match ? `Duplicate detected (matches ${match.id})` : status;
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO claims VALUES (?,?,?,?,?,?,?,?)').run(
        id, memberId, providerId, input.serviceDate,
        input.cptCode, cents, status, payment
      );
      db.prepare('INSERT INTO audit (claimId,event,createdAt) VALUES (?,?,?)').run(id,event,new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) { db.exec('ROLLBACK'); throw err; }
    return {claim: db.prepare('SELECT * FROM claims WHERE id=?').get(id)};
  }
  return {list,audit,submit,close:()=>db.close()};
}
