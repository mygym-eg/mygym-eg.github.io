import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!url || !anon) {
  // Fail loudly in the console instead of pretending the app is connected.
  console.error('Supabase environment variables are missing.')
}

export const supabase = createClient(url, anon, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'mygym.auth',
  },
})

export const isSupabaseConfigured = Boolean(url && anon)
