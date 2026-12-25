import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export interface Statement {
  sql: string;
  params: unknown[];
}

/** Thin wrapper around Node's built-in SQLite. */
export class Database {
  private readonly db: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA busy_timeout = 5000');
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA synchronous = NORMAL');
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  all<T>(sql: string, params: unknown[] = []): T[] {
    return this.db.prepare(sql).all(...(params as SQLInputValue[])) as T[];
  }

  first<T>(sql: string, params: unknown[] = []): T | null {
    return (this.db.prepare(sql).get(...(params as SQLInputValue[])) as T | undefined) ?? null;
  }

  run(sql: string, params: unknown[] = []): { changes: number } {
    return { changes: Number(this.db.prepare(sql).run(...(params as SQLInputValue[])).changes) };
  }

  /** Runs every statement, or none of them. */
  batch(statements: Statement[]): void {
    this.transaction(() => {
      for (const { sql, params } of statements) this.run(sql, params);
    });
  }

  private transaction(work: () => void): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      work();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Applies new migrations, in name order, once each. */
  migrate(migrations: Record<string, string>): string[] {
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    const applied: string[] = [];
    for (const name of Object.keys(migrations).sort()) {
      this.transaction(() => {
        // Checked inside the write lock so two starting processes cannot both apply it.
        if (this.first('SELECT name FROM schema_migrations WHERE name = ?', [name])) return;
        this.db.exec(migrations[name]);
        this.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [name, new Date().toISOString()]);
        applied.push(name);
      });
    }
    return applied;
  }

  close(): void {
    this.db.close();
  }
}
