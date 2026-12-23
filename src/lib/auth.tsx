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
  mfaMethod: 'totp' | 'email'
  emailVerified: boolean
  markEmailVerified: () => void
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

function readAmr(token: string | undefined): string | null {
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload?.amr?.[0]?.method ?? null
  } catch { return null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [aal, setAal] = useState<Aal>({ currentLevel: null, nextLevel: null })
  const [hasVerifiedFactor, setHasVerifiedFactor] = useState(false)
  const [mfaMethod, setMfaMethod] = useState<'totp' | 'email'>('totp')
  const [emailVerified, setEmailVerified] = useState<boolean>(() => sessionStorage.getItem('mygym.email2fa') === '1')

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

    // A session authenticated by an emailed link/code (amr method "otp") that arrives
    // while this tab waits for the email second step completes that step.
    try {
      const pending = sessionStorage.getItem('mygym.pending_email2fa')
      const amr = readAmr(s.access_token)
      const viaLink = amr === 'otp'
      if (pending && pending === s.user.id && viaLink) {
        sessionStorage.setItem('mygym.email2fa', '1')
        setEmailVerified(true)
        sessionStorage.removeItem('mygym.pending_email2fa')
        sessionStorage.removeItem('mygym.magiclink')
      }
    } catch { /* storage unavailable */ }

    // Read the chosen method, retrying once: a transient read failure must not silently
    // flip the account back to authenticator-only routing.
    let method: 'totp' | 'email' | null = null
    for (let attempt = 0; attempt < 2 && !method; attempt++) {
      const { data: sec, error } = await supabase.from('user_security').select('mfa_method').eq('user_id', s.user.id).maybeSingle()
      if (sec?.mfa_method) method = sec.mfa_method as 'totp' | 'email'
      else if (error) await new Promise((r) => setTimeout(r, 400))
      else break
    }
    if (!method) method = (localStorage.getItem('mygym.mfa_method') as 'totp' | 'email' | null)
    if (method) {
      setMfaMethod(method)
      localStorage.setItem('mygym.mfa_method', method)
    }
    // Email method: an emailed link only completes the second step when this tab already
    // passed the password step. A link on its own is a single step, so it is refused here
    // rather than granted access.
    if (method === 'email' && readAmr(s.access_token) === 'otp') {
      const pending = sessionStorage.getItem('mygym.pending_email2fa')
      const arrivedByLink = sessionStorage.getItem('mygym.magiclink') === '1'
      if (arrivedByLink && pending !== s.user.id) {
        // A link on its own is a single step: refuse it rather than grant access.
        sessionStorage.removeItem('mygym.magiclink')
        await supabase.auth.signOut()
        setLoading(false)
        window.location.hash = '#/login?single=1'
        return
      }
      sessionStorage.setItem('mygym.email2fa', '1')
      setEmailVerified(true)
      sessionStorage.removeItem('mygym.pending_email2fa')
      sessionStorage.removeItem('mygym.magiclink')
    }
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

  const markEmailVerified = useCallback(() => {
    sessionStorage.setItem('mygym.email2fa', '1')
    setEmailVerified(true)
  }, [])

  const signOut = useCallback(async () => {
    sessionStorage.removeItem('mygym.email2fa')
    setEmailVerified(false)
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
    // Mandatory second step: a verified authenticator, or an email code confirmed in this tab.
    mfaRequired: Boolean(session) && (mfaMethod === 'email'
      ? !emailVerified
      : (!hasVerifiedFactor || (aal.currentLevel === 'aal1' && aal.nextLevel === 'aal2'))),
    mfaMethod,
    emailVerified,
    markEmailVerified,
    refresh: loadEverything,
    signOut,
  }), [session, profile, loading, aal, hasVerifiedFactor, mfaMethod, emailVerified, markEmailVerified, loadEverything, signOut])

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
