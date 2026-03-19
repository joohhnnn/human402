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
