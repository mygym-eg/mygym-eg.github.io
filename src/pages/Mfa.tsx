import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Copy, KeyRound } from 'lucide-react'
import { AuthShell, ErrorNote } from './AuthPages'
import { Button, Field, Input } from '../components/ui'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes).map((b) => alphabet[b % alphabet.length]).join('')
}

export function MfaSetupPage() {
  const { t } = useI18n()
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [factorId, setFactorId] = useState('')
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: factors } = await supabase.auth.mfa.listFactors()
      const verified = (factors?.totp ?? []).find((f) => f.status === 'verified')
      if (verified) { navigate('/app', { replace: true }); return }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'MY GYM' })
      if (cancelled) return
      if (error) { setErr(error.message); return }
      setFactorId(data.id)
      setQr(data.totp.qr_code)
      setSecret(data.totp.secret)
    })()
    return () => { cancelled = true }
  }, [navigate])

  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId })
    if (chErr) { setErr(chErr.message); setBusy(false); return }
    const { error } = await supabase.auth.mfa.verify({ factorId, challengeId: ch.id, code: code.trim() })
    if (error) { setErr(t('auth.mfa.error')); setBusy(false); return }

    const plain = Array.from({ length: 8 }, randomCode)
    const hashes = await Promise.all(plain.map(sha256))
    const { error: rcErr } = await supabase.rpc('set_recovery_codes', { p_hashes: hashes })
    if (rcErr) console.error(rcErr)
    setCodes(plain)
    setBusy(false)
    await refresh()
  }

  const finish = async () => { await refresh(); navigate('/app', { replace: true }) }

  if (codes) {
    return (
      <AuthShell title={t('auth.mfa.recovery.title')} subtitle={t('auth.mfa.recovery.body')}>
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-4 font-mono text-sm text-chrome">
          {codes.map((c) => <div key={c}>{c.slice(0, 5)}-{c.slice(5)}</div>)}
        </div>
        <div className="mt-3 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={async () => {
            await navigator.clipboard.writeText(codes.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 1800)
          }}>
            <Copy className="h-4 w-4" /> {copied ? t('common.copied') : t('common.copy')}
          </Button>
          <Button className="flex-1" onClick={finish}>{t('common.save')}</Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.mfa.title')} subtitle={t('auth.mfa.setup.subtitle')}>
      <div className="flex flex-col items-center gap-3">
        {qr ? <img src={qr} alt="TOTP QR" className="h-44 w-44 rounded-xl bg-white p-2" /> : <div className="h-44 w-44 animate-pulse rounded-xl bg-white/5" />}
        {secret && (
          <div className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center">
            <div className="text-[10px] uppercase tracking-[0.2em] text-chrome-faint">{t('auth.mfa.manual')}</div>
            <div className="mt-1 break-all font-mono text-[11px] text-chrome">{secret}</div>
          </div>
        )}
      </div>
      <form onSubmit={verify} className="mt-5 space-y-4">
        <Field label={t('auth.mfa.code')} htmlFor="code">
          <Input id="code" inputMode="numeric" pattern="[0-9]*" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className="text-center tracking-[0.5em]" />
        </Field>
        {err && <ErrorNote text={err} />}
        <Button type="submit" loading={busy} className="w-full"><ShieldCheck className="h-4 w-4" /> {t('auth.mfa.verify')}</Button>
      </form>
    </AuthShell>
  )
}

export function MfaChallengePage() {
  const { t } = useI18n()
  const { refresh, signOut } = useAuth()
  const navigate = useNavigate()
  const [factorId, setFactorId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [mode, setMode] = useState<'code' | 'recovery'>('code')
  const [recovery, setRecovery] = useState('')
  const [recoveryMsg, setRecoveryMsg] = useState('')

  useEffect(() => {
    ;(async () => {
      const { data } = await supabase.auth.mfa.listFactors()
      const verified = (data?.totp ?? []).find((f) => f.status === 'verified')
      if (!verified) { navigate('/mfa/setup', { replace: true }); return }
      setFactorId(verified.id)
    })()
  }, [navigate])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId })
    if (chErr) { setErr(chErr.message); setBusy(false); return }
    const { error } = await supabase.auth.mfa.verify({ factorId, challengeId: ch.id, code: code.trim() })
    setBusy(false)
    if (error) { setErr(t('auth.mfa.error')); return }
    await refresh()
    navigate('/app', { replace: true })
  }

  const useRecovery = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const hash = await sha256(recovery.trim().toUpperCase())
    const { data, error } = await supabase.rpc('verify_recovery_code', { p_hash: hash })
    setBusy(false)
    if (error) { setErr(error.message); return }
    if (!data) { setErr(t('auth.mfa.error')); return }
    setRecoveryMsg(t('auth.mfa.recovery.used'))
  }

  return (
    <AuthShell title={t('auth.mfa.title')} subtitle={t('auth.mfa.challenge.subtitle')}>
      {mode === 'code' ? (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('auth.mfa.code')} htmlFor="ccode">
            <Input id="ccode" inputMode="numeric" pattern="[0-9]*" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className="text-center tracking-[0.5em]" />
          </Field>
          {err && <ErrorNote text={err} />}
          <Button type="submit" loading={busy} className="w-full"><ShieldCheck className="h-4 w-4" /> {t('auth.mfa.verify')}</Button>
          <button type="button" onClick={() => setMode('recovery')} className="flex w-full items-center justify-center gap-1.5 text-xs text-chrome-muted hover:text-neon">
            <KeyRound className="h-3.5 w-3.5" /> {t('auth.mfa.recovery')}
          </button>
        </form>
      ) : (
        <form onSubmit={useRecovery} className="space-y-4">
          <Field label={t('auth.mfa.recovery')} htmlFor="rcode">
            <Input id="rcode" required value={recovery} onChange={(e) => setRecovery(e.target.value)} className="font-mono text-center" />
          </Field>
          {err && <ErrorNote text={err} />}
          {recoveryMsg && <div className="rounded-xl border border-neon/25 bg-neon/10 px-3.5 py-2.5 text-xs text-neon">{recoveryMsg}</div>}
          <Button type="submit" loading={busy} className="w-full">{t('auth.mfa.verify')}</Button>
          <button type="button" onClick={() => setMode('code')} className="w-full text-xs text-chrome-muted hover:text-neon">{t('common.back')}</button>
        </form>
      )}
      <button onClick={async () => { await signOut(); navigate('/login') }} className="mt-5 w-full text-center text-[11px] text-chrome-faint hover:text-chrome">
        {t('nav.signout')}
      </button>
    </AuthShell>
  )
}
