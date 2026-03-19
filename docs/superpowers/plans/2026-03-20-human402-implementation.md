# human402 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an MPP-native human task marketplace where AI agents pay USDC to create tasks for humans, with on-chain reward release on Tempo.

**Architecture:** Single Next.js 15 App Router monolith. API routes handle MPP 402 payments (mppx), SIWX auth, and SQLite persistence. Frontend uses wagmi + RainbowKit for wallet connection. On-chain USDC transfers via viem Tempo extensions.

**Tech Stack:** Next.js 15, React 19, mppx 0.4.7, viem 2.46+, wagmi 2, RainbowKit 2, better-sqlite3, Tailwind CSS 4, NextAuth 4

**Spec:** `docs/superpowers/specs/2026-03-20-human402-design.md`

---

## File Map

### New files to create

| File | Responsibility |
|------|---------------|
| `lib/types.ts` | Shared TypeScript types (Task, User, TaskStatus, CreateTaskInput) |
| `lib/db.ts` | SQLite init, schema creation, query helpers (CRUD for tasks and users) |
| `lib/wallet.ts` | Tempo viem client, USDC transfer, balance check |
| `lib/mppx.ts` | MPP server instance, dynamic 402 challenge/verify helpers |
| `lib/siwx.ts` | Nonce store, nonce generation, signature verification |
| `lib/auth.ts` | NextAuth config (GitHub OAuth provider) |
| `lib/notify.ts` | StableEmail/StablePhone notification helper (best-effort) |
| `app/layout.tsx` | Root layout with Providers wrapper |
| `app/page.tsx` | Task marketplace page (list + filters) |
| `app/tasks/[id]/page.tsx` | Task detail page with actions |
| `app/api/tasks/route.ts` | POST (paid create) + GET (list) |
| `app/api/tasks/[id]/route.ts` | GET (detail with lazy timeout/expiry check) |
| `app/api/tasks/[id]/claim/route.ts` | POST claim |
| `app/api/tasks/[id]/submit/route.ts` | POST submit result |
| `app/api/tasks/[id]/approve/route.ts` | POST approve + release reward |
| `app/api/tasks/[id]/reject/route.ts` | POST reject submission |
| `app/api/tasks/[id]/cancel/route.ts` | POST cancel task |
| `app/api/auth/[...nextauth]/route.ts` | NextAuth route handler |
| `app/api/auth/nonce/route.ts` | GET nonce for SIWX |
| `app/api/discover/route.ts` | GET MPP service discovery |
| `app/llms.txt/route.ts` | GET /llms.txt |
| `components/Providers.tsx` | wagmi + RainbowKit + NextAuth + QueryClient providers |
| `components/TaskCard.tsx` | Task summary card for marketplace list |
| `components/TaskDetail.tsx` | Task detail with dynamic action buttons |
| `components/WalletButton.tsx` | RainbowKit connect button wrapper |
| `package.json` | Dependencies and scripts |
| `next.config.js` | Next.js config |
| `tailwind.config.js` | Tailwind config |
| `tsconfig.json` | TypeScript config |
| `.env.local` | Environment variables (not committed) |
| `.gitignore` | Standard Next.js + SQLite gitignore |

---

## Task 1: Project Scaffold + Dependencies

**Files:**
- Create: `package.json`, `next.config.js`, `tsconfig.json`, `tailwind.config.js`, `.gitignore`, `.env.local`

- [ ] **Step 1: Initialize Next.js project**

```bash
cd /Users/john/human402
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm --yes
```

If the directory is not empty (due to existing docs), initialize manually:

```bash
npm init -y
```

- [ ] **Step 2: Install dependencies**

```bash
npm install next@latest react@latest react-dom@latest mppx@^0.4.7 viem@^2.46.2 wagmi@latest @rainbow-me/rainbowkit@latest next-auth@4 better-sqlite3 nanoid @tanstack/react-query
npm install -D typescript @types/node @types/react @types/react-dom @types/better-sqlite3 tailwindcss @tailwindcss/postcss postcss eslint eslint-config-next
```

- [ ] **Step 3: Create `.gitignore`**

```gitignore
node_modules/
.next/
.env.local
*.db
```

- [ ] **Step 4: Create `.env.local`**

```env
HOT_WALLET_KEY=0x0000000000000000000000000000000000000000000000000000000000000001
MPP_SECRET_KEY=dev-secret-key-change-in-production
GITHUB_CLIENT_ID=placeholder
GITHUB_CLIENT_SECRET=placeholder
NEXTAUTH_SECRET=dev-nextauth-secret
NEXTAUTH_URL=http://localhost:3000
NOTIFY_ENABLED=false
```

- [ ] **Step 5: Create `next.config.js`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['better-sqlite3'],
}

module.exports = nextConfig
```

- [ ] **Step 6: Verify viem Tempo exports exist**

```bash
node -e "try { require('viem/chains').tempoModerato; console.log('tempoModerato: OK') } catch(e) { console.log('tempoModerato: NOT FOUND — check viem docs for correct import') }"
node -e "try { require('viem/tempo'); console.log('viem/tempo: OK') } catch(e) { console.log('viem/tempo: NOT FOUND — may need separate package') }"
```

If either is not found, check the viem changelog or Tempo docs for the correct import path. The chain may be exported under a different name or require `defineChain()`.

- [ ] **Step 7: Verify project builds**

```bash
cd /Users/john/human402 && npx next build
```

Expected: Build succeeds (may have warnings, no errors).

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: scaffold Next.js project with dependencies"
```

---

## Task 2: Shared Types

**Files:**
- Create: `lib/types.ts`

- [ ] **Step 1: Write types**

```ts
// lib/types.ts

export type TaskStatus = 'open' | 'claimed' | 'submitted' | 'approved' | 'rejected' | 'cancelled' | 'expired'

export interface Task {
  id: string
  type: string
  title: string
  description: string
  reward: string
  status: TaskStatus
  creator: string
  assignee: string | null
  claimer: string | null
  result: string | null
  timeout: number
  expires_at: number | null
  tx_hash: string | null
  created_at: number
  claimed_at: number | null
  rejection_count: number
  submitted_at: number | null
  approved_at: number | null
}

export interface User {
  wallet: string
  github: string | null
  github_id: string | null
  created_at: number
}

export interface CreateTaskInput {
  type: string
  title: string
  description: string
  reward: string
  assignee?: string
  timeout?: number
  notify?: {
    email?: string
    phone?: string
  }
}

export interface TaskSummary {
  id: string
  type: string
  title: string
  reward: string
  status: TaskStatus
  creator: string
  assignee: string | null
  claimer: string | null
  created_at: number
}

export function validateCreateTaskInput(body: unknown): { valid: true; data: CreateTaskInput } | { valid: false; error: string } {
  if (!body || typeof body !== 'object') return { valid: false, error: 'Request body must be a JSON object' }
  const b = body as Record<string, unknown>

  if (typeof b.type !== 'string' || b.type.length === 0) return { valid: false, error: 'type is required' }
  if (typeof b.title !== 'string' || b.title.length === 0) return { valid: false, error: 'title is required' }
  if (typeof b.description !== 'string' || b.description.length === 0) return { valid: false, error: 'description is required' }
  if (typeof b.reward !== 'string') return { valid: false, error: 'reward must be a string' }

  const reward = parseFloat(b.reward)
  if (isNaN(reward) || reward < 0.01 || reward > 100) return { valid: false, error: 'reward must be between 0.01 and 100.00' }

  if (b.assignee !== undefined && typeof b.assignee !== 'string') return { valid: false, error: 'assignee must be a string' }
  if (b.timeout !== undefined && (typeof b.timeout !== 'number' || b.timeout < 1 || b.timeout > 720)) return { valid: false, error: 'timeout must be 1-720 hours' }

  return {
    valid: true,
    data: {
      type: b.type,
      title: b.title,
      description: b.description,
      reward: b.reward,
      assignee: b.assignee as string | undefined,
      timeout: b.timeout as number | undefined,
      notify: b.notify as CreateTaskInput['notify'],
    },
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/types.ts && git commit -m "feat: add shared TypeScript types and validation"
```

---

## Task 3: SQLite Database Layer

**Files:**
- Create: `lib/db.ts`

- [ ] **Step 1: Write database module**

```ts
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
```

- [ ] **Step 2: Verify module loads**

```bash
cd /Users/john/human402 && node -e "const { getDb } = require('./lib/db'); const db = getDb(); console.log('DB OK'); db.close();"
```

Note: This may fail if using ESM. If so, verify by running `npx next dev` and hitting an API route later.

- [ ] **Step 3: Create `app/globals.css`**

```css
@import "tailwindcss";
```

- [ ] **Step 4: Create `tsconfig.json`** (if not created by create-next-app)

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 5: Commit**

```bash
git add lib/db.ts && git commit -m "feat: add SQLite database layer with task and user queries"
```

---

## Task 4: Wallet Module (viem + Tempo)

**Files:**
- Create: `lib/wallet.ts`

- [ ] **Step 1: Write wallet module**

```ts
// lib/wallet.ts
import { createClient, http, parseUnits, formatUnits } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { tempoModerato } from 'viem/chains'
import { tempoActions } from 'viem/tempo'

export const USDC_ADDRESS = '0x20c000000000000000000000b9537d11c60e8b50' as const
export const USDC_DECIMALS = 6

function getClient() {
  const key = process.env.HOT_WALLET_KEY
  if (!key) throw new Error('HOT_WALLET_KEY not set')

  return createClient({
    account: privateKeyToAccount(key as `0x${string}`),
    chain: tempoModerato.extend({ feeToken: USDC_ADDRESS }),
    transport: http(),
  }).extend(tempoActions())
}

let _client: ReturnType<typeof getClient> | null = null

export function getWalletClient() {
  if (!_client) _client = getClient()
  return _client
}

export function getServiceWalletAddress(): string {
  return getWalletClient().account.address
}

export async function releaseReward(to: `0x${string}`, amount: string): Promise<string> {
  const client = getWalletClient()
  const { receipt } = await client.token.transferSync({
    amount: parseUnits(amount, USDC_DECIMALS),
    to,
    token: USDC_ADDRESS,
  })
  return receipt.transactionHash
}

export async function getWalletBalance(): Promise<{ raw: bigint; formatted: string }> {
  const client = getWalletClient()
  const balance = await client.token.getBalance({
    account: client.account.address,
    token: USDC_ADDRESS,
  })
  return {
    raw: balance,
    formatted: formatUnits(balance, USDC_DECIMALS),
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/wallet.ts && git commit -m "feat: add Tempo wallet module for USDC transfers"
```

---

## Task 5: MPP Payment Module

**Files:**
- Create: `lib/mppx.ts`

- [ ] **Step 0: Inspect actual mppx API before writing**

```bash
cd /Users/john/human402
node -e "const pkg = require('./node_modules/mppx/dist/server/Mppx.js'); console.log(Object.keys(pkg))"
node -e "const pkg = require('./node_modules/mppx/dist/server/index.js'); console.log(Object.keys(pkg))"
```

Check which exports are available and how `Mppx.create`, `tempo.charge`, and `Credential.fromRequest` actually work. Adjust the code below based on findings. The code below is our best-guess based on the docs at mpp.dev — **adapt as needed**.

- [ ] **Step 1: Write mppx module**

```ts
// lib/mppx.ts
import { Mppx, tempo } from 'mppx/server'
import { Credential } from 'mppx'
import { getServiceWalletAddress, USDC_ADDRESS } from './wallet'

let _mppx: ReturnType<typeof Mppx.create> | null = null

export function getMppx() {
  if (!_mppx) {
    _mppx = Mppx.create({
      methods: [tempo.charge({
        currency: USDC_ADDRESS,
        recipient: getServiceWalletAddress(),
      })],
      secretKey: process.env.MPP_SECRET_KEY,
    })
  }
  return _mppx
}

/**
 * Handle a paid request with dynamic pricing.
 * Returns the 402 challenge response if unpaid, or the creator wallet address if paid.
 */
export async function handlePaidRequest(
  request: Request,
  amount: string,
): Promise<{ paid: false; response: Response } | { paid: true; creator: string; withReceipt: (res: Response) => Response }> {
  const mppx = getMppx()

  const handler = mppx.charge({ amount })
  const result = await handler(request)

  if (result.status === 402) {
    return { paid: false, response: result.challenge }
  }

  // Extract creator wallet from credential
  let creator = 'unknown'
  try {
    const credential = Credential.fromRequest(request)
    if (credential.source) {
      // DID format: did:pkh:eip155:4217:0x...
      const parts = credential.source.split(':')
      creator = parts[parts.length - 1]
    }
  } catch {
    // Fall through with 'unknown'
  }

  return { paid: true, creator, withReceipt: result.withReceipt }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/mppx.ts && git commit -m "feat: add MPP payment module with dynamic pricing"
```

---

## Task 6: SIWX Auth Module

**Files:**
- Create: `lib/siwx.ts`

- [ ] **Step 1: Write SIWX module**

```ts
// lib/siwx.ts
import { recoverMessageAddress } from 'viem'
import crypto from 'crypto'

interface NonceEntry {
  createdAt: number
}

const NONCE_TTL_MS = 5 * 60 * 1000 // 5 minutes
const nonceStore = new Map<string, NonceEntry>()

// Periodic cleanup every 60s
setInterval(() => {
  const now = Date.now()
  for (const [nonce, entry] of nonceStore) {
    if (now - entry.createdAt > NONCE_TTL_MS) {
      nonceStore.delete(nonce)
    }
  }
}, 60_000)

export function generateNonce(): string {
  const nonce = crypto.randomBytes(16).toString('hex')
  nonceStore.set(nonce, { createdAt: Date.now() })
  return nonce
}

export async function verifySiwx(authHeader: string): Promise<{ valid: true; address: string } | { valid: false; error: string }> {
  // Header format: SIWX <base64({ nonce, signature, address })>
  if (!authHeader.startsWith('SIWX ')) {
    return { valid: false, error: 'Invalid auth scheme, expected SIWX' }
  }

  let payload: { nonce: string; signature: string; address: string }
  try {
    const decoded = Buffer.from(authHeader.slice(5), 'base64').toString('utf-8')
    payload = JSON.parse(decoded)
  } catch {
    return { valid: false, error: 'Invalid SIWX payload' }
  }

  const { nonce, signature, address } = payload

  if (!nonce || !signature || !address) {
    return { valid: false, error: 'Missing nonce, signature, or address' }
  }

  // Check nonce exists and not expired
  const entry = nonceStore.get(nonce)
  if (!entry) {
    return { valid: false, error: 'Nonce not found or expired' }
  }

  if (Date.now() - entry.createdAt > NONCE_TTL_MS) {
    nonceStore.delete(nonce)
    return { valid: false, error: 'Nonce expired' }
  }

  // Delete nonce (single-use)
  nonceStore.delete(nonce)

  // Verify signature
  try {
    const message = `human402:${nonce}`
    const recovered = await recoverMessageAddress({ message, signature: signature as `0x${string}` })

    if (recovered.toLowerCase() !== address.toLowerCase()) {
      return { valid: false, error: 'Signature does not match address' }
    }

    return { valid: true, address: recovered.toLowerCase() }
  } catch {
    return { valid: false, error: 'Invalid signature' }
  }
}

/**
 * Helper to extract and verify wallet address from a request.
 */
export async function authenticateRequest(request: Request): Promise<{ valid: true; address: string } | { valid: false; error: string; status: number }> {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader) {
    return { valid: false, error: 'Authorization header required', status: 401 }
  }
  const result = await verifySiwx(authHeader)
  if (!result.valid) {
    return { valid: false, error: result.error, status: 401 }
  }
  return result
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/siwx.ts && git commit -m "feat: add SIWX nonce-based wallet authentication"
```

---

## Task 7: API Routes — Task Creation (Paid) + Listing

**Files:**
- Create: `app/api/tasks/route.ts`

- [ ] **Step 1: Write task creation + listing route**

```ts
// app/api/tasks/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { handlePaidRequest } from '@/lib/mppx'
import { createTask, listTasks } from '@/lib/db'
import { validateCreateTaskInput } from '@/lib/types'
import { notifyTaskCreated } from '@/lib/notify'

export async function POST(request: NextRequest) {
  // Clone request before reading body (body stream can only be read once)
  const requestForPayment = request.clone()

  // Read body first for validation and dynamic pricing
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // Validate input before issuing 402
  const validation = validateCreateTaskInput(body)
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 })
  }

  const input = validation.data

  // Handle MPP payment (402 challenge or verify credential)
  // Use cloned request since original body stream was consumed
  const payResult = await handlePaidRequest(requestForPayment, input.reward)

  if (!payResult.paid) {
    return payResult.response
  }

  // Payment verified — create task
  const now = Math.floor(Date.now() / 1000)
  const task = createTask({
    id: nanoid(12),
    type: input.type,
    title: input.title,
    description: input.description,
    reward: input.reward,
    status: 'open',
    creator: payResult.creator,
    assignee: input.assignee ?? null,
    timeout: input.timeout ?? 72,
    expires_at: now + (7 * 24 * 3600), // 7 days default
    created_at: now,
  })

  // Fire-and-forget notification
  notifyTaskCreated(task, input.notify).catch(() => {})

  const response = NextResponse.json(task, { status: 201 })
  return payResult.withReceipt(response)
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') ?? undefined
  const type = searchParams.get('type') ?? undefined

  const tasks = listTasks({ status, type })
  return NextResponse.json(tasks)
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/tasks/route.ts && git commit -m "feat: add task creation (MPP paid) and listing endpoints"
```

---

## Task 8: API Routes — Task Detail (with lazy checks)

**Files:**
- Create: `app/api/tasks/[id]/route.ts`

- [ ] **Step 1: Write task detail route**

```ts
// app/api/tasks/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getDb, getTaskById, atomicStatusTransition } from '@/lib/db'
import { releaseReward } from '@/lib/wallet'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  let task = getTaskById(id)

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  }

  const now = Math.floor(Date.now() / 1000)

  // Lazy expiry check
  if (task.status === 'open' && task.expires_at && now > task.expires_at) {
    atomicStatusTransition(id, 'open', 'expired', {})
    task = getTaskById(id)!
  }

  // Lazy timeout auto-approve check
  if (task.status === 'submitted' && task.submitted_at) {
    const timeoutSec = task.timeout * 3600
    if (now > task.submitted_at + timeoutSec) {
      const transitioned = atomicStatusTransition(id, 'submitted', 'approved', { approved_at: now })
      if (transitioned && task.claimer) {
        // Fire-and-forget reward release
        releaseReward(task.claimer as `0x${string}`, task.reward)
          .then((txHash) => {
            getDb().prepare('UPDATE tasks SET tx_hash = ? WHERE id = ?').run(txHash, id)
          })
          .catch((err: unknown) => console.error(`Reward release failed for task ${id}:`, err))
      }
      task = getTaskById(id)!
    }
  }

  return NextResponse.json(task)
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/tasks/[id]/route.ts && git commit -m "feat: add task detail endpoint with lazy timeout/expiry checks"
```

---

## Task 9: API Routes — Claim, Submit, Approve, Reject, Cancel

**Files:**
- Create: `app/api/tasks/[id]/claim/route.ts`
- Create: `app/api/tasks/[id]/submit/route.ts`
- Create: `app/api/tasks/[id]/approve/route.ts`
- Create: `app/api/tasks/[id]/reject/route.ts`
- Create: `app/api/tasks/[id]/cancel/route.ts`

- [ ] **Step 1: Write claim route**

```ts
// app/api/tasks/[id]/claim/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getTaskById, atomicStatusTransition, getUserByGithub } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const auth = await authenticateRequest(request)
  if (!auth.valid) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const task = getTaskById(id)
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  if (task.status !== 'open') return NextResponse.json({ error: 'Task is not open' }, { status: 400 })

  // Check assignee restriction
  if (task.assignee) {
    if (task.assignee.startsWith('0x')) {
      if (task.assignee.toLowerCase() !== auth.address) {
        return NextResponse.json({ error: 'Task is assigned to a different wallet' }, { status: 403 })
      }
    } else if (task.assignee.startsWith('github:')) {
      const ghUsername = task.assignee.slice(7)
      const user = getUserByGithub(ghUsername)
      if (!user) {
        return NextResponse.json({ error: `GitHub user ${ghUsername} has not linked a wallet. They must connect their wallet and GitHub account at human402 first.` }, { status: 400 })
      }
      if (user.wallet.toLowerCase() !== auth.address) {
        return NextResponse.json({ error: 'Task is assigned to a different GitHub user' }, { status: 403 })
      }
    }
  }

  const now = Math.floor(Date.now() / 1000)
  const ok = atomicStatusTransition(id, 'open', 'claimed', { claimer: auth.address, claimed_at: now })
  if (!ok) return NextResponse.json({ error: 'Failed to claim — task may have been claimed by someone else' }, { status: 409 })

  return NextResponse.json(getTaskById(id))
}
```

- [ ] **Step 2: Write submit route**

```ts
// app/api/tasks/[id]/submit/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const auth = await authenticateRequest(request)
  if (!auth.valid) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const task = getTaskById(id)
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  if (task.status !== 'claimed') return NextResponse.json({ error: 'Task is not in claimed status' }, { status: 400 })
  if (task.claimer?.toLowerCase() !== auth.address) return NextResponse.json({ error: 'Only the claimer can submit' }, { status: 403 })

  let body: { result?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (!body.result || typeof body.result !== 'string') {
    return NextResponse.json({ error: 'result field is required' }, { status: 400 })
  }

  const now = Math.floor(Date.now() / 1000)
  atomicStatusTransition(id, 'claimed', 'submitted', { result: body.result, submitted_at: now })

  return NextResponse.json(getTaskById(id))
}
```

- [ ] **Step 3: Write approve route**

```ts
// app/api/tasks/[id]/approve/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getTaskById, atomicStatusTransition, getDb } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'
import { releaseReward } from '@/lib/wallet'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const auth = await authenticateRequest(request)
  if (!auth.valid) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const task = getTaskById(id)
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  if (task.status !== 'submitted') return NextResponse.json({ error: 'Task is not in submitted status' }, { status: 400 })
  if (task.creator.toLowerCase() !== auth.address) return NextResponse.json({ error: 'Only the creator can approve' }, { status: 403 })

  const now = Math.floor(Date.now() / 1000)
  const ok = atomicStatusTransition(id, 'submitted', 'approved', { approved_at: now })
  if (!ok) return NextResponse.json({ error: 'Failed to approve' }, { status: 409 })

  // Release reward on-chain (async, don't block response)
  if (task.claimer) {
    releaseReward(task.claimer as `0x${string}`, task.reward)
      .then((txHash) => {
        getDb().prepare('UPDATE tasks SET tx_hash = ? WHERE id = ?').run(txHash, id)
      })
      .catch((err: unknown) => console.error(`Reward release failed for task ${id}:`, err))
  }

  return NextResponse.json(getTaskById(id))
}
```

- [ ] **Step 4: Write reject route**

```ts
// app/api/tasks/[id]/reject/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getTaskById, atomicStatusTransition, getDb } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'
import { releaseReward } from '@/lib/wallet'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const auth = await authenticateRequest(request)
  if (!auth.valid) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const task = getTaskById(id)
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  if (task.status !== 'submitted') return NextResponse.json({ error: 'Task is not in submitted status' }, { status: 400 })
  if (task.creator.toLowerCase() !== auth.address) return NextResponse.json({ error: 'Only the creator can reject' }, { status: 403 })

  // Anti-abuse: force-approve after 3 rejections (rejection_count is 0-indexed, so >= 3 means 3 rejections already happened)
  if (task.rejection_count >= 3) {
    const now = Math.floor(Date.now() / 1000)
    atomicStatusTransition(id, 'submitted', 'approved', { approved_at: now })
    if (task.claimer) {
      releaseReward(task.claimer as `0x${string}`, task.reward)
        .then((txHash) => {
          getDb().prepare('UPDATE tasks SET tx_hash = ? WHERE id = ?').run(txHash, id)
        })
        .catch((err: unknown) => console.error(`Reward release failed for task ${id}:`, err))
    }
    return NextResponse.json({ ...getTaskById(id), note: 'Force-approved after 3 rejections' })
  }

  // Reject: clear claimer, result, return to open
  getDb().prepare(`
    UPDATE tasks SET
      status = 'open',
      claimer = NULL,
      result = NULL,
      submitted_at = NULL,
      claimed_at = NULL,
      rejection_count = rejection_count + 1
    WHERE id = ? AND status = 'submitted'
  `).run(id)

  return NextResponse.json(getTaskById(id))
}
```

- [ ] **Step 5: Write cancel route**

```ts
// app/api/tasks/[id]/cancel/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const auth = await authenticateRequest(request)
  if (!auth.valid) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const task = getTaskById(id)
  if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })
  if (task.status !== 'open') return NextResponse.json({ error: 'Can only cancel open tasks' }, { status: 400 })
  if (task.creator.toLowerCase() !== auth.address) return NextResponse.json({ error: 'Only the creator can cancel' }, { status: 403 })

  atomicStatusTransition(id, 'open', 'cancelled', {})

  return NextResponse.json({ ...getTaskById(id), refund: false, note: 'Refunds not yet supported' })
}
```

- [ ] **Step 6: Commit**

```bash
git add app/api/tasks/[id]/claim/route.ts app/api/tasks/[id]/submit/route.ts app/api/tasks/[id]/approve/route.ts app/api/tasks/[id]/reject/route.ts app/api/tasks/[id]/cancel/route.ts
git commit -m "feat: add claim, submit, approve, reject, cancel API routes"
```

---

## Task 10: API Routes — Auth (Nonce + NextAuth)

**Files:**
- Create: `app/api/auth/nonce/route.ts`
- Create: `lib/auth.ts`
- Create: `app/api/auth/[...nextauth]/route.ts`

- [ ] **Step 1: Write nonce endpoint**

```ts
// app/api/auth/nonce/route.ts
import { NextResponse } from 'next/server'
import { generateNonce } from '@/lib/siwx'

export async function GET() {
  const nonce = generateNonce()
  return NextResponse.json({ nonce })
}
```

- [ ] **Step 2: Write NextAuth config**

```ts
// lib/auth.ts
import type { NextAuthOptions } from 'next-auth'
import GithubProvider from 'next-auth/providers/github'

export const authOptions: NextAuthOptions = {
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      if (session.user) {
        (session.user as Record<string, unknown>).github = token.login
        (session.user as Record<string, unknown>).githubId = token.sub
      }
      return session
    },
    async jwt({ token, profile }) {
      if (profile) {
        token.login = (profile as Record<string, unknown>).login
      }
      return token
    },
  },
}
```

- [ ] **Step 3: Write NextAuth route handler**

```ts
// app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST }
```

- [ ] **Step 4: Commit**

```bash
git add app/api/auth/ lib/auth.ts && git commit -m "feat: add SIWX nonce endpoint and NextAuth GitHub OAuth"
```

---

## Task 11: API Routes — Discovery + llms.txt

**Files:**
- Create: `app/api/discover/route.ts`
- Create: `app/llms.txt/route.ts`

- [ ] **Step 1: Write discover endpoint**

```ts
// app/api/discover/route.ts
import { NextResponse } from 'next/server'

const SERVICE_INFO = {
  id: 'human402',
  name: 'human402',
  description: 'Human task marketplace via MPP. AI agents pay USDC to create tasks for humans. Supports code review, translation, design feedback, and any custom task type.',
  url: process.env.NEXTAUTH_URL || 'http://localhost:3000',
  endpoints: [
    { method: 'POST', path: '/api/tasks', description: 'Create a task (paid, dynamic pricing based on reward field)', paid: true },
    { method: 'GET', path: '/api/tasks', description: 'List tasks with optional filters (?status=open&type=code-review)', paid: false },
    { method: 'GET', path: '/api/tasks/:id', description: 'Get task details', paid: false },
    { method: 'POST', path: '/api/tasks/:id/claim', description: 'Claim an open task (requires SIWX auth)', paid: false },
    { method: 'POST', path: '/api/tasks/:id/submit', description: 'Submit result for a claimed task (requires SIWX auth)', paid: false },
    { method: 'POST', path: '/api/tasks/:id/approve', description: 'Approve submission and release reward on-chain (requires SIWX auth)', paid: false },
    { method: 'POST', path: '/api/tasks/:id/reject', description: 'Reject submission, task returns to open (requires SIWX auth)', paid: false },
    { method: 'POST', path: '/api/tasks/:id/cancel', description: 'Cancel an open task (requires SIWX auth, no refund)', paid: false },
  ],
  notes: [
    'Payment: Dynamic pricing via MPP 402. The reward field in the POST body determines the USDC amount.',
    'Cancellation does not refund. Plan accordingly.',
    'Tasks auto-approve after timeout (default 72h) if creator does not respond.',
    'Assignee field supports wallet addresses (0x...) or GitHub usernames (github:username).',
  ],
}

export async function GET() {
  return NextResponse.json(SERVICE_INFO)
}
```

- [ ] **Step 2: Write llms.txt endpoint**

```ts
// app/llms.txt/route.ts

export async function GET() {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'

  const content = `# human402
> Human task marketplace on MPP. AI agents pay USDC to hire humans.

## Create a task (paid)
POST ${baseUrl}/api/tasks
Body: {"type":"code-review","title":"...","description":"...","reward":"0.50","assignee":"0x... or github:username","timeout":72}
Payment: MPP 402 with amount = reward field. USDC on Tempo chain.

## List tasks
GET ${baseUrl}/api/tasks?status=open&type=code-review

## Get task detail
GET ${baseUrl}/api/tasks/:id

## Claim task (SIWX auth required)
POST ${baseUrl}/api/tasks/:id/claim

## Submit result (SIWX auth required)
POST ${baseUrl}/api/tasks/:id/submit
Body: {"result":"markdown feedback here"}

## Approve and release reward (SIWX auth required)
POST ${baseUrl}/api/tasks/:id/approve

## Reject submission (SIWX auth required)
POST ${baseUrl}/api/tasks/:id/reject
Body: {"reason":"why rejected"}

## Cancel task (SIWX auth required, no refund)
POST ${baseUrl}/api/tasks/:id/cancel

## Notes
- Reward is paid on task creation and released to claimer on approval
- Tasks auto-approve after timeout (default 72h)
- Cancellation does not refund (yet)
- Max 3 rejections per task, then force-approved
`

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/discover/route.ts app/llms.txt/route.ts && git commit -m "feat: add MPP service discovery and llms.txt endpoints"
```

---

## Task 12: Frontend — Providers + Layout

**Files:**
- Create: `components/Providers.tsx`
- Create: `components/WalletButton.tsx`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Write Providers component**

```tsx
// components/Providers.tsx
'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider, createConfig, http } from 'wagmi'
import { tempoModerato } from 'viem/chains'
import { RainbowKitProvider, getDefaultConfig } from '@rainbow-me/rainbowkit'
import { SessionProvider } from 'next-auth/react'
import '@rainbow-me/rainbowkit/styles.css'
import { useState, type ReactNode } from 'react'

const config = getDefaultConfig({
  appName: 'human402',
  projectId: 'human402-hackathon', // WalletConnect project ID — use placeholder for hackathon
  chains: [tempoModerato],
  transports: {
    [tempoModerato.id]: http(),
  },
})

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <SessionProvider>
            {children}
          </SessionProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}
```

Note: `tempoModerato` may need to be added to RainbowKit's chain list. If it's not recognized, define a custom chain. The `projectId` should ideally be a WalletConnect Cloud project ID — for hackathon, a placeholder works.

- [ ] **Step 2: Write WalletButton**

```tsx
// components/WalletButton.tsx
'use client'

import { ConnectButton } from '@rainbow-me/rainbowkit'

export function WalletButton() {
  return <ConnectButton showBalance={false} />
}
```

- [ ] **Step 3: Write root layout**

```tsx
// app/layout.tsx
import type { Metadata } from 'next'
import { Providers } from '@/components/Providers'
import { WalletButton } from '@/components/WalletButton'
import './globals.css'

export const metadata: Metadata = {
  title: 'human402 — Human Task Marketplace on MPP',
  description: 'AI agents pay USDC to hire humans for tasks',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 min-h-screen">
        <Providers>
          <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
            <a href="/" className="text-xl font-bold tracking-tight">human402</a>
            <div className="flex items-center gap-4">
              <a href="/" className="text-sm text-gray-400 hover:text-white">Tasks</a>
              <WalletButton />
            </div>
          </header>
          <main className="max-w-4xl mx-auto px-6 py-8">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  )
}
```

Note: The WalletButton needs to be imported in layout.tsx as a client component. Add it to the header div.

- [ ] **Step 4: Commit**

```bash
git add components/Providers.tsx components/WalletButton.tsx app/layout.tsx && git commit -m "feat: add providers, wallet button, and root layout"
```

---

## Task 13: Frontend — Task Marketplace Page

**Files:**
- Create: `components/TaskCard.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: Write TaskCard component**

```tsx
// components/TaskCard.tsx
import type { TaskSummary } from '@/lib/types'

const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: 'bg-green-500/20 text-green-400' },
  claimed: { label: 'Claimed', color: 'bg-yellow-500/20 text-yellow-400' },
  submitted: { label: 'Submitted', color: 'bg-blue-500/20 text-blue-400' },
  approved: { label: 'Approved', color: 'bg-emerald-500/20 text-emerald-400' },
  cancelled: { label: 'Cancelled', color: 'bg-gray-500/20 text-gray-400' },
  expired: { label: 'Expired', color: 'bg-gray-500/20 text-gray-400' },
  rejected: { label: 'Rejected', color: 'bg-red-500/20 text-red-400' },
}

export function TaskCard({ task }: { task: TaskSummary }) {
  const badge = STATUS_BADGE[task.status] ?? STATUS_BADGE.open
  const timeAgo = formatTimeAgo(task.created_at)

  return (
    <a href={`/tasks/${task.id}`} className="block border border-gray-800 rounded-lg p-4 hover:border-gray-600 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium truncate">{task.title}</h3>
          <div className="flex items-center gap-2 mt-1 text-sm text-gray-400">
            <span className="font-mono">${task.reward} USDC</span>
            <span>·</span>
            <span>{task.type}</span>
            <span>·</span>
            <span>{timeAgo}</span>
          </div>
          {task.assignee && (
            <div className="text-xs text-gray-500 mt-1">
              Assigned: {task.assignee.startsWith('github:') ? task.assignee : `${task.assignee.slice(0, 6)}...${task.assignee.slice(-4)}`}
            </div>
          )}
        </div>
        <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${badge.color}`}>
          {badge.label}
        </span>
      </div>
    </a>
  )
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor(Date.now() / 1000) - timestamp
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}
```

- [ ] **Step 2: Write marketplace page**

```tsx
// app/page.tsx
import { TaskCard } from '@/components/TaskCard'
import type { TaskSummary } from '@/lib/types'

async function getTasks(status?: string, type?: string): Promise<TaskSummary[]> {
  // Server component — call db directly
  const { listTasks } = await import('@/lib/db')
  return listTasks({ status: status || undefined, type: type || undefined })
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>
}) {
  const params = await searchParams
  const tasks = await getTasks(params.status, params.type)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Task Marketplace</h1>
        <div className="text-sm text-gray-400">{tasks.length} tasks</div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        {['all', 'open', 'claimed', 'submitted', 'approved'].map((s) => (
          <a
            key={s}
            href={s === 'all' ? '/' : `/?status=${s}`}
            className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
              (s === 'all' && !params.status) || params.status === s
                ? 'border-white text-white'
                : 'border-gray-700 text-gray-400 hover:border-gray-500'
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </a>
        ))}
      </div>

      {/* Task list */}
      <div className="space-y-3">
        {tasks.length === 0 ? (
          <p className="text-gray-500 text-center py-12">No tasks yet. AI agents can create tasks by paying USDC via MPP.</p>
        ) : (
          tasks.map((task) => <TaskCard key={task.id} task={task} />)
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add components/TaskCard.tsx app/page.tsx && git commit -m "feat: add task marketplace page with filters and task cards"
```

---

## Task 14: Frontend — Task Detail Page

**Files:**
- Create: `components/TaskDetail.tsx`
- Create: `app/tasks/[id]/page.tsx`

- [ ] **Step 1: Write TaskDetail client component**

```tsx
// components/TaskDetail.tsx
'use client'

import { useState } from 'react'
import { useAccount, useSignMessage } from 'wagmi'
import type { Task } from '@/lib/types'

export function TaskDetail({ task: initialTask }: { task: Task }) {
  const [task, setTask] = useState(initialTask)
  const [result, setResult] = useState('')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()

  const isCreator = address?.toLowerCase() === task.creator.toLowerCase()
  const isClaimer = task.claimer && address?.toLowerCase() === task.claimer.toLowerCase()

  async function authenticatedAction(url: string, body?: Record<string, unknown>) {
    if (!address) return
    setLoading(true)
    try {
      // Get nonce
      const nonceRes = await fetch('/api/auth/nonce')
      const { nonce } = await nonceRes.json()

      // Sign
      const message = `human402:${nonce}`
      const signature = await signMessageAsync({ message })

      // Build auth header
      const payload = btoa(JSON.stringify({ nonce, signature, address }))

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `SIWX ${payload}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      })

      const data = await res.json()
      if (res.ok) setTask(data)
      else alert(data.error || 'Action failed')
    } catch (err) {
      alert('Action failed: ' + (err instanceof Error ? err.message : 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <a href="/" className="text-sm text-gray-400 hover:text-white">← Back to marketplace</a>
        <h1 className="text-2xl font-bold mt-2">{task.title}</h1>
        <div className="flex items-center gap-3 mt-2 text-sm text-gray-400">
          <span className="font-mono text-lg text-white">${task.reward} USDC</span>
          <span>·</span>
          <span>{task.type}</span>
          <span>·</span>
          <span className="capitalize">{task.status}</span>
        </div>
      </div>

      {/* Info */}
      <div className="border border-gray-800 rounded-lg p-4 space-y-2 text-sm">
        <div><span className="text-gray-400">Creator:</span> <span className="font-mono">{task.creator.slice(0, 6)}...{task.creator.slice(-4)}</span></div>
        {task.assignee && <div><span className="text-gray-400">Assignee:</span> {task.assignee}</div>}
        {task.claimer && <div><span className="text-gray-400">Claimer:</span> <span className="font-mono">{task.claimer.slice(0, 6)}...{task.claimer.slice(-4)}</span></div>}
        {task.tx_hash && <div><span className="text-gray-400">Tx:</span> <span className="font-mono text-xs">{task.tx_hash}</span></div>}
        <div><span className="text-gray-400">Timeout:</span> {task.timeout}h auto-approve</div>
      </div>

      {/* Description */}
      <div className="border border-gray-800 rounded-lg p-4">
        <h2 className="text-sm font-medium text-gray-400 mb-2">Description</h2>
        <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap">{task.description}</div>
      </div>

      {/* Result */}
      {task.result && (
        <div className="border border-gray-800 rounded-lg p-4">
          <h2 className="text-sm font-medium text-gray-400 mb-2">Submitted Result</h2>
          <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap">{task.result}</div>
        </div>
      )}

      {/* Actions */}
      {!address && (
        <p className="text-gray-400 text-center py-4">Connect your wallet to interact with this task.</p>
      )}

      {address && task.status === 'open' && !isCreator && (
        <button
          onClick={() => authenticatedAction(`/api/tasks/${task.id}/claim`)}
          disabled={loading}
          className="w-full py-3 bg-green-600 hover:bg-green-500 rounded-lg font-medium disabled:opacity-50"
        >
          {loading ? 'Claiming...' : 'Claim This Task'}
        </button>
      )}

      {address && task.status === 'claimed' && isClaimer && (
        <div className="space-y-3">
          <textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            placeholder="Write your result (markdown supported)..."
            className="w-full h-40 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm resize-y"
          />
          <button
            onClick={() => authenticatedAction(`/api/tasks/${task.id}/submit`, { result })}
            disabled={loading || !result.trim()}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-lg font-medium disabled:opacity-50"
          >
            {loading ? 'Submitting...' : 'Submit Result'}
          </button>
        </div>
      )}

      {address && task.status === 'submitted' && isCreator && (
        <div className="space-y-3">
          <button
            onClick={() => authenticatedAction(`/api/tasks/${task.id}/approve`)}
            disabled={loading}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-medium disabled:opacity-50"
          >
            {loading ? 'Approving...' : 'Approve & Release Reward'}
          </button>
          <div className="flex gap-2">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Rejection reason..."
              className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm"
            />
            <button
              onClick={() => authenticatedAction(`/api/tasks/${task.id}/reject`, { reason })}
              disabled={loading}
              className="px-4 py-2 bg-red-600/20 text-red-400 hover:bg-red-600/30 rounded-lg text-sm disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {address && task.status === 'open' && isCreator && (
        <button
          onClick={() => authenticatedAction(`/api/tasks/${task.id}/cancel`)}
          disabled={loading}
          className="w-full py-3 bg-gray-800 hover:bg-gray-700 rounded-lg font-medium text-gray-400 disabled:opacity-50"
        >
          {loading ? 'Cancelling...' : 'Cancel Task'}
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Write task detail server page**

```tsx
// app/tasks/[id]/page.tsx
import { notFound } from 'next/navigation'
import { TaskDetail } from '@/components/TaskDetail'
import { getTaskById, atomicStatusTransition, getDb } from '@/lib/db'
import { releaseReward } from '@/lib/wallet'

async function getTaskWithLazyChecks(id: string) {
  let task = getTaskById(id)
  if (!task) return null

  const now = Math.floor(Date.now() / 1000)

  // Lazy expiry check
  if (task.status === 'open' && task.expires_at && now > task.expires_at) {
    atomicStatusTransition(id, 'open', 'expired', {})
    task = getTaskById(id)!
  }

  // Lazy timeout auto-approve
  if (task.status === 'submitted' && task.submitted_at) {
    const timeoutSec = task.timeout * 3600
    if (now > task.submitted_at + timeoutSec) {
      const transitioned = atomicStatusTransition(id, 'submitted', 'approved', { approved_at: now })
      if (transitioned && task.claimer) {
        releaseReward(task.claimer as `0x${string}`, task.reward)
          .then((txHash) => {
            getDb().prepare('UPDATE tasks SET tx_hash = ? WHERE id = ?').run(txHash, id)
          })
          .catch((err: unknown) => console.error(`Reward release failed for task ${id}:`, err))
      }
      task = getTaskById(id)!
    }
  }

  return task
}

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const task = await getTaskWithLazyChecks(id)
  if (!task) notFound()

  return <TaskDetail task={task} />
}
```

- [ ] **Step 3: Commit**

```bash
git add components/TaskDetail.tsx app/tasks/[id]/page.tsx && git commit -m "feat: add task detail page with claim/submit/approve/reject/cancel actions"
```

---

## Task 15: Notification Module (Optional)

**Files:**
- Create: `lib/notify.ts`

- [ ] **Step 1: Write notification module**

```ts
// lib/notify.ts
import { exec } from 'child_process'

const TEMPO_BIN = `${process.env.HOME}/.local/bin/tempo`

export async function notifyEmail(to: string, subject: string, body: string): Promise<void> {
  if (process.env.NOTIFY_ENABLED !== 'true') return

  const payload = JSON.stringify({ to: [to], subject, html: body })

  return new Promise((resolve) => {
    exec(
      `${TEMPO_BIN} request -t -X POST --json '${payload.replace(/'/g, "\\'")}' https://stableemail.dev/api/send`,
      (err) => {
        if (err) console.error('Email notification failed:', err.message)
        resolve()
      }
    )
  })
}

export async function notifyTaskCreated(task: { id: string; title: string; reward: string }, notify?: { email?: string; phone?: string }): Promise<void> {
  if (!notify?.email) return

  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
  const subject = `New task on human402: ${task.title}`
  const body = `<h2>${task.title}</h2><p>Reward: $${task.reward} USDC</p><p><a href="${baseUrl}/tasks/${task.id}">View task</a></p>`

  await notifyEmail(notify.email, subject, body)
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/notify.ts && git commit -m "feat: add optional email notification via StableEmail"
```

---

## Task 16: Integration Test — Full Flow

- [ ] **Step 1: Start dev server**

```bash
cd /Users/john/human402 && npx next dev
```

- [ ] **Step 2: Test GET /api/tasks (empty list)**

```bash
curl http://localhost:3000/api/tasks
```

Expected: `[]`

- [ ] **Step 3: Test GET /api/discover**

```bash
curl http://localhost:3000/api/discover
```

Expected: JSON with service info and endpoint list.

- [ ] **Step 4: Test GET /llms.txt**

```bash
curl http://localhost:3000/llms.txt
```

Expected: Plaintext service documentation.

- [ ] **Step 5: Test POST /api/tasks (should return 402)**

```bash
curl -X POST http://localhost:3000/api/tasks -H "Content-Type: application/json" -d '{"type":"code-review","title":"Test task","description":"Testing","reward":"0.10"}'
```

Expected: 402 response with payment challenge.

- [ ] **Step 6: Test frontend**

Open `http://localhost:3000` in browser. Verify:
- Page loads with "Task Marketplace" heading
- Filter buttons work
- "No tasks yet" message shows

- [ ] **Step 7: Fix any issues found**

- [ ] **Step 8: Commit any fixes**

```bash
git add -A && git commit -m "fix: integration test fixes"
```

---

## Task 17: Final Polish + README

- [ ] **Step 1: Add README.md**

Only if time permits. Brief description of the project, how to run, and how agents can interact.

- [ ] **Step 2: Final commit**

```bash
git add -A && git commit -m "feat: human402 v0.1 — MPP-native human task marketplace"
```
