import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import Providers from '@/components/Providers'
import WalletButton from '@/components/WalletButton'
import GitHubLink from '@/components/GitHubLink'
import Link from 'next/link'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'human402',
  description: 'MPP-native human task marketplace',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-gray-950 text-gray-100">
        <Providers>
          <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-50">
            <div className="max-w-4xl mx-auto flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-6">
                <Link
                  href="/"
                  className="text-lg font-bold tracking-tight text-gray-100"
                >
                  human402
                </Link>
                <Link
                  href="/"
                  className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
                >
                  Tasks
                </Link>
              </div>
              <div className="flex items-center gap-3">
                <GitHubLink />
                <WalletButton />
              </div>
            </div>
          </header>
          <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-6">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  )
}
