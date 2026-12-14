import { useState } from 'react'
import type { FormEvent } from 'react'
import { useApi } from '../state/auth'

/** Valider le code Quick Connect affiché sur une TV, une tablette ou un autre navigateur. */
export function DeviceLink() {
  const api = useApi()
  const [code, setCode] = useState('')
  const [state, setState] = useState<'idle' | 'ok' | 'err' | 'busy'>('idle')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setState('busy')
    try {
      const ok = await api.quickConnectAuthorize(code.trim())
      setState(ok ? 'ok' : 'err')
    } catch { setState('err') }
  }
  return (
    <main className="gate">
      <form className="form-card" onSubmit={submit}>
        <h2>Connecter un appareil</h2>
        <p className="lead">Sur la TV ou l'autre appareil, choisissez « Utiliser un code », puis saisissez ici le code affiché. L'appareil sera connecté à votre profil.</p>
        <div className="field">
          <label htmlFor="c">Code à 6 chiffres</label>
          <input id="c" className="input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus
            style={{ fontSize: 26, letterSpacing: '0.3em', textAlign: 'center', height: 64 }} />
        </div>
        {state === 'ok' && <p className="ok-msg">Appareil connecté. Vous pouvez reprendre la lecture dessus.</p>}
        {state === 'err' && <p className="error">Code inconnu ou expiré. Vérifiez-le et réessayez.</p>}
        <button className="btn btn-brand" style={{ width: '100%' }} disabled={code.length < 6 || state === 'busy'}>Valider</button>
      </form>
    </main>
  )
}
