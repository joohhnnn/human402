import { getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let caller: string
  try {
    caller = await authenticateRequest(request)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed'
    return Response.json({ error: message }, { status: 401 })
  }

  const { id } = await params
  const task = getTaskById(id)

  if (!task) {
    return Response.json({ error: 'Task not found' }, { status: 404 })
  }

  if (task.status !== 'open') {
    return Response.json(
      { error: `Task is not open (current status: ${task.status})` },
      { status: 409 }
    )
  }

  if (task.creator.toLowerCase() !== caller.toLowerCase()) {
    return Response.json(
      { error: 'Only the creator can cancel' },
      { status: 403 }
    )
  }

  const transitioned = atomicStatusTransition(id, 'open', 'cancelled')

  if (!transitioned) {
    return Response.json(
      { error: 'Failed to cancel (status may have changed)' },
      { status: 409 }
    )
  }

  const updated = getTaskById(id)
  return Response.json({
    ...updated,
    refund: false,
    note: 'Refunds not yet supported',
  })
}
