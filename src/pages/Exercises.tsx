import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, Plus, X, Youtube, Trash2, Pencil, Lock } from 'lucide-react'
import { Card, Button, Input, Field, Spinner, EmptyState, Badge, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { listExercises, saveExercise, deleteExercise, type Exercise } from '../lib/workouts'

const MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'abs', 'cardio']
const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']

export default function Exercises() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState('all')
  const [equipment, setEquipment] = useState('all')
  const [open, setOpen] = useState<Exercise | null>(null)
  const [editing, setEditing] = useState<Partial<Exercise> | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await listExercises({ search, muscle, equipment })
    if (error) toast('err', error.message)
    setRows(data)
    setLoading(false)
  }, [search, muscle, equipment, toast])

  useEffect(() => {
    const id = setTimeout(load, 250)
    return () => clearTimeout(id)
  }, [load])

  const name = (e: Exercise) => (lang === 'ar' ? e.name_ar : e.name_en)
  const isAdmin = profile?.role === 'admin'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !editing?.name_en || !editing?.name_ar || !editing?.muscle_group) {
      toast('err', t('common.required')); return
    }
    setSaving(true)
    const { error } = await saveExercise(editing as Exercise, profile.id)
    setSaving(false)
    if (error) { toast('err', error.message); return }
    toast('ok', t('common.saved'))
    setEditing(null); load()
  }

  const remove = async (id: string) => {
    if (!window.confirm(t('ex.delete.confirm'))) return
    const { error } = await deleteExercise(id)
    if (error) { toast('err', error.message); return }
    setOpen(null); load()
  }

  const canEdit = (e: Exercise) => isAdmin || (e.owner_id === profile?.id)

  const emptyForm: Partial<Exercise> = useMemo(() => ({
    name_en: '', name_ar: '', muscle_group: 'chest', equipment: 'barbell', difficulty: 'beginner',
    is_shared: false, video_url: '',
  }), [])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">{t('ex.title')}</div>
          <h1 className="font-display text-2xl font-700 text-chrome">{t('ex.title')}</h1>
          <p className="mt-1 text-sm text-chrome-muted">{t('ex.subtitle')}</p>
        </div>
        <Button onClick={() => setEditing({ ...emptyForm, is_shared: isAdmin })}><Plus className="h-4 w-4" /> {t('ex.new')}</Button>
      </div>

      <Card className="card-pad">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-faint" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('ex.search')} className="ps-9" />
          </div>
          <select className="input" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            <option value="all">{t('ex.muscle')}: {t('ex.all')}</option>
            {MUSCLES.map((m) => <option key={m} value={m}>{t(`muscle.${m}`)}</option>)}
          </select>
          <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            <option value="all">{t('ex.equipment')}: {t('ex.all')}</option>
            {EQUIPMENT.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </Card>

      {loading ? <Spinner label={t('common.loading')} /> : rows.length === 0 ? (
        <EmptyState title={t('ex.empty')} body={t('ex.subtitle')} />
      ) : (
        <div className="grid gap-3 stagger sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((e) => (
            <button key={e.id} onClick={() => setOpen(e)} className="glass glass-hover card-pad text-start">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-sm font-600 text-chrome">{name(e)}</h3>
                {!e.is_shared && <Lock className="h-3.5 w-3.5 text-chrome-faint" />}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge>{t(`muscle.${e.muscle_group}`)}</Badge>
                {e.equipment && <Badge>{e.equipment}</Badge>}
                {e.difficulty && <Badge tone="good">{e.difficulty}</Badge>}
              </div>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setOpen(null)}>
          <div className="glass max-h-[88vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-700 text-chrome">{name(open)}</h2>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge>{t(`muscle.${open.muscle_group}`)}</Badge>
                  {open.equipment && <Badge>{open.equipment}</Badge>}
                  {open.difficulty && <Badge tone="good">{open.difficulty}</Badge>}
                  <Badge tone={open.is_shared ? 'default' : 'warn'}>{open.is_shared ? t('ex.shared') : t('ex.private')}</Badge>
                </div>
              </div>
              <button onClick={() => setOpen(null)} className="text-chrome-faint hover:text-chrome"><X className="h-5 w-5" /></button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              {(lang === 'ar' ? open.instructions_ar : open.instructions_en) && (
                <section>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.instructions')}</h3>
                  <p className="mt-1 leading-relaxed text-chrome-muted">{lang === 'ar' ? open.instructions_ar : open.instructions_en}</p>
                </section>
              )}
              {(lang === 'ar' ? open.tips_ar : open.tips_en) && (
                <section>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.tips')}</h3>
                  <p className="mt-1 leading-relaxed text-chrome-muted">{lang === 'ar' ? open.tips_ar : open.tips_en}</p>
                </section>
              )}
              {(lang === 'ar' ? open.mistakes_ar : open.mistakes_en) && (
                <section>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-chrome-faint">{t('ex.mistakes')}</h3>
                  <p className="mt-1 leading-relaxed text-chrome-muted">{lang === 'ar' ? open.mistakes_ar : open.mistakes_en}</p>
                </section>
              )}
              {open.video_url && (
                <a href={open.video_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs text-chrome-muted hover:border-neon/40 hover:text-neon">
                  <Youtube className="h-4 w-4" /> {t('ex.video')}
                </a>
              )}
            </div>

            {canEdit(open) && (
              <div className="mt-5 flex gap-2">
                <Button variant="ghost" className="flex-1" onClick={() => { setEditing(open); setOpen(null) }}><Pencil className="h-4 w-4" /> {t('common.save')}</Button>
                <Button variant="danger" onClick={() => remove(open.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            )}
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setEditing(null)}>
          <form onSubmit={submit} className="glass max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6" onClick={(ev) => ev.stopPropagation()}>
            <h2 className="font-display text-lg font-700 text-chrome">{editing.id ? t('common.save') : t('ex.new')}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={t('ex.name.en')}><Input value={editing.name_en ?? ''} onChange={(e) => setEditing({ ...editing, name_en: e.target.value })} required /></Field>
              <Field label={t('ex.name.ar')}><Input value={editing.name_ar ?? ''} onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })} required /></Field>
              <Field label={t('ex.muscle')}>
                <select className="input" value={editing.muscle_group} onChange={(e) => setEditing({ ...editing, muscle_group: e.target.value })}>
                  {MUSCLES.map((m) => <option key={m} value={m}>{t(`muscle.${m}`)}</option>)}
                </select>
              </Field>
              <Field label={t('ex.equipment')}>
                <select className="input" value={editing.equipment ?? 'barbell'} onChange={(e) => setEditing({ ...editing, equipment: e.target.value })}>
                  {EQUIPMENT.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label={t('ex.difficulty')}>
                <select className="input" value={editing.difficulty ?? 'beginner'} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value })}>
                  {['beginner', 'intermediate', 'advanced'].map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label={t('ex.video')}><Input value={editing.video_url ?? ''} onChange={(e) => setEditing({ ...editing, video_url: e.target.value })} placeholder="https://youtube.com/..." /></Field>
              <div className="sm:col-span-2"><Field label={t('ex.instructions')}><textarea className="input min-h-[80px]" value={(lang === 'ar' ? editing.instructions_ar : editing.instructions_en) ?? ''} onChange={(e) => setEditing(lang === 'ar' ? { ...editing, instructions_ar: e.target.value } : { ...editing, instructions_en: e.target.value })} /></Field></div>
              <div className="sm:col-span-2"><Field label={t('ex.tips')}><textarea className="input min-h-[60px]" value={(lang === 'ar' ? editing.tips_ar : editing.tips_en) ?? ''} onChange={(e) => setEditing(lang === 'ar' ? { ...editing, tips_ar: e.target.value } : { ...editing, tips_en: e.target.value })} /></Field></div>
              <div className="sm:col-span-2"><Field label={t('ex.mistakes')}><textarea className="input min-h-[60px]" value={(lang === 'ar' ? editing.mistakes_ar : editing.mistakes_en) ?? ''} onChange={(e) => setEditing(lang === 'ar' ? { ...editing, mistakes_ar: e.target.value } : { ...editing, mistakes_en: e.target.value })} /></Field></div>
              {isAdmin && (
                <label className="flex items-center gap-2 text-xs text-chrome-muted sm:col-span-2">
                  <input type="checkbox" checked={Boolean(editing.is_shared)} onChange={(e) => setEditing({ ...editing, is_shared: e.target.checked })} className="h-3.5 w-3.5 accent-[#3DFF9E]" />
                  {t('ex.shared')}
                </label>
              )}
            </div>
            <div className="mt-5 flex gap-2">
              <Button type="submit" loading={saving} className="flex-1">{t('ex.save')}</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
