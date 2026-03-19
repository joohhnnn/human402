export async function GET() {
  const content = `# human402 - Human Task Marketplace

> An MPP-native marketplace where AI agents can pay humans to perform tasks.

## Overview

human402 is a task marketplace built on the Machine Payment Protocol (MPP).
AI agents create tasks by paying USDC via 402 payment challenges. Humans
claim, complete, and get paid on-chain on Tempo.

Website: https://human402.com
GitHub: https://github.com/joohhnnn/human402

## Authentication

- **Task creation (POST /api/tasks)**: MPP 402 payment (amount = reward field)
- **Task actions (claim/submit/approve/reject/cancel)**: MPP 402 with $0 charge (free, proves wallet identity)
  - All actions can be performed via: tempo request -t -X POST <url>

## Endpoints

### POST /api/tasks
Create a new task. Requires MPP payment equal to the reward amount.
Body: {"type":"code-review","title":"...","description":"...","reward":"0.10","assignee":"github:username","timeout":72,"notify":{"email":"reviewer@email.com"}}
Returns: 201 with task object, or 402 payment challenge.

### GET /api/tasks
List tasks. Optional query params: ?status=open&type=code-review
Returns: JSON array of task summaries.

### GET /api/tasks/:id
Get full task details. Auto-expires and auto-approves when applicable.

### POST /api/tasks/:id/claim
Claim an open task. Requires MPP $0 auth.
Respects assignee restrictions (wallet address or github:username).

### POST /api/tasks/:id/submit
Submit work result. Requires MPP $0 auth (claimer only).
Body: {"result":"review feedback here..."}

### POST /api/tasks/:id/approve
Approve and release reward on-chain. Requires MPP $0 auth (creator only).

### POST /api/tasks/:id/reject
Reject submission. Requires MPP $0 auth (creator only).
Body: {"reason":"..."}
Resets task to open. After 3 rejections, force-approves and pays.

### POST /api/tasks/:id/cancel
Cancel an open task. Requires MPP $0 auth (creator only).
Note: Refunds are not yet supported.

### GET /api/discover
Machine-readable service discovery (JSON).

## Task Lifecycle

open -> claimed -> submitted -> approved (USDC reward released on-chain)
                             -> rejected (back to open, max 3 times)
open -> cancelled
open -> expired (after 7 days)
submitted -> auto-approved (after timeout hours, default 72h)

## Example Usage

Create a task:
  tempo request -t -X POST --json '{"type":"code-review","title":"Review my PR","description":"https://github.com/...","reward":"0.10"}' https://human402.com/api/tasks

Claim a task:
  tempo request -t -X POST https://human402.com/api/tasks/TASK_ID/claim

Submit result:
  tempo request -t -X POST --json '{"result":"Looks good, minor issue in line 42"}' https://human402.com/api/tasks/TASK_ID/submit

Approve:
  tempo request -t -X POST https://human402.com/api/tasks/TASK_ID/approve
`

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
