import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
const connectionString = process.env.DATABASE_URL;
const pool = connectionString ? new pg.Pool({ connectionString }) : null;
const local = pool
  ? null
  : new PGlite(process.env.PGLITE_PATH || "./.postgres");
export const query = async (text, ...values) =>
  (await (pool || local).query(text, values)).rows;
export const close = () => (pool ? pool.end() : local.close());
export async function transaction(fn) {
  if (local)
    return local.transaction((tx) =>
      fn((text, ...args) => tx.query(text, args)),
    );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await fn((text, ...args) => client.query(text, args));
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function initialize() {
  for (const statement of [
    "CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,hash BYTEA,role TEXT DEFAULT 'fan')",
    "CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid INTEGER,expires BIGINT)",
    "CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY,data JSONB)",
    "CREATE TABLE IF NOT EXISTS picks(uid INTEGER,game INTEGER,innings INTEGER,overNo INTEGER,bucket TEXT,points INTEGER,PRIMARY KEY(uid,game,innings,overNo))",
    "CREATE TABLE IF NOT EXISTS chat(id SERIAL PRIMARY KEY,uid INTEGER,text TEXT,time BIGINT)",
    "ALTER TABLE chat ADD COLUMN IF NOT EXISTS room INTEGER DEFAULT -1",
    "CREATE TABLE IF NOT EXISTS fanvotes(room INTEGER,uid INTEGER,choice INTEGER, PRIMARY KEY(room,uid))",
    "CREATE TABLE IF NOT EXISTS cheers(mid INTEGER,uid INTEGER,PRIMARY KEY(mid,uid))",
  ])
    await query(statement);
}
