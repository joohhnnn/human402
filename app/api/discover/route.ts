export async function GET() {
  return Response.json({
    name: 'human402',
    description: 'MPP-native human task marketplace',
    version: '0.1.0',
    endpoints: [
      {
        method: 'POST',
        path: '/api/tasks',
        description: 'Create a new task (requires MPP payment of reward amount)',
        auth: 'MPP (402 payment)',
      },
      {
        method: 'GET',
        path: '/api/tasks',
        description: 'List tasks with optional ?status and ?type filters',
        auth: 'none',
      },
      {
        method: 'GET',
        path: '/api/tasks/:id',
        description: 'Get task details by ID (includes lazy expiry/auto-approve checks)',
        auth: 'none',
      },
      {
        method: 'POST',
        path: '/api/tasks/:id/claim',
        description: 'Claim an open task',
        auth: 'SIWX',
      },
      {
        method: 'POST',
        path: '/api/tasks/:id/submit',
        description: 'Submit work result for a claimed task',
        auth: 'SIWX',
      },
      {
        method: 'POST',
        path: '/api/tasks/:id/approve',
        description: 'Approve submitted work and release reward',
        auth: 'SIWX (creator only)',
      },
      {
        method: 'POST',
        path: '/api/tasks/:id/reject',
        description: 'Reject submitted work (force-approves after 3 rejections)',
        auth: 'SIWX (creator only)',
      },
      {
        method: 'POST',
        path: '/api/tasks/:id/cancel',
        description: 'Cancel an open task',
        auth: 'SIWX (creator only)',
      },
      {
        method: 'GET',
        path: '/api/auth/nonce',
        description: 'Get a nonce for SIWX authentication',
        auth: 'none',
      },
      {
        method: 'GET',
        path: '/api/auth/nextauth',
        description: 'NextAuth.js GitHub OAuth endpoints',
        auth: 'OAuth',
      },
      {
        method: 'GET',
        path: '/api/discover',
        description: 'This endpoint - service discovery',
        auth: 'none',
      },
      {
        method: 'GET',
        path: '/llms.txt',
        description: 'LLM-readable service documentation',
        auth: 'none',
      },
    ],
  })
}
