import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";

const DB_PATH = process.env.DB_PATH || "./data/master.db";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS tenants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      domain TEXT DEFAULT '',
      port INTEGER NOT NULL UNIQUE,
      status TEXT DEFAULT 'active' CHECK(status IN ('active','suspended','pending')),
      admin_username TEXT DEFAULT 'admin',
      admin_password TEXT DEFAULT 'admin123',
      commission_rate REAL DEFAULT 10,
      monthly_fee REAL DEFAULT 0,
      plan TEXT DEFAULT 'standard' CHECK(plan IN ('free','standard','premium')),
      stripe_account_id TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS master_admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS commission_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL REFERENCES tenants(id),
      booking_id INTEGER,
      booking_amount REAL NOT NULL,
      commission_amount REAL NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','collected','waived')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tenant_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL REFERENCES tenants(id),
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT DEFAULT ''
    );
  `);

  // Seed default master admin
  const adminCount = db.prepare("SELECT COUNT(*) as count FROM master_admins").get() as { count: number };
  if (adminCount.count === 0) {
    const hash = bcrypt.hashSync("master123", 10);
    db.prepare("INSERT INTO master_admins (username, password_hash) VALUES (?, ?)").run("master", hash);
  }

  // Seed default settings
  const defaultSettings: Record<string, string> = {
    default_commission_rate: "10",
    default_plan: "standard",
    default_monthly_fee: "0",
  };
  const upsert = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  for (const [key, value] of Object.entries(defaultSettings)) {
    upsert.run(key, value);
  }

  return db;
}
