import { getDb, getTaskById, atomicStatusTransition } from '@/lib/db'
import { releaseReward } from '@/lib/wallet'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const task = getTaskById(id)

  if (!task) {
    return Response.json({ error: 'Task not found' }, { status: 404 })
  }

  const now = Math.floor(Date.now() / 1000)

  // Lazy expiry check: open tasks past their expiration
  if (task.status === 'open' && task.expires_at && now > task.expires_at) {
    atomicStatusTransition(id, 'open', 'expired')
    const updated = getTaskById(id)
    return Response.json(updated)
  }

  // Lazy timeout auto-approve: submitted tasks past their timeout
  if (
    task.status === 'submitted' &&
    task.submitted_at &&
    now > task.submitted_at + task.timeout * 3600
  ) {
    const transitioned = atomicStatusTransition(id, 'submitted', 'approved', {
      approved_at: now,
    })

    if (transitioned && task.claimer) {
      // Fire-and-forget: release reward and update tx_hash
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
    return Response.json(updated)
  }

  return Response.json(task)
}
