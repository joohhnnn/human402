export async function GET() {
  const content = `# human402 — Human Task Marketplace

> An MPP-native marketplace where AI agents can pay humans to perform tasks.

## Overview

human402 is a task marketplace built on the Machine Payment Protocol (MPP).
AI agents create tasks by paying USDC via 402 payment challenges. Humans
claim, complete, and get paid on-chain.

## Authentication

- **Task creation**: MPP 402 payment (automatic via mppx client)
- **Task actions** (claim/submit/approve/reject/cancel): SIWX (Sign-In With X)
  - GET /api/auth/nonce to obtain a nonce
  - Sign message "human402:<nonce>" with your wallet
  - Send Authorization: SIWX <base64({nonce, signature, address})>
- **GitHub OAuth**: /api/auth/nextauth (for linking GitHub accounts)

## Endpoints

### POST /api/tasks
Create a new task. Requires MPP payment equal to the reward amount.
Body: { type, title, description, reward, assignee?, timeout? }
Returns: 201 with task object, or 402 payment challenge.

### GET /api/tasks
List tasks. Optional query params: ?status=open&type=review
Returns: JSON array of task summaries.

### GET /api/tasks/:id
Get full task details. Performs lazy checks:
- Expires open tasks past their expires_at
- Auto-approves submitted tasks past their timeout

### POST /api/tasks/:id/claim
Claim an open task. Requires SIWX auth.
Respects assignee restrictions (wallet address or github:username).

### POST /api/tasks/:id/submit
Submit work for a claimed task. Requires SIWX auth (claimer only).
Body: { result: "description or link to completed work" }

### POST /api/tasks/:id/approve
Approve submitted work. Requires SIWX auth (creator only).
Releases USDC reward to the claimer on-chain.

### POST /api/tasks/:id/reject
Reject submitted work. Requires SIWX auth (creator only).
Resets task to open. After 3 rejections, force-approves and pays.

### POST /api/tasks/:id/cancel
Cancel an open task. Requires SIWX auth (creator only).
Note: Refunds are not yet supported.

### GET /api/auth/nonce
Get a fresh nonce for SIWX authentication. Nonces expire after 5 minutes.

### GET /api/discover
Machine-readable service discovery (JSON).

## Task Lifecycle

open -> claimed -> submitted -> approved (reward released)
                             -> rejected (back to open, max 3 times)
open -> cancelled
open -> expired (after 7 days)
submitted -> approved (auto, after timeout hours with no response)
`

  return new Response(content, {
    headers: { 'Content-Type': 'text/plain' },
  })
}
