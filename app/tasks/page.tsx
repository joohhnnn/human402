import { listTasks } from '@/lib/db'
import TaskCard from '@/components/TaskCard'
import Link from 'next/link'
import type { TaskStatus } from '@/lib/types'

const FILTER_OPTIONS: { label: string; value: string | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Open', value: 'open' },
  { label: 'Claimed', value: 'claimed' },
  { label: 'Submitted', value: 'submitted' },
  { label: 'Approved', value: 'approved' },
]

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const statusFilter = typeof params.status === 'string' ? params.status : undefined
  const typeFilter = typeof params.type === 'string' ? params.type : undefined

  const tasks = listTasks({
    status: statusFilter,
    type: typeFilter,
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Tasks</h1>
        <span className="text-sm text-gray-500">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((opt) => {
          const isActive = statusFilter === opt.value || (!statusFilter && !opt.value)
          const href = opt.value ? `/tasks?status=${opt.value}` : '/tasks'
          return (
            <Link
              key={opt.label}
              href={href}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-gray-100 text-gray-900'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200'
              }`}
            >
              {opt.label}
            </Link>
          )
        })}
      </div>

      {/* Task list */}
      {tasks.length > 0 ? (
        <div className="space-y-3">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-8 text-center text-gray-500">
          No tasks found{statusFilter ? ` with status "${statusFilter}"` : ''}.
        </div>
      )}
    </div>
  )
}
