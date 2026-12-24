import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Play, Copy, Trash2, Dumbbell, ChevronDown, X } from 'lucide-react'
import { Card, Button, Input, Field, Spinner, EmptyState, Badge, useToast, SectionTitle } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import {
  listPlans, createPlan, deletePlan, startSession, listHistory, listExercises,
  SPLIT_TEMPLATES, type Plan, type PlanItem, type Exercise, type Session,
} from '../lib/workouts'

const SPLITS = ['push_pull_legs', 'upper_lower', 'bro_split', 'full_body', 'custom']

export default function Workouts() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [plans, setPlans] = useState<Plan[]>([])
  const [history, setHistory] = useState<Session[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)
  const [builder, setBuilder] = useState<{ name: string; split: string; items: PlanItem[]; forked_from: string | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState(false)
  const [starting, setStarting] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    const [p, h, ex] = await Promise.all([listPlans(), listHistory(profile.id, 10), listExercises()])
    if (p.error) toast('err', p.error.message)
    setPlans(p.data); setHistory(h.data); setExercises(ex.data)
    setLoading(false)
  }, [profile, toast])

  useEffect(() => { load() }, [load])

  const planName = (p: Plan) => p.name
  const exName = (e?: Exercise) => (!e ? '' : lang === 'ar' ? e.name_ar : e.name_en)

  const newPlan = () => setBuilder({ name: '', split: 'push_pull_legs', items: [], forked_from: null })

  const fromTemplate = (split: string) => {
    const slugs = SPLIT_TEMPLATES[split] ?? []
    const items: PlanItem[] = slugs
      .map((slug) => exercises.find((e) => e.slug === slug))
      .filter((e): e is Exercise => Boolean(e))
      .map((e, i) => ({ exercise_id: e.id, position: i, sets: 3, reps: '8-12', target_weight_kg: null, rest_seconds: 90, notes: null, exercises: e }))
    setBuilder({ name: t(`wk.template.${split === 'push_pull_legs' ? 'ppl' : split === 'upper_lower' ? 'ul' : split === 'bro_split' ? 'bro' : 'full'}`), split, items, forked_from: null })
  }

  const editCopy = (p: Plan) => setBuilder({
    name: `${planName(p)} (copy)`, split: p.split_type ?? 'custom', forked_from: p.id,
    items: (p.workout_plan_exercises ?? []).sort((a, b) => a.position - b.position)
      .map((it, i) => ({ ...it, position: i })),
  })

  const addExercise = (e: Exercise) => {
    if (!builder) return
    setBuilder({
      ...builder,
      items: [...builder.items, { exercise_id: e.id, position: builder.items.length, sets: 3, reps: '8-12', target_weight_kg: null, rest_seconds: 90, notes: null, exercises: e }],
    })
    setPicker(false)
  }

  const save = async () => {
    if (!builder || !profile) return
    if (!builder.name.trim()) { toast('err', t('wk.plan.name')); return }
    if (builder.items.length === 0) { toast('err', t('wk.add.exercise')); return }
    setSaving(true)
    const { error, planId } = await createPlan({
      name: builder.name.trim(), split_type: builder.split, owner_id: profile.id,
      items: builder.items, forked_from: builder.forked_from,
    })
    setSaving(false)
    if (error) { toast('err', String((error as any).message ?? error)); return }
    toast('ok', t('common.saved'))
    setBuilder(null)
    await load()
    if (planId) setPlans((prev) => prev)
  }

  const begin = async (p: Plan) => {
    if (!profile) return
    setStarting(p.id)
    const { session, error } = await startSession(p, profile.id)
    setStarting(null)
    if (error || !session) { toast('err', String((error as any)?.message ?? 'error')); return }
    navigate(`/app/log/${session.id}`)
  }

  const remove = async (id: string) => {
    if (!window.confirm(t('ex.delete.confirm'))) return
    const { error } = await deletePlan(id)
    if (error) { toast('err', error.message); return }
    load()
  }

  if (loading) return <Spinner label={t('common.loading')} />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('wk.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('wk.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('wk.subtitle')}</p>
        </div>
        <Button onClick={newPlan}><Plus className="h-4 w-4" /> {t('wk.newplan')}</Button>
      </div>

      <Card className="card-pad">
        <SectionTitle title={t('wk.newplan')} />
        <div className="grid gap-2 sm:grid-cols-4">
          {(['push_pull_legs', 'upper_lower', 'bro_split', 'full_body'] as const).map((s) => (
            <button key={s} onClick={() => fromTemplate(s)}
              className="rounded-xl border border-white/10 px-3 py-3 text-start text-xs text-chrome-muted transition-colors hover:border-neon/40 hover:text-neon">
              {t(`wk.template.${s === 'push_pull_legs' ? 'ppl' : s === 'upper_lower' ? 'ul' : s === 'bro_split' ? 'bro' : 'full'}`)}
            </button>
          ))}
        </div>
      </Card>

      <div>
        <SectionTitle title={t('wk.plans')} />
        {plans.length === 0 ? (
          <EmptyState title={t('wk.empty.plans')} body={t('wk.empty.plans.body')} icon={<Dumbbell className="h-5 w-5" />} />
        ) : (
          <div className="grid gap-3 stagger sm:grid-cols-2">
            {plans.map((p) => (
              <Card key={p.id} className="card-pad" hover>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-600 text-chrome">{planName(p)}</h3>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge>{p.split_type ?? 'custom'}</Badge>
                      <Badge tone="good">{(p.workout_plan_exercises ?? []).length} {t('wk.exercises')}</Badge>
                      {p.forked_from && <Badge tone="warn">copy</Badge>}
                    </div>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-[13px] text-chrome-muted">
                  {(p.workout_plan_exercises ?? []).sort((a, b) => a.position - b.position).slice(0, 4).map((it) => (
                    <li key={it.id ?? it.exercise_id} className="flex justify-between gap-2">
                      <span className="truncate">{exName(it.exercises)}</span>
                      <span className="shrink-0 text-chrome-faint">{it.sets}×{it.reps}</span>
                    </li>
                  ))}
                  {(p.workout_plan_exercises ?? []).length > 4 && <li className="text-chrome-faint">+{(p.workout_plan_exercises ?? []).length - 4}</li>}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button className="btn-sm" loading={starting === p.id} onClick={() => begin(p)}><Play className="h-3.5 w-3.5" /> {t('wk.start')}</Button>
                  <Button variant="ghost" className="btn-sm" onClick={() => editCopy(p)}><Copy className="h-3.5 w-3.5" /> {t('wk.plan.duplicate')}</Button>
                  <Button variant="ghost" className="btn-sm" onClick={() => remove(p.id)} aria-label={`${t('wk.plan.delete')}: ${p.name}`} title={`${t('wk.plan.delete')}: ${p.name}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div>
        <SectionTitle title={t('dash.recent')} />
        {history.length === 0 ? <EmptyState title={t('dash.recent.empty')} body={t('wk.subtitle')} /> : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-white/5">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="truncate text-chrome">{h.name || 'Workout'}</span>
                  <span className="shrink-0 text-xs text-chrome-faint">
                    {new Date(h.started_at).toLocaleDateString()} · {Number(h.total_volume_kg).toLocaleString()} kg · {Math.round((h.duration_seconds ?? 0) / 60)} min
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {builder && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6">
          <div className="glass max-h-[92vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <h2 className="font-display text-lg font-700 text-chrome">{builder.forked_from ? t('wk.plan.duplicate') : t('wk.newplan')}</h2>
              <button onClick={() => setBuilder(null)} className="text-chrome-faint hover:text-chrome"><X className="h-5 w-5" /></button>
            </div>
            {builder.forked_from && <p className="mt-1 text-[11px] text-chrome-faint">{t('wk.plan.copy.note')}</p>}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={t('wk.plan.name')}><Input value={builder.name} onChange={(e) => setBuilder({ ...builder, name: e.target.value })} /></Field>
              <Field label={t('wk.plan.split')}>
                <select className="input" value={builder.split} onChange={(e) => setBuilder({ ...builder, split: e.target.value })}>
                  {SPLITS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
            </div>

            <div className="mt-4 space-y-2">
              {builder.items.map((it, idx) => (
                <div key={`${it.exercise_id}-${idx}`} className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-chrome">{exName(it.exercises)}</span>
                    <button onClick={() => setBuilder({ ...builder, items: builder.items.filter((_, i) => i !== idx) })} aria-label={t('wk.plan.remove.exercise')} title={t('wk.plan.remove.exercise')} className="text-chrome-faint hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Field label={t('wk.sets')}><Input type="number" min={1} max={20} value={it.sets} onChange={(e) => { const items = [...builder.items]; items[idx] = { ...it, sets: Number(e.target.value) }; setBuilder({ ...builder, items }) }} /></Field>
                    <Field label={t('wk.reps')}><Input value={it.reps} onChange={(e) => { const items = [...builder.items]; items[idx] = { ...it, reps: e.target.value }; setBuilder({ ...builder, items }) }} /></Field>
                    <Field label={`${t('wk.weight')} (kg)`}><Input type="number" step="0.5" value={it.target_weight_kg ?? ''} onChange={(e) => { const items = [...builder.items]; items[idx] = { ...it, target_weight_kg: e.target.value ? Number(e.target.value) : null }; setBuilder({ ...builder, items }) }} /></Field>
                    <Field label={`${t('wk.rest')} (s)`}><Input type="number" min={0} max={600} value={it.rest_seconds} onChange={(e) => { const items = [...builder.items]; items[idx] = { ...it, rest_seconds: Number(e.target.value) }; setBuilder({ ...builder, items }) }} /></Field>
                  </div>
                  <div className="mt-2"><Input placeholder={t('wk.notes')} value={it.notes ?? ''} onChange={(e) => { const items = [...builder.items]; items[idx] = { ...it, notes: e.target.value }; setBuilder({ ...builder, items }) }} /></div>
                </div>
              ))}
              <Button variant="ghost" className="w-full" onClick={() => setPicker(true)}><Plus className="h-4 w-4" /> {t('wk.add.exercise')}</Button>
            </div>

            <div className="mt-5 flex gap-2">
              <Button onClick={save} loading={saving} className="flex-1">{t('wk.plan.save')}</Button>
              <Button variant="ghost" onClick={() => setBuilder(null)}>{t('common.cancel')}</Button>
            </div>
          </div>
        </div>
      )}

      {picker && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setPicker(false)}>
          <div className="glass max-h-[80vh] w-full max-w-md overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-medium text-chrome">{t('wk.add.exercise')}</h3>
              <button onClick={() => setPicker(false)}><X className="h-4 w-4 text-chrome-faint" /></button>
            </div>
            <div className="space-y-1">
              {exercises.map((e) => (
                <button key={e.id} onClick={() => addExercise(e)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm text-chrome-muted hover:bg-white/[0.04] hover:text-chrome">
                  <span>{exName(e)}</span>
                  <span className="text-[10px] text-chrome-faint">{t(`muscle.${e.muscle_group}`)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
