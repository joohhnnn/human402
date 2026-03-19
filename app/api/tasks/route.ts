import { type NextRequest } from 'next/server'
import { nanoid } from 'nanoid'
import { validateCreateTaskInput } from '@/lib/types'
import { createTask, listTasks } from '@/lib/db'
import { handlePaidRequest } from '@/lib/mppx'
import { notifyTaskCreated } from '@/lib/notify'

export async function POST(request: NextRequest) {
  // Clone before reading body so mppx can also read it
  const cloned = request.clone()

  let body: unknown
  try {
    body = await cloned.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const validation = validateCreateTaskInput(body)
  if (!validation.valid) {
    return Response.json({ error: validation.error }, { status: 400 })
  }

  const { data } = validation
  const result = await handlePaidRequest(request, data.reward)

  if (!result.paid) {
    return result.response
  }

  const now = Math.floor(Date.now() / 1000)
  const sevenDays = 7 * 24 * 60 * 60

  const task = createTask({
    id: nanoid(12),
    type: data.type,
    title: data.title,
    description: data.description,
    reward: data.reward,
    status: 'open',
    creator: result.creator,
    assignee: data.assignee ?? null,
    timeout: data.timeout ?? 72,
    expires_at: now + sevenDays,
    created_at: now,
  })

  // Fire-and-forget notification
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
  notifyTaskCreated(task, baseUrl, data.notify)

  const response = Response.json(task, { status: 201 })
  return result.withReceipt(response)
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const status = searchParams.get('status') ?? undefined
  const type = searchParams.get('type') ?? undefined

  const tasks = listTasks({ status, type })
  return Response.json(tasks)
}
