import { authenticateRequest } from '@/lib/siwx'
import { getUserByWallet } from '@/lib/db'

export async function GET(request: Request) {
  // Verify SIWX wallet auth
  let wallet: string
  try {
    wallet = await authenticateRequest(request)
  } catch {
    return Response.json(
      { error: 'Please connect your wallet first' },
      { status: 401 }
    )
  }

  const user = getUserByWallet(wallet)

  return Response.json({
    wallet,
    github: user?.github ?? null,
    linked: !!user?.github,
  })
}
