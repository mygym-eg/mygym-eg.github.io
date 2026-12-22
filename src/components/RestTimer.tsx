import { useEffect, useRef, useState } from 'react'
import { Play, Pause, RotateCcw, Timer } from 'lucide-react'
import { useI18n } from '../lib/i18n'

const PRESETS = [30, 60, 90, 120]

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
    osc.connect(gain); gain.connect(ctx.destination)
    osc.start(); osc.stop(ctx.currentTime + 0.55)
  } catch { /* audio unavailable */ }
}

export function RestTimer() {
  const { t } = useI18n()
  const [total, setTotal] = useState(90)
  const [left, setLeft] = useState(90)
  const [running, setRunning] = useState(false)
  const [custom, setCustom] = useState('')
  const doneRef = useRef(false)

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          clearInterval(id)
          setRunning(false)
          if (!doneRef.current) { doneRef.current = true; beep(); if (navigator.vibrate) navigator.vibrate([120, 80, 120]) }
          return 0
        }
        return v - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [running])

  const pick = (s: number) => { setTotal(s); setLeft(s); setRunning(false); doneRef.current = false }
  const pct = total > 0 ? left / total : 0
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="glass card-pad">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-chrome"><Timer className="h-4 w-4 text-neon" /> {t('timer.title')}</div>
        {left === 0 && <span className="text-[11px] text-neon">{t('timer.done')}</span>}
      </div>

      <div className="relative mx-auto mt-4 grid h-36 w-36 place-items-center">
        <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
          <circle cx="60" cy="60" r="52" fill="none" stroke="#3DFF9E" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 52} strokeDashoffset={2 * Math.PI * 52 * (1 - pct)}
            style={{ transition: 'stroke-dashoffset .4s linear' }} />
        </svg>
        <div className="font-display text-3xl font-700 tabular-nums text-chrome">{mm}:{ss}</div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {PRESETS.map((p) => (
          <button key={p} onClick={() => pick(p)}
            className={`rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${total === p ? 'border-neon/40 bg-neon/10 text-neon' : 'border-white/10 text-chrome-muted hover:text-chrome'}`}>
            {p}s
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <button onClick={() => { if (left === 0) { setLeft(total); } doneRef.current = false; setRunning((v) => !v) }}
          className="btn-primary flex-1 !py-2.5 text-xs">
          {running ? <><Pause className="h-3.5 w-3.5" /> {t('timer.pause')}</> : <><Play className="h-3.5 w-3.5" /> {t('timer.start')}</>}
        </button>
        <button onClick={() => pick(total)} className="btn-ghost !py-2.5 text-xs"><RotateCcw className="h-3.5 w-3.5" /></button>
      </div>

      <form className="mt-3 flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        const n = parseInt(custom, 10)
        if (!Number.isFinite(n) || n < 5 || n > 1800) return
        pick(n); setCustom('')
      }}>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} inputMode="numeric" placeholder={t('timer.custom')}
          className="input !py-2 text-xs" />
        <button className="btn-ghost !py-2 text-xs px-3">{t('common.save')}</button>
      </form>
    </div>
  )
}
