import { getDb, getTaskById, atomicStatusTransition } from '@/lib/db'
import { authenticateRequest } from '@/lib/siwx'
import { releaseReward } from '@/lib/wallet'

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

  if (task.status !== 'submitted') {
    return Response.json(
      { error: `Task is not submitted (current status: ${task.status})` },
      { status: 409 }
    )
  }

  if (task.creator.toLowerCase() !== caller.toLowerCase()) {
    return Response.json(
      { error: 'Only the creator can reject' },
      { status: 403 }
    )
  }

  const now = Math.floor(Date.now() / 1000)

  // If rejection_count >= 3, force-approve instead
  if (task.rejection_count >= 3) {
    const transitioned = atomicStatusTransition(id, 'submitted', 'approved', {
      approved_at: now,
    })

    if (transitioned && task.claimer) {
      // Fire-and-forget: release reward
      releaseReward(task.claimer as `0x${string}`, task.reward)
        .then((txHash) => {
          getDb()
            .prepare('UPDATE tasks SET tx_hash = ? WHERE id = ?')
            .run(txHash, id)
        })
        .catch(() => {
          // Reward release failed; will need manual intervention
        })
    }

    const updated = getTaskById(id)
    return Response.json({
      ...updated,
      note: 'Force-approved after too many rejections',
    })
  }

  // Reset task to open state, clear claimer/result/submitted_at/claimed_at, increment rejection_count
  const db = getDb()
  const result = db
    .prepare(
      `UPDATE tasks
       SET status = 'open',
           claimer = NULL,
           result = NULL,
           submitted_at = NULL,
           claimed_at = NULL,
           rejection_count = rejection_count + 1
       WHERE id = ? AND status = 'submitted'`
    )
    .run(id)

  if (result.changes === 0) {
    return Response.json(
      { error: 'Failed to reject (status may have changed)' },
      { status: 409 }
    )
  }

  const updated = getTaskById(id)
  return Response.json(updated)
}
