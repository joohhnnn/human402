'use client'

import { useSession, signIn } from 'next-auth/react'
import { useAccount, useSignMessage } from 'wagmi'
import { useState, useEffect, useCallback } from 'react'

export default function GitHubLink() {
  const { data: session } = useSession()
  const { address, isConnected } = useAccount()
  const { signMessageAsync } = useSignMessage()

  const [linkedGithub, setLinkedGithub] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const githubLogin = session?.user?.githubLogin

  // Check current linking status when wallet is connected
  const checkLinkStatus = useCallback(async () => {
    if (!isConnected || !address) return

    try {
      // Get a nonce for SIWX auth
      const nonceRes = await fetch('/api/auth/nonce')
      const { nonce } = await nonceRes.json()

      // Sign the message
      const message = `human402:${nonce}`
      const signature = await signMessageAsync({ message })

      // Build SIWX header
      const payload = btoa(
        JSON.stringify({ nonce, signature, address })
      )

      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `SIWX ${payload}` },
      })

      if (res.ok) {
        const data = await res.json()
        if (data.linked) {
          setLinkedGithub(data.github)
        }
      }
    } catch {
      // Silently fail on status check — user can still link manually
    }
  }, [isConnected, address, signMessageAsync])

  useEffect(() => {
    checkLinkStatus()
  }, [checkLinkStatus])

  const handleLink = async () => {
    if (!isConnected || !address) {
      setError('Please connect your wallet first')
      return
    }
    if (!githubLogin) {
      setError('Please sign in with GitHub first')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Get a nonce
      const nonceRes = await fetch('/api/auth/nonce')
      const { nonce } = await nonceRes.json()

      // Sign the message
      const message = `human402:${nonce}`
      const signature = await signMessageAsync({ message })

      // Build SIWX header
      const payload = btoa(
        JSON.stringify({ nonce, signature, address })
      )

      const res = await fetch('/api/auth/link', {
        method: 'POST',
        headers: { Authorization: `SIWX ${payload}` },
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Failed to link accounts')
        return
      }

      setLinkedGithub(data.github)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to link accounts')
    } finally {
      setLoading(false)
    }
  }

  // Don't render anything if wallet is not connected
  if (!isConnected) return null

  // Already linked
  if (linkedGithub) {
    const shortAddress = address
      ? `${address.slice(0, 6)}...${address.slice(-4)}`
      : ''
    return (
      <span className="text-sm text-green-400">
        {'✓ github:'}
        {linkedGithub}
        {' linked to '}
        {shortAddress}
      </span>
    )
  }

  // GitHub not connected
  if (!githubLogin) {
    return (
      <button
        onClick={() => signIn('github')}
        className="text-sm px-3 py-1.5 rounded-md bg-gray-800 hover:bg-gray-700 text-gray-200 transition-colors"
      >
        Sign in with GitHub
      </button>
    )
  }

  // GitHub connected but not linked
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleLink}
        disabled={loading}
        className="text-sm px-3 py-1.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white transition-colors disabled:opacity-50"
      >
        {loading ? 'Linking...' : 'Link GitHub to Wallet'}
      </button>
      {error && <span className="text-sm text-red-400">{error}</span>}
    </div>
  )
}
