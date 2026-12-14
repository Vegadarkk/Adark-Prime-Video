// Espace d'administration (réservé au compte administrateur) : membres, bibliothèques, activité, serveur.
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import type { User, VirtualFolder } from '../api/types'
import { useApi, useAuth } from '../state/auth'
import { useAsync } from '../lib/useAsync'
import { useToast } from '../lib/hooks'
import { landscapeUrl } from '../lib/images'
import { Avatar } from '../components/Avatar'
import * as I from '../components/Icons'
import { PROFILES, buildPolicy, generatePassword, kindOf } from './presets'
import type { ProfileKind } from './presets'

type Tab = 'membres' | 'bibliotheques' | 'activite' | 'serveur'
const KIND_LABEL = { admin: 'Administrateur', adulte: 'Adulte', ado: 'Ado', enfant: 'Enfant' }

function since(date?: string) {
  if (!date) return 'jamais connecté'
  const min = Math.round((Date.now() - new Date(date).getTime()) / 60000)
  if (min < 2) return 'actif à l’instant'
  if (min < 60) return `actif il y a ${min} min`
  if (min < 1440) return `actif il y a ${Math.round(min / 60)} h`
  return `actif il y a ${Math.round(min / 1440)} j`
}

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>{children}</div>
}

function KindPicker({ value, onChange }: { value: ProfileKind; onChange: (k: ProfileKind) => void }) {
  return (
    <>
      <div className="seg" role="radiogroup">
        {(Object.keys(PROFILES) as ProfileKind[]).map((k) => (
          <button type="button" key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)} role="radio" aria-checked={value === k}>{PROFILES[k].label}</button>
        ))}
      </div>
      <p className="muted" style={{ margin: '10px 0 18px', fontSize: 13.5 }}>{PROFILES[value].hint}{PROFILES[value].download ? '' : ' · pas de téléchargement'}</p>
    </>
  )
}

function Secret({ name, password, onClose }: { name: string; password: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const text = `Adark Prime Video\nProfil : ${name}\nMot de passe : ${password}\nAdresse : ${window.location.origin}`
  return (
    <div className="form-card">
      <h2>À transmettre à {name}</h2>
      <p className="lead">Ce mot de passe n’est affiché qu’une fois. Envoyez-le par un canal privé.</p>
      <div className="secret">{password}</div>
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>
          <I.Copy /> {copied ? 'Copié' : 'Copier l’invitation'}
        </button>
        <button className="btn btn-primary" style={{ flex: 1 }} onClick={onClose}>Terminé</button>
      </div>
    </div>
  )
}

// ---------------- Membres ----------------
function Members() {
  const api = useApi()
  const { current } = useAuth()
  const users = useAsync(() => api.users(), [api])
  const ratings = useAsync(() => api.parentalRatings(), [api])
  const [toast, setToast] = useToast()
  const [modal, setModal] = useState<null | { type: 'invite' } | { type: 'edit'; user: User } | { type: 'delete'; user: User } | { type: 'secret'; name: string; password: string }>(null)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<ProfileKind>('adulte')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const close = () => { setModal(null); setErr(null); setName(''); setKind('adulte') }

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      const password = generatePassword()
      const u = await api.createUser(name.trim(), password)
      await api.setPolicy(u.Id, buildPolicy(u.Policy, kind, ratings.data ?? []))
      setModal({ type: 'secret', name: u.Name, password })
      users.reload()
    } catch (x) {
      setErr((x as Error).message.includes('already') ? 'Ce nom est déjà pris.' : 'Création impossible : ' + (x as Error).message.slice(0, 120))
    } finally { setBusy(false) }
  }
  const applyKind = async (u: User, k: ProfileKind) => {
    setBusy(true)
    try { await api.setPolicy(u.Id, buildPolicy(u.Policy, k, ratings.data ?? [])); setToast(`${u.Name} passe en profil ${PROFILES[k].label}.`); close(); users.reload() }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const resetPw = async (u: User) => {
    const password = generatePassword()
    try { await api.resetPassword(u.Id, password); setModal({ type: 'secret', name: u.Name, password }) }
    catch { setToast('Réinitialisation impossible.') }
  }
  const toggleDisabled = async (u: User) => {
    try {
      await api.setPolicy(u.Id, { ...u.Policy, IsDisabled: !u.Policy.IsDisabled })
      setToast(u.Policy.IsDisabled ? `${u.Name} est réactivé.` : `${u.Name} est suspendu.`)
      users.reload()
    } catch { setToast('Modification impossible.') }
  }
  const remove = async (u: User) => {
    setBusy(true)
    try { await api.deleteUser(u.Id); setToast(`${u.Name} a été supprimé.`); close(); users.reload() }
    catch { setErr('Suppression impossible.') } finally { setBusy(false) }
  }

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h3>Membres</h3>
          <p className="muted">Comptes privés, invisibles sur l’écran de connexion. Seul vous pouvez en créer.</p>
        </div>
        <button className="btn btn-brand btn-sm" onClick={() => setModal({ type: 'invite' })}><I.Plus /> Inviter quelqu’un</button>
      </div>
      <div className="users">
        {users.data?.map((u) => {
          const k = kindOf(u)
          const self = u.Id === current?.userId
          return (
            <div key={u.Id} className="user-row">
              <Avatar name={u.Name} src={api.userImage(u, 120)} />
              <div>
                <b>{u.Name}</b>{self && <span style={{ color: 'var(--text-3)' }}> (vous)</span>}
                <div className="meta">
                  <span className={`pill ${k}`}>{KIND_LABEL[k]}</span>
                  {u.Policy.IsDisabled && <span className="pill off">Suspendu</span>}
                  <span>{since(u.LastActivityDate)}</span>
                </div>
              </div>
              <div className="actions">
                {k !== 'admin' && <button className="btn btn-ghost btn-sm" onClick={() => { setKind(k); setModal({ type: 'edit', user: u }) }}><I.Shield /> Profil</button>}
                {!self && <button className="btn btn-ghost btn-sm" onClick={() => resetPw(u)}><I.Key /> Mot de passe</button>}
                {!self && <button className="btn btn-ghost btn-sm" onClick={() => toggleDisabled(u)}><I.Lock /> {u.Policy.IsDisabled ? 'Réactiver' : 'Suspendre'}</button>}
                {!self && <button className="btn btn-danger btn-sm" onClick={() => setModal({ type: 'delete', user: u })} aria-label={`Supprimer ${u.Name}`}><I.Trash /></button>}
              </div>
            </div>
          )
        })}
        {users.loading && !users.data && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton" style={{ height: 76 }} />)}
      </div>

      {modal && (
        <Modal onClose={close}>
          {modal.type === 'invite' && (
            <form className="form-card" onSubmit={invite}>
              <h2>Inviter quelqu’un</h2>
              <p className="lead">Un mot de passe facile à dicter est généré automatiquement.</p>
              <div className="field"><label htmlFor="n">Prénom ou surnom</label><input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus required maxLength={40} /></div>
              <div className="field"><label>Type de profil</label></div>
              <KindPicker value={kind} onChange={setKind} />
              {err && <p className="error">{err}</p>}
              <button className="btn btn-brand" style={{ width: '100%' }} disabled={busy || !name.trim()}>{busy ? 'Création…' : 'Créer le compte'}</button>
            </form>
          )}
          {modal.type === 'edit' && (
            <div className="form-card">
              <h2>Profil de {modal.user.Name}</h2>
              <p className="lead">Détermine ce que {modal.user.Name} peut regarder.</p>
              <KindPicker value={kind} onChange={setKind} />
              {err && <p className="error">{err}</p>}
              <button className="btn btn-brand" style={{ width: '100%' }} disabled={busy} onClick={() => applyKind(modal.user, kind)}>Enregistrer</button>
            </div>
          )}
          {modal.type === 'delete' && (
            <div className="form-card">
              <h2>Supprimer {modal.user.Name} ?</h2>
              <p className="lead">Son compte, sa liste et son historique de lecture seront définitivement effacés. Les vidéos ne sont pas touchées.</p>
              {err && <p className="error">{err}</p>}
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost" style={{ flex: 1 }} onClick={close}>Annuler</button>
                <button className="btn btn-danger" style={{ flex: 1 }} disabled={busy} onClick={() => remove(modal.user)}>Supprimer</button>
              </div>
            </div>
          )}
          {modal.type === 'secret' && <Secret name={modal.name} password={modal.password} onClose={close} />}
        </Modal>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

// ---------------- Bibliothèques ----------------
const LIB_TYPES = [
  { id: 'movies', label: 'Films' }, { id: 'tvshows', label: 'Séries / animés' }, { id: 'homevideos', label: 'Vidéos perso' }, { id: 'mixed', label: 'Mixte' },
]

function Libraries() {
  const api = useApi()
  const libs = useAsync(() => api.virtualFolders(), [api])
  const counts = useAsync(() => api.itemCounts(), [api])
  const [toast, setToast] = useToast()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', type: 'movies', path: '' })
  const [err, setErr] = useState<string | null>(null)
  const scanning = libs.data?.some((l: VirtualFolder) => l.RefreshStatus === 'Active')

  useEffect(() => {
    if (!scanning) return
    const t = setInterval(libs.reload, 3000)
    return () => clearInterval(t)
  }, [scanning, libs.reload])

  const scan = async () => {
    try { await api.refreshLibrary(); setToast('Analyse lancée : les nouveaux titres arrivent dans quelques minutes.'); setTimeout(libs.reload, 1500) }
    catch { setToast('Impossible de lancer l’analyse.') }
  }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    try { await api.validatePath(form.path.trim()) } catch { setErr('Ce dossier est introuvable sur le serveur.'); return }
    try {
      await api.addLibrary(form.name.trim(), form.type, form.path.trim())
      setAdding(false); setForm({ name: '', type: 'movies', path: '' }); setToast('Bibliothèque ajoutée, analyse en cours.'); libs.reload()
    } catch (x) { setErr((x as Error).message.slice(0, 160)) }
  }

  return (
    <>
      <div className="stats" style={{ marginBottom: 22 }}>
        <div className="stat"><b>{counts.data?.MovieCount ?? '–'}</b><span>films</span></div>
        <div className="stat"><b>{counts.data?.SeriesCount ?? '–'}</b><span>séries et animés</span></div>
        <div className="stat"><b>{counts.data?.EpisodeCount ?? '–'}</b><span>épisodes</span></div>
        <div className="stat"><b>{libs.data?.length ?? '–'}</b><span>bibliothèques</span></div>
      </div>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h3>Bibliothèques</h3>
            <p className="muted">Les dossiers surveillés du serveur. Les nouveaux fichiers sont détectés automatiquement.</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}><I.Plus /> Ajouter</button>
            <button className="btn btn-brand btn-sm" onClick={scan} disabled={scanning}><I.Refresh /> {scanning ? 'Analyse en cours…' : 'Analyser maintenant'}</button>
          </div>
        </div>
        <div className="users">
          {libs.data?.map((l) => (
            <div key={l.ItemId} className="user-row">
              <span className="avatar" style={{ background: 'var(--surface-2)' }}>{l.CollectionType === 'movies' ? <I.Film width={22} /> : <I.Tv width={22} />}</span>
              <div>
                <b>{l.Name}</b>
                <div className="meta">{l.Locations.map((p) => <code key={p} style={{ fontSize: 12.5 }}>{p}</code>)}</div>
                {l.RefreshStatus === 'Active' && <div className="bar"><i style={{ width: `${l.RefreshProgress ?? 5}%` }} /></div>}
              </div>
              <span className="pill">{LIB_TYPES.find((t) => t.id === l.CollectionType)?.label ?? 'Mixte'}</span>
            </div>
          ))}
        </div>
      </div>
      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <form className="form-card" onSubmit={add}>
            <h2>Nouvelle bibliothèque</h2>
            <p className="lead">Indiquez un dossier tel qu’il est vu par le serveur (ex. <code>D:\Films</code>).</p>
            <div className="field"><label htmlFor="ln">Nom affiché</label><input id="ln" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Animés" /></div>
            <div className="field"><label htmlFor="lt">Contenu</label>
              <select id="lt" className="select" style={{ height: 50 }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {LIB_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="lp">Dossier</label><input id="lp" className="input" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} required /></div>
            {err && <p className="error">{err}</p>}
            <button className="btn btn-brand" style={{ width: '100%' }}>Ajouter et analyser</button>
          </form>
        </Modal>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}

// ---------------- Activité ----------------
function ActivityTab() {
  const api = useApi()
  const sessions = useAsync(() => api.sessions(), [api])
  const log = useAsync(() => api.activity(40), [api])
  useEffect(() => {
    const t = setInterval(sessions.reload, 8000)
    return () => clearInterval(t)
  }, [sessions.reload])
  const playing = sessions.data?.filter((s) => s.NowPlayingItem) ?? []
  return (
    <>
      <div className="panel">
        <h3>En ce moment</h3>
        <p className="muted">{playing.length ? `${playing.length} lecture${playing.length > 1 ? 's' : ''} en cours.` : 'Personne ne regarde pour le moment.'}</p>
        <div className="users">
          {playing.map((s) => {
            const it = s.NowPlayingItem!
            const img = landscapeUrl(api, it, 300)
            const pct = it.RunTimeTicks ? ((s.PlayState?.PositionTicks ?? 0) / it.RunTimeTicks) * 100 : 0
            return (
              <div key={s.Id} className="now-playing">
                {img ? <img src={img} alt="" /> : <span />}
                <div>
                  <b>{it.SeriesName ? `${it.SeriesName} · ${it.Name}` : it.Name}</b>
                  <div className="meta" style={{ color: 'var(--text-3)', fontSize: 13, marginTop: 3 }}>
                    {s.UserName} · {s.DeviceName} · {s.PlayState?.PlayMethod === 'Transcode' ? 'transcodé' : 'lecture directe'}{s.PlayState?.IsPaused ? ' · en pause' : ''}
                  </div>
                  <div className="bar"><i style={{ width: `${pct}%` }} /></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="panel">
        <h3>Journal</h3>
        <p className="muted">Connexions, lectures et événements récents du serveur.</p>
        <div style={{ display: 'grid', gap: 2 }}>
          {log.data?.Items.map((e) => (
            <div key={e.Id} style={{ display: 'flex', gap: 14, padding: '9px 4px', borderBottom: '1px solid var(--line)', fontSize: 14 }}>
              <span style={{ color: 'var(--text-3)', width: 120, flex: 'none' }}>{new Date(e.Date).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              <span style={{ color: e.Severity === 'Error' ? '#ff8098' : e.Severity === 'Warning' ? '#ffcf85' : 'var(--text-2)' }}>{e.Name}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

// ---------------- Serveur et extensions ----------------
const REPO_INTRO = { Name: 'Intro Skipper', Url: 'https://intro-skipper.org/manifest.json', Enabled: true }
const RECOMMENDED = [
  { name: 'Intro Skipper', why: 'Détecte les génériques : active « Passer l’intro » et l’épisode suivant au bon moment.', repo: REPO_INTRO },
  { name: 'Open Subtitles', why: 'Télécharge automatiquement les sous-titres français manquants (compte gratuit requis).' },
  { name: 'AniList', why: 'Fiches, affiches et résumés fiables pour les animés.' },
  { name: 'Fanart', why: 'Logos de titres et fonds HD pour une bannière plus belle.' },
  { name: 'TMDb Box Sets', why: 'Regroupe automatiquement les sagas (Harry Potter, Marvel…).' },
]

function ServerTab() {
  const api = useApi()
  const info = useAsync(() => api.systemInfo(), [api])
  const plugins = useAsync(() => api.plugins(), [api])
  const [toast, setToast] = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [needRestart, setNeedRestart] = useState(false)
  const installed = new Set(plugins.data?.map((p) => p.Name.toLowerCase()))

  const install = async (rec: (typeof RECOMMENDED)[number]) => {
    setBusy(rec.name)
    try {
      if (rec.repo) {
        const repos = await api.repositories()
        if (!repos.some((r) => r.Url === rec.repo!.Url)) await api.setRepositories([...repos, rec.repo])
      }
      const pkgs = await api.packages()
      const pkg = pkgs.find((p) => p.name.toLowerCase() === rec.name.toLowerCase())
      if (!pkg) throw new Error('introuvable dans le catalogue')
      await api.installPackage(pkg.name, pkg.guid, pkg.versions[0]?.repositoryUrl)
      setNeedRestart(true)
      setToast(`${rec.name} installé. Redémarrez le serveur pour l’activer.`)
    } catch (x) {
      setToast(`Installation de ${rec.name} impossible (${(x as Error).message.slice(0, 80)}).`)
    } finally { setBusy(null) }
  }
  const restart = async () => {
    try { await api.restartServer(); setToast('Redémarrage du serveur… (environ 30 s)'); setNeedRestart(false) }
    catch { setToast('Redémarrage impossible.') }
  }

  return (
    <>
      <div className="panel">
        <h3>Serveur</h3>
        <p className="muted">{info.data ? `${info.data.ServerName} · Jellyfin ${info.data.Version}${info.data.OperatingSystemDisplayName ? ' · ' + info.data.OperatingSystemDisplayName : ''}` : 'Chargement…'}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className={`btn btn-sm ${needRestart || info.data?.HasPendingRestart ? 'btn-brand' : 'btn-ghost'}`} onClick={restart}><I.Refresh /> Redémarrer le serveur</button>
          <a className="btn btn-ghost btn-sm" href="/jf/web/#/dashboard" target="_blank" rel="noreferrer"><I.Settings /> Réglages avancés (Jellyfin)</a>
        </div>
      </div>
      <div className="panel">
        <h3>Extensions recommandées</h3>
        <p className="muted">Sélectionnées pour Adark Prime Video. Installation en un clic, puis redémarrage.</p>
        <div className="users">
          {RECOMMENDED.map((r) => {
            const ok = installed.has(r.name.toLowerCase())
            return (
              <div key={r.name} className="user-row">
                <span className="avatar" style={{ background: 'var(--surface-2)' }}><I.Sparkle width={20} /></span>
                <div><b>{r.name}</b><div className="meta">{r.why}</div></div>
                {ok ? <span className="pill enfant">Installée</span> : (
                  <button className="btn btn-ghost btn-sm" disabled={busy !== null} onClick={() => install(r)}>{busy === r.name ? 'Installation…' : 'Installer'}</button>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}

export function Admin() {
  const { current } = useAuth()
  const [tab, setTab] = useState<Tab>('membres')
  if (!current?.isAdmin) return <Navigate to="/" replace />
  const tabs: [Tab, string, typeof I.Users][] = [
    ['membres', 'Membres', I.Users], ['bibliotheques', 'Bibliothèques', I.Grid], ['activite', 'Activité', I.Activity], ['serveur', 'Serveur', I.Server],
  ]
  return (
    <main className="page admin">
      <h1 className="page-title">Administration</h1>
      <div className="tabs" role="tablist">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <Icon width={17} height={17} style={{ verticalAlign: -3, marginRight: 8 }} />{label}
          </button>
        ))}
      </div>
      {tab === 'membres' && <Members />}
      {tab === 'bibliotheques' && <Libraries />}
      {tab === 'activite' && <ActivityTab />}
      {tab === 'serveur' && <ServerTab />}
    </main>
  )
}
