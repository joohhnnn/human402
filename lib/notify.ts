// lib/notify.ts — Notification Module
import { execSync } from 'child_process'
import type { Task } from './types'

function isEnabled(): boolean {
  return process.env.NOTIFY_ENABLED === 'true' || process.env.NOTIFY_ENABLED === '1'
}

/**
 * Send an email notification using the tempo CLI (StableEmail).
 */
export function notifyEmail(to: string, subject: string, body: string): void {
  if (!isEnabled()) return

  try {
    execSync(
      `tempo call StableEmail.send --to ${JSON.stringify(to)} --subject ${JSON.stringify(subject)} --body ${JSON.stringify(body)}`,
      { timeout: 10_000, stdio: 'ignore' }
    )
  } catch (err) {
    console.error('[notify] Failed to send email:', err instanceof Error ? err.message : err)
  }
}

/**
 * Send a notification when a new task is created.
 */
export function notifyTaskCreated(
  task: Task,
  notify?: { email?: string; phone?: string }
): void {
  if (!isEnabled() || !notify?.email) return

  const subject = `New task created: ${task.title}`
  const body = [
    `A new task has been created on human402.`,
    ``,
    `Title: ${task.title}`,
    `Type: ${task.type}`,
    `Reward: $${task.reward} USDC`,
    `Task ID: ${task.id}`,
    ``,
    `View it at your human402 dashboard.`,
  ].join('\n')

  notifyEmail(notify.email, subject, body)
}
