import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Api, ApiError } from '../api/client'
import { useAuth } from '../state/auth'
import { Qr } from '../components/Icons'

/** Connexion d'un nouveau profil : identifiants, ou code Quick Connect validé depuis un autre appareil. */
export function Login({ onCancel }: { onCancel?: () => void }) {
  const { addAccount, switchTo, setIntroPending } = useAuth()
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [qc, setQc] = useState<{ code: string; secret: string } | null>(null)
  const [qcEnabled, setQcEnabled] = useState(false)

  useEffect(() => { new Api().quickConnectEnabled().then(setQcEnabled).catch(() => {}) }, [])

  const done = (auth: Parameters<typeof addAccount>[0]) => {
    const acc = addAccount(auth)
    setIntroPending(true)
    switchTo(acc.userId)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      done(await new Api().login(name.trim(), pw))
    } catch (err) {
      setError(err instanceof ApiError && (err.status === 401 || err.status === 400)
        ? 'Nom ou mot de passe incorrect.'
        : 'Le serveur ne répond pas. Réessayez dans un instant.')
    } finally { setBusy(false) }
  }

  // Quick Connect : on affiche un code, puis on attend qu'un appareil déjà connecté le valide.
  useEffect(() => {
    if (!qc) return
    const api = new Api()
    const t = setInterval(async () => {
      try {
        const s = await api.quickConnectState(qc.secret)
        if (s.Authenticated) { clearInterval(t); done(await api.quickConnectLogin(qc.secret)) }
      } catch { /* on réessaie */ }
    }, 2500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc])

  const startQc = async () => {
    setError(null)
    try {
      const r = await new Api().quickConnectInitiate()
      setQc({ code: r.Code, secret: r.Secret })
    } catch { setError('Quick Connect est indisponible sur ce serveur.') }
  }

  return (
    <main className="gate">
      <div style={{ display: 'grid', justifyItems: 'center', width: '100%' }}>
        <img className="gate-logo" src="/brand/logo-clair.webp" alt="Adark Prime Video" />
        {qc ? (
          <div className="form-card">
            <h2>Connexion rapide</h2>
            <p className="lead">Sur un appareil déjà connecté, ouvrez le menu du profil › <b>Connecter un appareil</b>, puis saisissez ce code :</p>
            <div className="qc-code">{qc.code}</div>
            <p className="lead" style={{ textAlign: 'center', marginBottom: 18 }}>En attente de validation…</p>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => setQc(null)}>Revenir aux identifiants</button>
          </div>
        ) : (
          <form className="form-card" onSubmit={submit}>
            <h2>Connexion</h2>
            <p className="lead">Espace privé. Les comptes sont créés sur invitation.</p>
            <div className="field">
              <label htmlFor="u">Nom du profil</label>
              <input id="u" className="input" autoComplete="username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="p">Mot de passe</label>
              <input id="p" className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn btn-brand" style={{ width: '100%', marginTop: 6 }} disabled={busy || !name.trim()}>
              {busy ? 'Connexion…' : 'Se connecter'}
            </button>
            {qcEnabled && (
              <button type="button" className="btn btn-ghost" style={{ width: '100%', marginTop: 12 }} onClick={startQc}>
                <Qr /> Utiliser un code (Quick Connect)
              </button>
            )}
            {onCancel && <p style={{ textAlign: 'center', margin: '18px 0 0' }}><button type="button" className="link-btn" onClick={onCancel}>Retour aux profils</button></p>}
          </form>
        )}
      </div>
    </main>
  )
}
