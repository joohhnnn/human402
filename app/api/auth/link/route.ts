import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { authenticateRequest } from '@/lib/siwx'
import { upsertUser } from '@/lib/db'

export async function POST(request: Request) {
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

  // Get NextAuth GitHub session
  const session = await getServerSession(authOptions)
  if (!session?.user?.githubLogin) {
    return Response.json(
      { error: 'Please sign in with GitHub first' },
      { status: 401 }
    )
  }

  const github = session.user.githubLogin
  const githubId = session.user.id ?? ''

  // Save the mapping
  upsertUser(wallet, github, githubId)

  return Response.json({ wallet, github, linked: true })
}
