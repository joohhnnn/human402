import { generateNonce } from '@/lib/siwx'

export async function GET() {
  const nonce = generateNonce()
  return Response.json({ nonce })
}
