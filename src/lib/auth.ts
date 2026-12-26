import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type AppUser = { id: string; name: string; email: string; method: 'google' | 'apple' | 'seznam' | 'email' | 'demo' }
export type Provider = 'google' | 'apple' | 'seznam'
/** Seznam nemá vestavěného poskytovatele – v Supabase je založený jako vlastní OAuth poskytovatel. */
const PROVIDER_ID: Record<Provider, string> = { google: 'google', apple: 'apple', seznam: 'custom:seznam' }

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
/** Bez klíčů Supabase běží aplikace v testovacím režimu: účet a uložené závody jen v tomto prohlížeči. */
export const DEMO = !supabase
/** Uživatel přišel z odkazu „obnovit heslo“ – musíme ho nechat nastavit nové heslo. */
export const RECOVERY = typeof location !== 'undefined' && /type=recovery/.test(location.hash + location.search)

const LS_USER = 'startovka.demoUser'
const LS_SAVED = 'startovka.saved.'
const LS_PENDING = 'startovka.pendingSave'

function ls<T>(k: string, fallback: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
function lsSet(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }
function lsDel(k: string) { try { localStorage.removeItem(k) } catch { /* ignore */ } }

/** Volání napojení na Stravu. v: 2 = jen běhy viditelné ostatním a vždy čerstvá kopie. */
export async function callStrava(action: string, extra: Record<string, unknown> = {}) {
  const { data, error } = await supabase!.functions.invoke('strava', { body: { action, v: 2, ...extra } })
  if (error) { let m = error.message; try { const j = await (error as any).context.json(); m = j.error || m } catch { /* ignore */ } throw new Error(m) }
  if (data && data.error) throw new Error(data.error)
  return data
}
/** Kopie dat ze Stravy starší než den se obnoví (podle pravidel Stravy smí být nejvýš 7 dní stará). */
export const stravaStale = (last?: string | null) => !last || Date.now() - new Date(last).getTime() > 864e5

/** Smaže účet i všechna data přihlášeného uživatele. */
export async function deleteAccount(): Promise<void> {
  const { data, error } = await supabase!.functions.invoke('account', { body: { action: 'delete', confirm: true } })
  if (error) { let m = error.message; try { const j = await (error as any).context.json(); m = j.error || m } catch { /* ignore */ } throw new Error(m) }
  if (data && data.error) throw new Error(data.error)
  await supabase!.auth.signOut({ scope: 'local' }).catch(() => {})
}

export function setPendingSave(id: string | null) { if (id) lsSet(LS_PENDING, id); else lsDel(LS_PENDING) }
export function takePendingSave(): string | null { const v = ls<string | null>(LS_PENDING, null); lsDel(LS_PENDING); return v }

function toUser(u: { id: string; email?: string | null; user_metadata?: Record<string, unknown>; app_metadata?: Record<string, unknown> }): AppUser {
  const meta = u.user_metadata || {}
  const email = u.email || ''
  const name = (meta.full_name as string) || (meta.name as string) || [meta.firstname, meta.lastname].filter(Boolean).join(' ') || (meta.given_name as string) || email.split('@')[0] || 'Běžec'
  const p = String(u.app_metadata?.provider || '')
  const provider = p === 'google' || p === 'apple' ? p : p.includes('seznam') ? 'seznam' : 'email'
  return { id: u.id, name, email, method: provider }
}

export async function currentUser(): Promise<AppUser | null> {
  if (!supabase) return ls<AppUser | null>(LS_USER, null)
  const { data } = await supabase.auth.getSession()
  return data.session ? toUser(data.session.user) : null
}

export function onAuthChange(cb: (u: AppUser | null, event?: string) => void): () => void {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((e, session) => cb(session ? toUser(session.user) : null, e))
  return () => data.subscription.unsubscribe()
}

export async function signInProvider(p: Provider): Promise<{ user: AppUser | null; error?: string }> {
  if (!supabase) {
    const u: AppUser = { id: 'demo-' + p, name: 'Testovací účet', email: 'test@' + p + '.cz', method: 'demo' }
    lsSet(LS_USER, u); return { user: u }
  }
  const { error } = await supabase.auth.signInWithOAuth({ provider: PROVIDER_ID[p] as never, options: { redirectTo: window.location.origin + window.location.pathname } })
  if (error) return { user: null, error: /not enabled|unsupported provider|provider.*not found/i.test(error.message) ? 'Tohle přihlášení zatím není zapnuté – zkus e-mail.' : czError(error.message) }
  return { user: null } // přesměrování k poskytovateli
}

export async function signUpEmail(name: string, email: string, password: string): Promise<{ user: AppUser | null; info?: string; error?: string }> {
  if (!supabase) {
    const u: AppUser = { id: 'demo-' + email, name: name || email.split('@')[0], email, method: 'demo' }
    lsSet(LS_USER, u); return { user: u }
  }
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: window.location.origin } })
  if (error) return { user: null, error: czError(error.message) }
  if (!data.session) return { user: null, info: 'Poslali jsme ti e-mail s potvrzovacím odkazem. Po potvrzení se přihlas.' }
  return { user: toUser(data.session.user) }
}

export async function signInEmail(email: string, password: string): Promise<{ user: AppUser | null; error?: string }> {
  if (!supabase) {
    const prev = ls<AppUser | null>(LS_USER, null)
    const u: AppUser = prev && prev.email === email ? prev : { id: 'demo-' + email, name: email.split('@')[0], email, method: 'demo' }
    lsSet(LS_USER, u); return { user: u }
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { user: null, error: czError(error.message) }
  return { user: data.user ? toUser(data.user) : null }
}

export async function resetPassword(email: string): Promise<string> {
  if (!supabase) return 'V testovacím režimu se e-maily neposílají.'
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
  return error ? czError(error.message) : 'Poslali jsme ti odkaz pro nastavení nového hesla.'
}

export async function updatePassword(password: string): Promise<string | null> {
  if (!supabase) return null
  const { error } = await supabase.auth.updateUser({ password })
  return error ? czError(error.message) : null
}

export async function signOut() {
  if (!supabase) { lsDel(LS_USER); return }
  await supabase.auth.signOut()
}

/* ---- Uložené závody ---- */
export async function loadSaved(u: AppUser): Promise<string[]> {
  if (!supabase) return ls<string[]>(LS_SAVED + u.email, [])
  const { data, error } = await supabase.from('saved_races').select('race_id').order('created_at')
  if (error) { console.warn(error); return [] }
  return (data || []).map((r: { race_id: string }) => r.race_id)
}

export async function setSaved(u: AppUser, raceId: string, on: boolean, all: string[]) {
  if (!supabase) { lsSet(LS_SAVED + u.email, all); return }
  if (on) await supabase.from('saved_races').upsert({ user_id: u.id, race_id: raceId }, { onConflict: 'user_id,race_id', ignoreDuplicates: true })
  else await supabase.from('saved_races').delete().eq('user_id', u.id).eq('race_id', raceId)
}

/* ---- Zvolená trať u uloženého závodu (km) ---- */
const LS_DIST = 'startovka.dist.'
export async function loadSavedDist(u: AppUser): Promise<Record<string, number>> {
  if (!supabase) return ls<Record<string, number>>(LS_DIST + u.email, {})
  const { data, error } = await supabase.from('saved_races').select('race_id,distance').not('distance', 'is', null)
  if (error) { console.warn(error); return {} }
  const m: Record<string, number> = {}; (data || []).forEach((r: { race_id: string; distance: number }) => { m[r.race_id] = Number(r.distance) }); return m
}
export async function setSavedDist(u: AppUser, raceId: string, km: number | null, all: Record<string, number>) {
  if (!supabase) { lsSet(LS_DIST + u.email, all); return }
  await supabase.from('saved_races').update({ distance: km }).eq('user_id', u.id).eq('race_id', raceId)
}

function czError(m: string): string {
  if (/invalid login credentials/i.test(m)) return 'Nesprávný e-mail nebo heslo. Pokud si heslo nepamatuješ, klikni níž na „Zapomenuté heslo“.'
  if (/same.*password|different from the old/i.test(m)) return 'Nové heslo musí být jiné než to staré.'
  if (/already registered/i.test(m)) return 'Tento e-mail už má účet – zkus se přihlásit.'
  if (/email not confirmed/i.test(m)) return 'E-mail ještě není potvrzený – podívej se do schránky.'
  if (/password/i.test(m) && /6|8|characters/i.test(m)) return 'Heslo je příliš krátké.'
  return m
}

/* ---- Moje výsledky ---- */
export type MyResult = { race_id: string; distance: number | null; time: string | null; place: number | null; note: string | null }
const LS_RES = 'startovka.results.'
export async function loadResults(u: AppUser): Promise<Record<string, MyResult>> {
  let list: MyResult[] = []
  if (!supabase) list = ls<MyResult[]>(LS_RES + u.email, [])
  else { const { data, error } = await supabase.from('user_results').select('race_id,distance,time,place,note'); if (error) console.warn(error); list = (data || []) as MyResult[] }
  const m: Record<string, MyResult> = {}; list.forEach((r) => { m[r.race_id] = r }); return m
}
export async function saveResult(u: AppUser, r: MyResult | null, raceId: string, all: Record<string, MyResult>): Promise<string | null> {
  if (!supabase) { lsSet(LS_RES + u.email, Object.values(all)); return null }
  const q = r ? supabase.from('user_results').upsert({ ...r, user_id: u.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id,race_id' })
    : supabase.from('user_results').delete().eq('user_id', u.id).eq('race_id', raceId)
  const { error } = await q
  return error ? error.message : null
}
