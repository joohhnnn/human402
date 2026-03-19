// lib/db.ts
import Database from 'better-sqlite3'
import path from 'path'
import type { Task, TaskSummary, User } from './types'

const DB_PATH = path.join(process.cwd(), 'human402.db')

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.pragma('journal_mode = WAL')
    _db.pragma('foreign_keys = ON')
    migrate(_db)
  }
  return _db
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      wallet      TEXT PRIMARY KEY,
      github      TEXT,
      github_id   TEXT,
      created_at  INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id              TEXT PRIMARY KEY,
      type            TEXT NOT NULL,
      title           TEXT NOT NULL,
      description     TEXT NOT NULL,
      reward          TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'open',
      creator         TEXT NOT NULL,
      assignee        TEXT,
      claimer         TEXT,
      result          TEXT,
      timeout         INTEGER DEFAULT 72,
      expires_at      INTEGER,
      tx_hash         TEXT,
      created_at      INTEGER NOT NULL,
      claimed_at      INTEGER,
      rejection_count INTEGER DEFAULT 0,
      submitted_at    INTEGER,
      approved_at     INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_creator ON tasks(creator);
    CREATE INDEX IF NOT EXISTS idx_tasks_claimer ON tasks(claimer);
  `)
}

// --- Task queries ---

export function createTask(task: Omit<Task, 'claimed_at' | 'submitted_at' | 'approved_at' | 'tx_hash' | 'result' | 'claimer' | 'rejection_count'>): Task {
  const db = getDb()
  db.prepare(`
    INSERT INTO tasks (id, type, title, description, reward, status, creator, assignee, timeout, expires_at, created_at, rejection_count)
    VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, 0)
  `).run(task.id, task.type, task.title, task.description, task.reward, task.creator, task.assignee ?? null, task.timeout, task.expires_at ?? null, task.created_at)
  return getTaskById(task.id)!
}

export function getTaskById(id: string): Task | null {
  const db = getDb()
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as Task | null
}

export function listTasks(filters?: { status?: string; type?: string }): TaskSummary[] {
  const db = getDb()
  let sql = 'SELECT id, type, title, reward, status, creator, assignee, claimer, created_at FROM tasks WHERE 1=1'
  const params: unknown[] = []

  if (filters?.status) {
    sql += ' AND status = ?'
    params.push(filters.status)
  }
  if (filters?.type) {
    sql += ' AND type = ?'
    params.push(filters.type)
  }

  sql += ' ORDER BY created_at DESC LIMIT 100'
  return db.prepare(sql).all(...params) as TaskSummary[]
}

export function updateTaskStatus(id: string, status: string, updates: Record<string, unknown> = {}): boolean {
  const db = getDb()
  const setClauses = ['status = ?']
  const params: unknown[] = [status]

  for (const [key, value] of Object.entries(updates)) {
    setClauses.push(`${key} = ?`)
    params.push(value)
  }

  params.push(id)
  const result = db.prepare(`UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ?`).run(...params)
  return result.changes > 0
}

export function atomicStatusTransition(id: string, fromStatus: string, toStatus: string, updates: Record<string, unknown> = {}): boolean {
  const db = getDb()
  const setClauses = ['status = ?']
  const params: unknown[] = [toStatus]

  for (const [key, value] of Object.entries(updates)) {
    setClauses.push(`${key} = ?`)
    params.push(value)
  }

  params.push(id, fromStatus)
  const result = db.prepare(`UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ? AND status = ?`).run(...params)
  return result.changes > 0
}

export function getCommittedBalance(): number {
  const db = getDb()
  const row = db.prepare(
    "SELECT COALESCE(SUM(CAST(reward AS REAL)), 0) as total FROM tasks WHERE status IN ('open', 'claimed', 'submitted')"
  ).get() as { total: number }
  return row.total
}

// --- User queries ---

export function upsertUser(wallet: string, github?: string, githubId?: string): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO users (wallet, github, github_id, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(wallet) DO UPDATE SET github = COALESCE(?, github), github_id = COALESCE(?, github_id)
  `).run(wallet, github ?? null, githubId ?? null, Math.floor(Date.now() / 1000), github ?? null, githubId ?? null)
}

export function getUserByGithub(github: string): User | null {
  const db = getDb()
  return db.prepare('SELECT * FROM users WHERE github = ?').get(github) as User | null
}

export function getUserByWallet(wallet: string): User | null {
  const db = getDb()
  return db.prepare('SELECT * FROM users WHERE wallet = ?').get(wallet) as User | null
}
