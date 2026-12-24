import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, Plus, Timer, X, Trophy, ArrowLeft } from 'lucide-react'
import { Card, Button, Input, Spinner, Badge, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { saveSet, finishSession, type Session, type WorkoutSet, type FinishSummary } from '../lib/workouts'

type Row = {
  key: string; exerciseId: string; exerciseName: string; setNumber: number
  reps: string; weight: string; restSeconds: number; completed: boolean; dbId?: string
}

export default function LogSession() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [session, setSession] = useState<Session | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [summary, setSummary] = useState<FinishSummary | null>(null)
  const [rest, setRest] = useState<number | null>(null)
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const load = useCallback(async () => {
    if (!sessionId) return
    setLoading(true)
    const { data: s } = await supabase.from('workout_sessions').select('*').eq('id', sessionId).maybeSingle()
    if (!s) { setLoading(false); return }
    setSession(s as Session)

    const { data: existing } = await supabase.from('workout_sets').select('*').eq('session_id', sessionId).order('set_number')
    const { data: names } = await supabase.from('exercises').select('id,name_en,name_ar')

    const nameOf = (id: string) => {
      const e = (names ?? []).find((n: any) => n.id === id)
      return e ? (lang === 'ar' ? e.name_ar : e.name_en) : 'Exercise'
    }

    if (existing && existing.length > 0) {
      setRows((existing as WorkoutSet[]).map((x) => ({
        key: x.id, exerciseId: x.exercise_id, exerciseName: nameOf(x.exercise_id), setNumber: x.set_number,
        reps: x.reps?.toString() ?? '', weight: x.weight_kg?.toString() ?? '',
        restSeconds: x.rest_seconds ?? 90, completed: x.completed, dbId: x.id,
      })))
      setLoading(false)
      return
    }

    if (s.plan_id) {
      const { data: items } = await supabase.from('workout_plan_exercises')
        .select('*, exercises(*)').eq('plan_id', s.plan_id).order('position')
      const planned: Row[] = []
      for (const it of items ?? []) {
        for (let n = 1; n <= (it.sets ?? 3); n++) {
          planned.push({
            key: `${it.exercise_id}-${n}`, exerciseId: it.exercise_id,
            exerciseName: lang === 'ar' ? it.exercises?.name_ar : it.exercises?.name_en,
            setNumber: n, reps: '', weight: it.target_weight_kg?.toString() ?? '',
            restSeconds: it.rest_seconds ?? 90, completed: false,
          })
        }
      }
      setRows(planned)
    }
    setLoading(false)
  }, [sessionId, lang])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (rest === null) return
    if (rest <= 0) { setRest(null); return }
    const id = setTimeout(() => setRest((r) => (r === null ? null : r - 1)), 1000)
    return () => clearTimeout(id)
  }, [rest])

  const persist = useCallback(async (row: Row) => {
    if (!sessionId) return
    const { error, id } = await saveSet({
      id: row.dbId, session_id: sessionId, exercise_id: row.exerciseId, set_number: row.setNumber,
      reps: row.reps ? Number(row.reps) : null, weight_kg: row.weight ? Number(row.weight) : null,
      rest_seconds: row.restSeconds, completed: row.completed,
    })
    if (error) { toast('err', String((error as any).message ?? error)); return }
    if (id) setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, dbId: id } : r)))
    setSavedAt(new Date())
  }, [sessionId, toast])

  const update = (key: string, patch: Partial<Row>) => {
    setRows((prev) => {
      const next = prev.map((r) => (r.key === key ? { ...r, ...patch } : r))
      const target = next.find((r) => r.key === key)
      if (target) {
        clearTimeout(timers.current[key])
        timers.current[key] = setTimeout(() => { persist(target) }, 500)
      }
      return next
    })
  }

  const toggleDone = (row: Row) => {
    update(row.key, { completed: !row.completed })
    if (!row.completed) setRest(row.restSeconds)
  }

  const addSet = (exerciseId: string, exerciseName: string, restSeconds: number) => {
    const count = rows.filter((r) => r.exerciseId === exerciseId).length
    setRows((prev) => [...prev, {
      key: `${exerciseId}-extra-${Date.now()}`, exerciseId, exerciseName, setNumber: count + 1,
      reps: '', weight: '', restSeconds, completed: false,
    }])
  }

  const finish = async () => {
    if (!session || !profile) return
    setSaving(true)
    const { summary: sum, error } = await finishSession(session, profile.id)
    setSaving(false)
    if (error || !sum) { toast('err', String((error as any)?.message ?? 'error')); return }
    setSummary(sum)
  }

  const byExercise = useMemo(() => {
    const map = new Map<string, { name: string; rows: Row[]; rest: number }>()
    for (const r of rows) {
      const cur = map.get(r.exerciseId) ?? { name: r.exerciseName, rows: [], rest: r.restSeconds }
      cur.rows.push(r)
      map.set(r.exerciseId, cur)
    }
    return [...map.entries()]
  }, [rows])

  const doneCount = rows.filter((r) => r.completed).length

  if (loading) return <Spinner label={t('common.loading')} />
  if (!session) return <div className="p-6 text-sm text-chrome-muted">{t('common.error')}</div>

  if (summary) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Card className="card-pad">
          <div className="kicker mb-1">{t('wk.summary')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{session.name || 'Workout'}</h1>
          <p className="mt-1 text-xs text-neon">{t('wk.summary.saved')}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
              <div className="text-[10px] uppercase tracking-[0.16em] text-chrome-faint">{t('wk.summary.volume')}</div>
              <div className="mt-1 font-display text-lg text-chrome">{Math.round(summary.volume).toLocaleString()} kg</div>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
              <div className="text-[10px] uppercase tracking-[0.16em] text-chrome-faint">{t('wk.summary.sets')}</div>
              <div className="mt-1 font-display text-lg text-chrome">{summary.sets}</div>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
              <div className="text-[10px] uppercase tracking-[0.16em] text-chrome-faint">min</div>
              <div className="mt-1 font-display text-lg text-chrome">{Math.round(summary.durationSeconds / 60)}</div>
            </div>
          </div>

          {summary.prs.length > 0 && (
            <div className="mt-4 rounded-xl border border-neon/25 bg-neon/10 p-3">
              <div className="flex items-center gap-2 text-xs text-neon"><Trophy className="h-4 w-4" /> {t('wk.summary.prs')}</div>
              <ul className="mt-1.5 space-y-1 text-[13px] text-chrome">
                {summary.prs.map((p) => <li key={p.exercise}>{p.exercise} — {p.weight} kg</li>)}
              </ul>
            </div>
          )}

          <div className="mt-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('wk.summary.vs')}</div>
            {!summary.previousFound ? <p className="mt-1 text-xs text-chrome-faint">{t('wk.summary.none')}</p> : (
              <ul className="mt-2 space-y-1 text-[13px] text-chrome-muted">
                {summary.comparison.map((c) => (
                  <li key={c.exercise} className="flex justify-between gap-2">
                    <span className="truncate">{c.exercise}</span>
                    <span className="shrink-0">
                      {c.best} kg {c.previous !== null && (
                        <span className={c.best > c.previous ? 'text-neon' : c.best < c.previous ? 'text-amber-300' : 'text-chrome-faint'}>
                          ({c.best - c.previous > 0 ? '+' : ''}{(c.best - c.previous).toFixed(1)})
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button className="mt-5 w-full" onClick={() => navigate('/app/workouts')}>{t('wk.summary.close')}</Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => navigate('/app/workouts')} className="flex items-center gap-1.5 text-xs text-chrome-muted hover:text-chrome">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t('wk.title')}
        </button>
        <div className="flex items-center gap-2 text-[11px] text-chrome-faint">
          {savedAt ? <><Check className="h-3.5 w-3.5 text-neon" /> {t('wk.saved')}</> : <>{t('wk.autosave')}</>}
        </div>
      </div>

      <div>
        <div className="kicker mb-1">{t('wk.inprogress')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{session.name || 'Workout'}</h1>
        <p className="mt-1 text-xs text-chrome-muted">{doneCount} / {rows.length} {t('wk.sets')}</p>
      </div>

      {rest !== null && (
        <div className="sticky top-16 z-20 flex items-center justify-between rounded-xl border border-neon/30 bg-neon/10 px-4 py-2.5 text-sm text-neon">
          <span className="flex items-center gap-2"><Timer className="h-4 w-4" /> {t('wk.rest')} {rest}s</span>
          <button onClick={() => setRest(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {byExercise.length === 0 && (
        <Card className="card-pad text-center text-sm text-chrome-muted">{t('wk.empty.plans.body')}</Card>
      )}

      {byExercise.map(([exerciseId, group]) => (
        <Card key={exerciseId} className="card-pad">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-600 text-chrome">{group.name}</h2>
            <Badge>{group.rows.length} {t('wk.sets')}</Badge>
          </div>
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-chrome-faint">
              <span>{t('wk.set')}</span><span>{t('wk.reps')}</span><span>{t('wk.weight')}</span><span />
            </div>
            {group.rows.map((r) => (
              <div key={r.key} className="grid grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2">
                <span className="text-xs text-chrome-faint">{r.setNumber}</span>
                <Input inputMode="numeric" value={r.reps} onChange={(e) => update(r.key, { reps: e.target.value })} className={r.completed ? 'border-neon/30' : ''} />
                <Input inputMode="decimal" value={r.weight} onChange={(e) => update(r.key, { weight: e.target.value })} className={r.completed ? 'border-neon/30' : ''} />
                <button onClick={() => toggleDone(r)}
                  className={`grid h-9 w-9 place-items-center rounded-lg border ${r.completed ? 'border-neon/50 bg-neon/20 text-neon' : 'border-white/10 text-chrome-faint'}`}>
                  <Check className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button onClick={() => addSet(exerciseId, group.name, group.rest)} className="flex items-center gap-1.5 text-[11px] text-chrome-faint hover:text-neon">
              <Plus className="h-3 w-3" /> {t('wk.set')}
            </button>
          </div>
        </Card>
      ))}

      <div className="fixed inset-x-0 bottom-16 z-30 px-4 lg:bottom-0 lg:px-0">
        <div className="mx-auto max-w-[1180px]">
          <Button className="w-full" onClick={finish} loading={saving}>{saving ? t('wk.finishing') : t('wk.finish')}</Button>
        </div>
      </div>
    </div>
  )
}
