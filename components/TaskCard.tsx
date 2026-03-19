import Link from 'next/link'
import type { TaskSummary, TaskStatus } from '@/lib/types'

const statusColors: Record<TaskStatus, string> = {
  open: 'bg-green-500/20 text-green-400',
  claimed: 'bg-yellow-500/20 text-yellow-400',
  submitted: 'bg-blue-500/20 text-blue-400',
  approved: 'bg-emerald-500/20 text-emerald-400',
  rejected: 'bg-red-500/20 text-red-400',
  cancelled: 'bg-gray-500/20 text-gray-400',
  expired: 'bg-gray-500/20 text-gray-400',
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor(Date.now() / 1000) - timestamp
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function formatAssignee(assignee: string): string {
  if (assignee.startsWith('github:')) return assignee
  // Truncate wallet address
  return `${assignee.slice(0, 6)}...${assignee.slice(-4)}`
}

export default function TaskCard({ task }: { task: TaskSummary }) {
  return (
    <Link
      href={`/tasks/${task.id}`}
      className="block rounded-lg border border-gray-800 bg-gray-900 p-4 transition-colors hover:border-gray-700"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium text-gray-100 truncate">{task.title}</h3>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[task.status]}`}
        >
          {task.status}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-3 text-sm text-gray-400">
        <span className="font-medium text-gray-200">
          ${task.reward} USDC
        </span>
        <span>{task.type}</span>
        <span>{timeAgo(task.created_at)}</span>
      </div>
      {task.assignee && (
        <div className="mt-1 text-xs text-gray-500">
          Assignee: {formatAssignee(task.assignee)}
        </div>
      )}
    </Link>
  )
}
