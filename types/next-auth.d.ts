// Type augmentation for next-auth to include GitHub login
import 'next-auth'
import 'next-auth/jwt'

declare module 'next-auth' {
  interface Session {
    user: {
      id?: string
      name?: string | null
      email?: string | null
      image?: string | null
      githubLogin?: string
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    githubLogin?: string
  }
}
