import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profile } from './types'

type Aal = { currentLevel: string | null; nextLevel: string | null }

type AuthCtx = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  aal: Aal
  hasVerifiedFactor: boolean
  mfaRequired: boolean
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [aal, setAal] = useState<Aal>({ currentLevel: null, nextLevel: null })
  const [hasVerifiedFactor, setHasVerifiedFactor] = useState(false)

  const loadEverything = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession()
    const s = sessionData.session ?? null
    setSession(s)

    if (!s) {
      setProfile(null)
      setAal({ currentLevel: null, nextLevel: null })
      setHasVerifiedFactor(false)
      setLoading(false)
      return
    }

    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    setAal({
      currentLevel: aalData?.currentLevel ?? null,
      nextLevel: aalData?.nextLevel ?? null,
    })

    const { data: factors } = await supabase.auth.mfa.listFactors()
    const verified = (factors?.totp ?? []).some((f) => f.status === 'verified')
    setHasVerifiedFactor(verified)

    const { data: p } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    setProfile((p as Profile) ?? null)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadEverything()
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      // Defer: calling auth methods directly inside this callback can deadlock supabase-js.
      setTimeout(() => { loadEverything() }, 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadEverything])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }, [])

  const value = useMemo<AuthCtx>(() => ({
    session,
    profile,
    loading,
    aal,
    hasVerifiedFactor,
    // No verified factor means the account has not finished mandatory 2FA, whatever the token says.
    mfaRequired: Boolean(session) && (!hasVerifiedFactor || (aal.currentLevel === 'aal1' && aal.nextLevel === 'aal2')),
    refresh: loadEverything,
    signOut,
  }), [session, profile, loading, aal, hasVerifiedFactor, loadEverything, signOut])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export async function signInWithPassword(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signInWithMagicLink(email: string) {
  return supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/my-gym/` },
  })
}

export async function signUpWithInvite(args: {
  email: string; password: string; fullName: string; inviteCode: string; language: string
}) {
  return supabase.auth.signUp({
    email: args.email,
    password: args.password,
    options: {
      emailRedirectTo: `${window.location.origin}/my-gym/`,
      data: { full_name: args.fullName, invite_code: args.inviteCode, language: args.language },
    },
  })
}

export async function sendReset(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/my-gym/#/reset-password`,
  })
}

export async function checkInvitation(code: string) {
  const { data, error } = await supabase.rpc('check_invitation', { p_code: code.trim().toUpperCase() })
  if (error) return { valid: false, reason: error.message }
  return data as { valid: boolean; reason?: string; expires_at?: string }
}
