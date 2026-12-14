import { useState } from 'react'
import { Api } from '../api/client'
import { useAuth } from '../state/auth'
import { Avatar } from '../components/Avatar'
import { Close, Pencil, Plus } from '../components/Icons'
import { Login } from './Login'

/** « Qui regarde ? » : les profils déjà connectés sur cet appareil. */
export function Profiles() {
  const { accounts, switchTo, removeAccount, setIntroPending } = useAuth()
  const [adding, setAdding] = useState(accounts.length === 0)
  const [manage, setManage] = useState(false)

  if (adding) return <Login onCancel={accounts.length ? () => setAdding(false) : undefined} />

  const choose = (userId: string) => {
    if (manage) return
    setIntroPending(true)
    switchTo(userId)
  }

  return (
    <main className="gate">
      <div>
        <img className="gate-logo" src="/brand/logo-clair.webp" alt="Adark Prime Video" />
        <h1>{manage ? 'Gérer les profils' : 'Qui regarde ?'}</h1>
        <div className={`profiles ${manage ? 'manage' : ''}`}>
          {accounts.map((a, i) => {
            const src = a.imageTag ? new Api(a.token, a.userId).userImage({ Id: a.userId, PrimaryImageTag: a.imageTag }, 300) : null
            return (
              <div key={a.userId} style={{ position: 'relative' }}>
                <button className="profile" style={{ animationDelay: `${i * 60}ms` }} onClick={() => choose(a.userId)}>
                  <Avatar name={a.name} src={src} className="pic" />
                  <span className="name">{a.name}</span>
                </button>
                {manage && (
                  <button className="remove" onClick={() => removeAccount(a.userId)} aria-label={`Retirer ${a.name} de cet appareil`} title="Retirer de cet appareil">
                    <Close width={16} height={16} />
                  </button>
                )}
              </div>
            )
          })}
          {!manage && (
            <button className="profile add" style={{ animationDelay: `${accounts.length * 60}ms` }} onClick={() => setAdding(true)}>
              <span className="pic"><Plus /></span>
              <span className="name">Ajouter un profil</span>
            </button>
          )}
        </div>
        <div style={{ marginTop: 56 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setManage((m) => !m)}>
            {manage ? 'Terminé' : <><Pencil /> Gérer les profils</>}
          </button>
        </div>
      </div>
    </main>
  )
}
