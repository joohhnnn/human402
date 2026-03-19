import { getTaskById, atomicStatusTransition, getUserByGithub } from '@/lib/db'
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

  // Check assignee restriction
  if (task.assignee) {
    if (task.assignee.startsWith('0x')) {
      // Wallet address restriction
      if (task.assignee.toLowerCase() !== caller.toLowerCase()) {
        return Response.json(
          { error: 'This task is restricted to a specific wallet' },
          { status: 403 }
        )
      }
    } else if (task.assignee.startsWith('github:')) {
      // GitHub username restriction
      const githubUsername = task.assignee.slice('github:'.length)
      const user = getUserByGithub(githubUsername)
      if (!user || user.wallet.toLowerCase() !== caller.toLowerCase()) {
        return Response.json(
          { error: 'This task is restricted to a specific GitHub user' },
          { status: 403 }
        )
      }
    }
  }

  const now = Math.floor(Date.now() / 1000)
  const transitioned = atomicStatusTransition(id, 'open', 'claimed', {
    claimer: caller,
    claimed_at: now,
  })

  if (!transitioned) {
    return Response.json(
      { error: 'Failed to claim task (may have been claimed by another user)' },
      { status: 409 }
    )
  }

  const updated = getTaskById(id)
  return Response.json(updated)
}
