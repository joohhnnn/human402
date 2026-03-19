// lib/mppx.ts — MPP Payment Module
import { Mppx, tempo } from 'mppx/server'
import { Credential } from 'mppx'
import { getServiceWalletAddress, USDC_ADDRESS, USDC_DECIMALS } from './wallet'

const mppx = Mppx.create({
  methods: [
    tempo.charge({
      currency: USDC_ADDRESS,
      decimals: USDC_DECIMALS,
      recipient: getServiceWalletAddress() as `0x${string}`,
    }),
  ],
  secretKey: process.env.MPP_SECRET_KEY,
})

type PaidResult =
  | { paid: false; response: Response }
  | { paid: true; creator: string; withReceipt: (response: Response) => Response }

type AuthResult =
  | { authenticated: false; response: Response }
  | { authenticated: true; address: string; withReceipt: (response: Response) => Response }

/**
 * Handles a paid request by issuing a 402 challenge or verifying payment.
 *
 * @param request - The incoming HTTP request
 * @param amount - The amount to charge (as a string, e.g. "1.50")
 * @returns Payment result with either a 402 challenge response or payment info
 */
export async function handlePaidRequest(
  request: Request,
  amount: string,
): Promise<PaidResult> {
  const handler = mppx.tempo.charge({ amount })
  const result = await handler(request)

  if (result.status === 402) {
    return { paid: false, response: result.challenge }
  }

  // Extract creator wallet from credential source (DID format: did:pkh:eip155:4217:0x...)
  const credential = Credential.fromRequest(request)
  const source = credential.source ?? ''
  const creator = source.startsWith('did:pkh:eip155:')
    ? source.split(':').pop()!
    : source

  return {
    paid: true,
    creator,
    withReceipt: result.withReceipt,
  }
}

/**
 * Authenticate a request via MPP with $0 charge (free but proves wallet identity).
 * This lets tempo CLI users authenticate without SIWX.
 */
export async function authenticateViaMpp(
  request: Request,
): Promise<AuthResult> {
  const handler = mppx.tempo.charge({ amount: '0' })
  const result = await handler(request)

  if (result.status === 402) {
    return { authenticated: false, response: result.challenge }
  }

  const credential = Credential.fromRequest(request)
  const source = credential.source ?? ''
  const address = source.startsWith('did:pkh:eip155:')
    ? source.split(':').pop()!
    : source

  return {
    authenticated: true,
    address: address.toLowerCase(),
    withReceipt: result.withReceipt,
  }
}
