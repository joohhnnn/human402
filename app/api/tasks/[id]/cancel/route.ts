import { getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateViaMpp } from '@/lib/mppx'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateViaMpp(request)
  if (!auth.authenticated) return auth.response

  const caller = auth.address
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
  return auth.withReceipt(
    Response.json({
      ...updated,
      refund: false,
      note: 'Refunds not yet supported',
    })
  )
}
