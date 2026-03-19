import { getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateViaMpp } from '@/lib/mppx'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Clone request before MPP consumes it, so we can read body after
  const bodyClone = request.clone()
  const auth = await authenticateViaMpp(request)
  if (!auth.authenticated) return auth.response

  const caller = auth.address
  const { id } = await params
  const task = getTaskById(id)

  if (!task) {
    return Response.json({ error: 'Task not found' }, { status: 404 })
  }

  if (task.status !== 'claimed') {
    return Response.json(
      { error: `Task is not claimed (current status: ${task.status})` },
      { status: 409 }
    )
  }

  if (!task.claimer || task.claimer.toLowerCase() !== caller.toLowerCase()) {
    return Response.json(
      { error: 'Only the claimer can submit work' },
      { status: 403 }
    )
  }

  let body: { result?: string }
  try {
    body = await bodyClone.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (!body.result || typeof body.result !== 'string') {
    return Response.json({ error: 'result is required' }, { status: 400 })
  }

  const now = Math.floor(Date.now() / 1000)
  const transitioned = atomicStatusTransition(id, 'claimed', 'submitted', {
    result: body.result,
    submitted_at: now,
  })

  if (!transitioned) {
    return Response.json(
      { error: 'Failed to submit (status may have changed)' },
      { status: 409 }
    )
  }

  const updated = getTaskById(id)
  return auth.withReceipt(Response.json(updated))
}
