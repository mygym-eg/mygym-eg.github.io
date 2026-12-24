import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, createContext, useContext, useState, useCallback } from 'react'
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'

export function Button({ variant = 'primary', loading, children, className = '', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; loading?: boolean }) {
  const cls = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : 'btn-ghost'
  return (
    <button className={`${cls} ${className}`} disabled={rest.disabled || loading} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-[11px] text-chrome-faint">{hint}</p>}
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`} />
}

export function Card({ children, className = '', hover = false }: { children: ReactNode; className?: string; hover?: boolean }) {
  return <div className={`glass ${hover ? 'glass-hover' : ''} ${className}`}>{children}</div>
}

export function Stat({ label, value, sub, icon, tone = 'emerald' }: { label: string; value: ReactNode; sub?: string; icon?: ReactNode; tone?: 'emerald' | 'gold' }) {
  const gold = tone === 'gold'
  return (
    <Card className={`card-pad ${gold ? 'glass-gold' : ''}`} hover>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{label}</div>
          <div className={`mt-2 font-display text-2xl font-600 ${gold ? 'gold-text' : 'text-chrome'}`}>{value}</div>
          {sub && <div className="mt-1 text-xs text-chrome-muted">{sub}</div>}
        </div>
        {icon && (
          <div className={`rounded-xl border p-2 ${gold ? 'border-gold/30 bg-gold/10 text-gold' : 'border-neon/20 bg-neon/10 text-neon'}`}>{icon}</div>
        )}
      </div>
    </Card>
  )
}

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
      {icon && <div className="text-chrome-faint">{icon}</div>}
      <p className="text-sm font-medium text-chrome">{title}</p>
      {body && <p className="max-w-sm text-xs text-chrome-faint">{body}</p>}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-chrome-muted">
      <Loader2 className="h-5 w-5 animate-spin text-neon" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  )
}

export function Badge({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'good' | 'warn' | 'bad' | 'gold' }) {
  const tones = {
    default: 'border-white/[0.12] text-chrome-muted',
    good: 'border-neon/30 text-neon bg-neon/10',
    warn: 'border-amber-400/30 text-amber-300 bg-amber-400/10',
    bad: 'border-red-400/30 text-red-300 bg-red-400/10',
    gold: 'border-gold/30 text-gold bg-gold/10',
  }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] ${tones[tone]}`}>{children}</span>
}

type Toast = { id: number; kind: 'ok' | 'err'; text: string }
const ToastCtx = createContext<{ push: (kind: 'ok' | 'err', text: string) => void } | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((kind: 'ok' | 'err', text: string) => {
    const id = Date.now() + Math.random()
    setItems((prev) => [...prev, { id, kind, text }])
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 4200)
  }, [])
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-24 end-4 z-[80] flex w-[min(92vw,360px)] flex-col gap-2 sm:bottom-6">
        {items.map((i) => (
          <div key={i.id} className="glass flex items-start gap-2 px-4 py-3 text-sm text-chrome anim-up">
            {i.kind === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neon" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />}
            <span>{i.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx.push
}

export function SectionTitle({ kicker, title, action }: { kicker?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {kicker && <div className="kicker mb-1">{kicker}</div>}
        <h2 className="font-display text-lg font-600 text-chrome">{title}</h2>
      </div>
      {action}
    </div>
  )
}
