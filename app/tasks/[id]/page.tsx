import { notFound } from 'next/navigation'
import { getTaskById, atomicStatusTransition, getDb } from '@/lib/db'
import TaskDetail from '@/components/TaskDetail'

export default async function TaskPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  // Lazy timeout/expiry checks
  const now = Math.floor(Date.now() / 1000)
  const db = getDb()

  // Expire open tasks past expires_at
  db.prepare(
    "UPDATE tasks SET status = 'expired' WHERE status = 'open' AND expires_at IS NOT NULL AND expires_at < ?"
  ).run(now)

  // Expire claimed tasks where claim has timed out
  db.prepare(
    "UPDATE tasks SET status = 'open', claimer = NULL, claimed_at = NULL WHERE status = 'claimed' AND claimed_at IS NOT NULL AND timeout IS NOT NULL AND (claimed_at + timeout * 3600) < ?"
  ).run(now)

  const task = getTaskById(id)
  if (!task) {
    notFound()
  }

  return <TaskDetail task={task} />
}
