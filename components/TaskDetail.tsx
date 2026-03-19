'use client'

import { useState } from 'react'
import { useAccount, useSignMessage } from 'wagmi'
import type { Task, TaskStatus } from '@/lib/types'

const statusColors: Record<TaskStatus, string> = {
  open: 'bg-green-500/20 text-green-400',
  claimed: 'bg-yellow-500/20 text-yellow-400',
  submitted: 'bg-blue-500/20 text-blue-400',
  approved: 'bg-emerald-500/20 text-emerald-400',
  rejected: 'bg-red-500/20 text-red-400',
  cancelled: 'bg-gray-500/20 text-gray-400',
  expired: 'bg-gray-500/20 text-gray-400',
}

export default function TaskDetail({ task: initialTask }: { task: Task }) {
  const [task, setTask] = useState(initialTask)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultText, setResultText] = useState('')
  const [rejectReason, setRejectReason] = useState('')

  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()

  const isCreator = address?.toLowerCase() === task.creator.toLowerCase()
  const isClaimer =
    task.claimer && address?.toLowerCase() === task.claimer.toLowerCase()

  async function authenticatedAction(
    endpoint: string,
    body: Record<string, unknown>
  ) {
    setLoading(true)
    setError(null)
    try {
      // 1. Fetch nonce
      const nonceRes = await fetch('/api/auth/nonce')
      const { nonce } = await nonceRes.json()

      // 2. Sign message
      const signature = await signMessageAsync({
        message: `human402:${nonce}`,
      })

      // 3. Build SIWX auth header
      const authPayload = btoa(
        JSON.stringify({ nonce, signature, address })
      )

      // 4. Make authenticated request
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `SIWX ${authPayload}`,
        },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(
          (data as { error?: string }).error || `Request failed: ${res.status}`
        )
      }

      const updated = await res.json()
      if (updated.task) {
        setTask(updated.task as Task)
      }
      return updated
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  function handleClaim() {
    authenticatedAction(`/api/tasks/${task.id}/claim`, {})
  }

  function handleSubmit() {
    if (!resultText.trim()) return
    authenticatedAction(`/api/tasks/${task.id}/submit`, {
      result: resultText,
    })
  }

  function handleApprove() {
    authenticatedAction(`/api/tasks/${task.id}/approve`, {})
  }

  function handleReject() {
    authenticatedAction(`/api/tasks/${task.id}/reject`, {
      reason: rejectReason,
    })
  }

  function handleCancel() {
    authenticatedAction(`/api/tasks/${task.id}/cancel`, {})
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-100">{task.title}</h1>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${statusColors[task.status]}`}
          >
            {task.status}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-gray-400">
          <span className="font-medium text-gray-200">
            ${task.reward} USDC
          </span>
          <span>Type: {task.type}</span>
          <span>Timeout: {task.timeout}h</span>
        </div>
      </div>

      {/* Info fields */}
      <div className="space-y-2 rounded-lg border border-gray-800 bg-gray-900 p-4 text-sm">
        <div>
          <span className="text-gray-500">Creator: </span>
          <span className="text-gray-300 font-mono">{task.creator}</span>
        </div>
        {task.assignee && (
          <div>
            <span className="text-gray-500">Assignee: </span>
            <span className="text-gray-300 font-mono">{task.assignee}</span>
          </div>
        )}
        {task.claimer && (
          <div>
            <span className="text-gray-500">Claimer: </span>
            <span className="text-gray-300 font-mono">{task.claimer}</span>
          </div>
        )}
        {task.tx_hash && (
          <div>
            <span className="text-gray-500">Tx Hash: </span>
            <span className="text-gray-300 font-mono text-xs break-all">
              {task.tx_hash}
            </span>
          </div>
        )}
      </div>

      {/* Description */}
      <div>
        <h2 className="text-lg font-semibold text-gray-200 mb-2">
          Description
        </h2>
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-gray-300 whitespace-pre-wrap">
          {task.description}
        </div>
      </div>

      {/* Result */}
      {task.result && (
        <div>
          <h2 className="text-lg font-semibold text-gray-200 mb-2">Result</h2>
          <div className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-gray-300 whitespace-pre-wrap">
            {task.result}
          </div>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="rounded-lg border border-red-800 bg-red-900/20 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Action buttons */}
      <div className="space-y-3">
        {/* Open + not creator -> Claim */}
        {task.status === 'open' && address && !isCreator && (
          <button
            onClick={handleClaim}
            disabled={loading}
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Claiming...' : 'Claim'}
          </button>
        )}

        {/* Claimed + isClaimer -> Submit */}
        {task.status === 'claimed' && isClaimer && (
          <div className="space-y-2">
            <textarea
              value={resultText}
              onChange={(e) => setResultText(e.target.value)}
              placeholder="Enter your result..."
              className="w-full rounded-lg border border-gray-700 bg-gray-800 p-3 text-sm text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              rows={4}
            />
            <button
              onClick={handleSubmit}
              disabled={loading || !resultText.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Submit Result'}
            </button>
          </div>
        )}

        {/* Submitted + isCreator -> Approve / Reject */}
        {task.status === 'submitted' && isCreator && (
          <div className="flex flex-wrap items-start gap-3">
            <button
              onClick={handleApprove}
              disabled={loading}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? 'Approving...' : 'Approve'}
            </button>
            <div className="flex items-start gap-2">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Rejection reason..."
                className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-red-500 focus:outline-none"
              />
              <button
                onClick={handleReject}
                disabled={loading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        )}

        {/* Open + isCreator -> Cancel */}
        {task.status === 'open' && isCreator && (
          <button
            onClick={handleCancel}
            disabled={loading}
            className="rounded-lg bg-gray-600 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
          >
            {loading ? 'Cancelling...' : 'Cancel'}
          </button>
        )}
      </div>
    </div>
  )
}
