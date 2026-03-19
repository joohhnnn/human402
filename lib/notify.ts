// lib/notify.ts — Notification Module
import { exec } from 'child_process'
import path from 'path'

const TEMPO_BIN = path.join(process.env.HOME || '/root', '.local/bin/tempo')

function isEnabled(): boolean {
  return process.env.NOTIFY_ENABLED === 'true' || process.env.NOTIFY_ENABLED === '1'
}

/**
 * Send an email notification via StableEmail (MPP service).
 * Fire-and-forget: does not block, logs errors.
 */
export function notifyEmail(to: string, subject: string, htmlBody: string): void {
  if (!isEnabled()) return

  const payload = JSON.stringify({
    to: [to],
    subject,
    html: htmlBody,
  })

  exec(
    `${TEMPO_BIN} request -t -X POST --json '${payload.replace(/'/g, "\\'")}' https://stableemail.dev/api/send`,
    { timeout: 15_000 },
    (err, _stdout, stderr) => {
      if (err) {
        console.error('[notify] Failed to send email:', err.message, stderr)
      } else {
        console.log(`[notify] Email sent to ${to}`)
      }
    }
  )
}

/**
 * Send a notification when a new task is created with an assignee.
 */
export function notifyTaskCreated(
  task: { id: string; title: string; type: string; reward: string; description: string },
  baseUrl: string,
  notify?: { email?: string; phone?: string }
): void {
  if (!isEnabled() || !notify?.email) return

  const taskUrl = `${baseUrl}/tasks/${task.id}`
  const subject = `[human402] You've been assigned: ${task.title}`
  const html = `
    <h2>New task on human402</h2>
    <p>Someone wants you to work on a task and is offering <strong>$${task.reward} USDC</strong>.</p>
    <table style="border-collapse:collapse;margin:16px 0">
      <tr><td style="padding:4px 12px 4px 0;color:#888">Title</td><td>${task.title}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#888">Type</td><td>${task.type}</td></tr>
      <tr><td style="padding:4px 12px 4px 0;color:#888">Reward</td><td>$${task.reward} USDC</td></tr>
    </table>
    <p><strong>Description:</strong></p>
    <pre style="background:#f5f5f5;padding:12px;border-radius:4px;white-space:pre-wrap">${task.description}</pre>
    <p><a href="${taskUrl}" style="display:inline-block;padding:8px 16px;background:#16a34a;color:white;text-decoration:none;border-radius:6px">View & Claim Task</a></p>
    <p style="color:#888;font-size:12px">Or claim via CLI: tempo request -t -X POST ${baseUrl}/api/tasks/${task.id}/claim</p>
  `

  notifyEmail(notify.email, subject, html)
}
