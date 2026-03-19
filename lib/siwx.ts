// lib/siwx.ts — SIWX Auth Module
import { recoverMessageAddress } from 'viem'
import crypto from 'crypto'

// In-memory nonce store with TTL
const nonceStore = new Map<string, { createdAt: number }>()
const NONCE_TTL_MS = 5 * 60 * 1000 // 5 minutes

// Periodic cleanup every 60 seconds
setInterval(() => {
  const now = Date.now()
  for (const [nonce, { createdAt }] of nonceStore) {
    if (now - createdAt > NONCE_TTL_MS) {
      nonceStore.delete(nonce)
    }
  }
}, 60_000).unref()

/**
 * Generates a random nonce and stores it for later verification.
 */
export function generateNonce(): string {
  const nonce = crypto.randomBytes(16).toString('hex')
  nonceStore.set(nonce, { createdAt: Date.now() })
  return nonce
}

interface SiwxPayload {
  nonce: string
  signature: `0x${string}`
  address: string
}

/**
 * Verifies a SIWX authorization header.
 *
 * Header format: SIWX <base64({nonce, signature, address})>
 *
 * @param authHeader - The raw Authorization header value
 * @returns The verified wallet address
 * @throws If the header is invalid, nonce is expired, or signature doesn't match
 */
export async function verifySiwx(authHeader: string): Promise<string> {
  if (!authHeader.startsWith('SIWX ')) {
    throw new Error('Invalid auth scheme, expected SIWX')
  }

  const encoded = authHeader.slice(5)
  let payload: SiwxPayload
  try {
    const decoded = Buffer.from(encoded, 'base64').toString('utf-8')
    payload = JSON.parse(decoded)
  } catch {
    throw new Error('Invalid SIWX payload encoding')
  }

  const { nonce, signature, address } = payload
  if (!nonce || !signature || !address) {
    throw new Error('Missing required fields in SIWX payload')
  }

  // Check nonce exists and hasn't expired
  const stored = nonceStore.get(nonce)
  if (!stored) {
    throw new Error('Invalid or expired nonce')
  }
  if (Date.now() - stored.createdAt > NONCE_TTL_MS) {
    nonceStore.delete(nonce)
    throw new Error('Nonce expired')
  }

  // Delete nonce to prevent reuse
  nonceStore.delete(nonce)

  // Recover address from signature and verify it matches the claimed address
  const message = `human402:${nonce}`
  const recovered = await recoverMessageAddress({
    message,
    signature,
  })

  if (recovered.toLowerCase() !== address.toLowerCase()) {
    throw new Error('Signature does not match claimed address')
  }

  return address
}

/**
 * Authenticates a request by extracting and verifying the Authorization header.
 *
 * @param request - The incoming HTTP request
 * @returns The verified wallet address
 * @throws If the Authorization header is missing or invalid
 */
export async function authenticateRequest(request: Request): Promise<string> {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader) {
    throw new Error('Missing Authorization header')
  }
  return verifySiwx(authHeader)
}
