// lib/wallet.ts
import { createClient, http, parseUnits, formatUnits } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { tempoModerato } from 'viem/chains'
import { tempoActions } from 'viem/tempo'

export const USDC_ADDRESS = '0x20c000000000000000000000b9537d11c60e8b50' as const
export const USDC_DECIMALS = 6

function getClient() {
  const key = process.env.HOT_WALLET_KEY
  if (!key) throw new Error('HOT_WALLET_KEY not set')

  return createClient({
    account: privateKeyToAccount(key as `0x${string}`),
    chain: tempoModerato.extend({ feeToken: USDC_ADDRESS }),
    transport: http(),
  }).extend(tempoActions())
}

let _client: ReturnType<typeof getClient> | null = null

export function getWalletClient() {
  if (!_client) _client = getClient()
  return _client
}

export function getServiceWalletAddress(): string {
  return getWalletClient().account.address
}

export async function releaseReward(to: `0x${string}`, amount: string): Promise<string> {
  const client = getWalletClient()
  const { receipt } = await client.token.transferSync({
    amount: parseUnits(amount, USDC_DECIMALS),
    to,
    token: USDC_ADDRESS,
  })
  return receipt.transactionHash
}

export async function getWalletBalance(): Promise<{ raw: bigint; formatted: string }> {
  const client = getWalletClient()
  const balance = await client.token.getBalance({
    account: client.account.address,
    token: USDC_ADDRESS,
  })
  return {
    raw: balance,
    formatted: formatUnits(balance, USDC_DECIMALS),
  }
}
