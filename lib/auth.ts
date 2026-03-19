import type { NextAuthOptions } from 'next-auth'
import GitHubProvider from 'next-auth/providers/github'

export const authOptions: NextAuthOptions = {
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID ?? '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? '',
    }),
  ],
  callbacks: {
    async jwt({ token, profile }) {
      // Capture GitHub login from the profile on initial sign-in
      if (profile) {
        token.githubLogin = (profile as Record<string, unknown>).login as string
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        (session.user as Record<string, unknown>).id = token.sub
      }
      if (session.user && token.githubLogin) {
        (session.user as Record<string, unknown>).githubLogin = token.githubLogin
      }
      return session
    },
  },
}
