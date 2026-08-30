import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dbPath = path.join(process.cwd(), 'database.db');
const db = new Database(dbPath);

// Initialize database
const schema = fs.readFileSync(path.join(process.cwd(), 'src/lib/db/schema.sql'), 'utf8');
db.exec(schema);

function ensureReturnColumns() {
  const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'returns'").get() as { sql: string } | undefined;
  const tableSql = tableInfo?.sql || '';

  if (!tableSql.includes('FULFILLED')) {
    const legacyRows = db.prepare('SELECT * FROM returns').all() as Array<Record<string, any>>;
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('ALTER TABLE returns RENAME TO returns_legacy;');
    db.exec(`
      CREATE TABLE returns (
        id TEXT PRIMARY KEY,
        orderId TEXT NOT NULL,
        productId TEXT NOT NULL,
        returnDate DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT CHECK(status IN ('PENDING', 'PROCESSED', 'MANUAL_REVIEW', 'FULFILLED', 'REJECTED')) DEFAULT 'PENDING',
        customerComment TEXT NOT NULL,
        returnReasonRaw TEXT,
        refundId TEXT,
        fulfilledAt DATETIME,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (orderId) REFERENCES orders(id),
        FOREIGN KEY (productId) REFERENCES products(id)
      );
    `);

    if (legacyRows.length > 0) {
      const placeholders = legacyRows.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const values = legacyRows.flatMap((row) => [
        row.id,
        row.orderId,
        row.productId,
        row.returnDate || null,
        row.status || 'PENDING',
        row.customerComment,
        row.returnReasonRaw || null,
        row.refundId || null,
        row.fulfilledAt || null,
        row.createdAt || null,
      ]);
      db.prepare(`INSERT INTO returns (id, orderId, productId, returnDate, status, customerComment, returnReasonRaw, refundId, fulfilledAt, createdAt) VALUES ${placeholders}`).run(...values);
    }

    db.exec('DROP TABLE returns_legacy;');
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const columns = db.prepare('PRAGMA table_info(returns)').all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === 'refundId')) {
    db.exec('ALTER TABLE returns ADD COLUMN refundId TEXT;');
  }

  if (!columns.some((column) => column.name === 'fulfilledAt')) {
    db.exec('ALTER TABLE returns ADD COLUMN fulfilledAt DATETIME;');
  }
}

function ensureAiAnalysisReturnReference() {
  const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'ai_analysis'").get() as { sql: string } | undefined;
  const tableSql = tableInfo?.sql || '';

  if (tableSql.includes('returns_legacy')) {
    const rows = db.prepare('SELECT * FROM ai_analysis').all() as Array<Record<string, any>>;

    db.exec('ALTER TABLE ai_analysis RENAME TO ai_analysis_legacy;');
    db.exec(`
      CREATE TABLE ai_analysis (
        id TEXT PRIMARY KEY,
        returnId TEXT UNIQUE NOT NULL,
        primaryReason TEXT NOT NULL,
        secondaryReason TEXT,
        sentiment TEXT CHECK(sentiment IN ('POSITIVE', 'NEUTRAL', 'NEGATIVE')) NOT NULL,
        confidenceScore REAL NOT NULL,
        keywords TEXT,
        explanation TEXT,
        processedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (returnId) REFERENCES returns(id)
      );
    `);

    if (rows.length > 0) {
      const validRows = rows.filter((row) => row.returnId && db.prepare('SELECT 1 FROM returns WHERE id = ?').get(row.returnId));
      if (validRows.length > 0) {
        const placeholders = validRows.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const values = validRows.flatMap((row) => [
          row.id,
          row.returnId,
          row.primaryReason,
          row.secondaryReason || null,
          row.sentiment,
          Number(row.confidenceScore ?? 0.85),
          row.keywords || null,
          row.explanation || null,
          row.processedAt || null,
        ]);
        db.prepare(`INSERT INTO ai_analysis (id, returnId, primaryReason, secondaryReason, sentiment, confidenceScore, keywords, explanation, processedAt) VALUES ${placeholders}`).run(...values);
      }
    }

    db.exec('DROP TABLE ai_analysis_legacy;');
  }
}

function ensureRefundReceipts() {
  const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'refund_receipts'").get() as { name?: string } | undefined;
  if (!tableExists) {
    return;
  }

  const existing = new Set(
    (db.prepare('SELECT returnId FROM refund_receipts').all() as Array<{ returnId: string }>).map((row) => row.returnId)
  );

  const fulfilledReturns = db.prepare(`
    SELECT r.*, o.totalAmount
    FROM returns r
    LEFT JOIN orders o ON o.id = r.orderId
    WHERE r.status = 'FULFILLED'
  `).all() as Array<Record<string, any>>;

  for (const row of fulfilledReturns) {
    if (existing.has(row.id)) {
      continue;
    }

    const paymentMethod = 'Visa •••• 4242';
    const brand = 'Visa';
    const last4 = '4242';
    const amount = Number(row.totalAmount ?? 0);
    const refundId = row.refundId || `RFND-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const paymentId = `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const authorizationCode = `AUTH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const settlementBatch = `SET-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    db.prepare(`
      INSERT INTO refund_receipts (id, returnId, refundId, paymentId, paymentMethod, cardBrand, last4, amount, currency, processor, authorizationCode, settlementBatch, status, customerEmail)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'Stripe', ?, ?, 'SETTLED', ?)
    `).run(
      crypto.randomUUID(),
      row.id,
      refundId,
      paymentId,
      paymentMethod,
      brand,
      last4,
      amount,
      authorizationCode,
      settlementBatch,
      'customer@example.com'
    );
  }
}

function ensureProductRefundColumn() {
  const col = db.prepare("PRAGMA table_info(products)").all() as Array<{ name: string }>;
  const hasRefund = col.some((c) => c.name === 'refundAmount');
  if (!hasRefund) {
    db.exec('ALTER TABLE products ADD COLUMN refundAmount REAL;');
    // Backfill refundAmount from price (20% of price) for existing products
    const rows = db.prepare('SELECT id, price FROM products').all() as Array<{ id: string; price: number }>;
    const stmt = db.prepare('UPDATE products SET refundAmount = ? WHERE id = ?');
    for (const r of rows) {
      const val = typeof r.price === 'number' ? Number((r.price * 0.2).toFixed(2)) : 0;
      stmt.run(val, r.id);
    }
  }
}

ensureReturnColumns();
ensureAiAnalysisReturnReference();
ensureProductRefundColumn();
ensureRefundReceipts();

function ensureSettingsTable() {
  const exists = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'settings'").get() as { name?: string } | undefined;
  if (!exists) {
    db.exec(`
      CREATE TABLE settings (
        id TEXT PRIMARY KEY,
        userEmail TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(userEmail, key)
      );
    `);
  }
}

ensureSettingsTable();

function ensureErrorLogsTable() {
  const exists = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'error_logs'").get() as { name?: string } | undefined;
  if (!exists) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS error_logs (
        id TEXT PRIMARY KEY,
        route TEXT NOT NULL,
        payload TEXT,
        error TEXT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
  }
}

ensureErrorLogsTable();

export default db;

/**
 * Utility to run a query and return results
 */
export function query<T>(sql: string, params?: any[]): T[] {
  const stmt = db.prepare(sql);
  return params && params.length > 0 ? (stmt.all(...params) as T[]) : (stmt.all() as T[]);
}

/**
 * Utility to run a mutation (INSERT, UPDATE, DELETE)
 */
export function execute(sql: string, params?: any[]): { changes: number, lastInsertRowid: number } {
  const stmt = db.prepare(sql);
  const result = params && params.length > 0 ? stmt.run(...params) : stmt.run();
  const rawLastInsertRowId = result.lastInsertRowid;

  return {
    changes: result.changes,
    lastInsertRowid: typeof rawLastInsertRowId === 'bigint' ? Number(rawLastInsertRowId) : Number(rawLastInsertRowId ?? 0),
  };
}
