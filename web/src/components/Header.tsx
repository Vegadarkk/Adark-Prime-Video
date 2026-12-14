import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { useScrolled, useViews, viewIcon } from '../lib/hooks'
import { Avatar } from './Avatar'
import { Bookmark, Film, Home, Logout, Search, Settings, Sparkle, Tv, Users, Grid } from './Icons'

const ICONS = { film: Film, tv: Tv, sparkle: Sparkle, grid: Grid }

export function Header() {
  const { current, accounts, switchTo, removeAccount, api } = useAuth()
  const views = useViews()
  const scrolled = useScrolled()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!current) return null
  const avatarSrc = current.imageTag ? api.userImage({ Id: current.userId, PrimaryImageTag: current.imageTag }, 120) : null
  const others = accounts.filter((a) => a.userId !== current.userId)

  return (
    <>
      <header className={`header ${scrolled ? 'solid' : ''}`}>
        <Link to="/" className="logo" aria-label="Accueil"><img src="/brand/logo-clair.webp" alt="Adark Prime Video" /></Link>
        <nav className="nav">
          <NavLink to="/" end>Accueil</NavLink>
          {views?.map((v) => <NavLink key={v.Id} to={`/library/${v.Id}`}>{v.Name}</NavLink>)}
          <NavLink to="/ma-liste">Ma liste</NavLink>
        </nav>
        <div className="header-right">
          <Link to="/search" className="icon-link" aria-label="Rechercher"><Search /></Link>
          <div className="menu" ref={menu}>
            <button onClick={() => setOpen((o) => !o)} aria-label="Menu du profil" aria-expanded={open}>
              <Avatar name={current.name} src={avatarSrc} />
            </button>
            {open && (
              <div className="menu-panel" onClick={() => setOpen(false)}>
                <div style={{ padding: '8px 12px 10px', fontWeight: 700 }}>{current.name}</div>
                {others.map((a) => (
                  <button key={a.userId} onClick={() => { switchTo(a.userId); nav('/') }}>
                    <Avatar name={a.name} className="avatar" /> {a.name}
                  </button>
                ))}
                <button onClick={() => switchTo(null)}><Users /> Changer de profil</button>
                <hr />
                {current.isAdmin && <Link to="/admin"><Settings /> Administration</Link>}
                <Link to="/appareil"><Tv /> Connecter un appareil</Link>
                <button onClick={() => removeAccount(current.userId)}><Logout /> Se déconnecter</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <nav className="mobile-nav">
        <NavLink to="/" end><Home />Accueil</NavLink>
        {views?.slice(0, 3).map((v) => {
          const I = ICONS[viewIcon(v)]
          return <NavLink key={v.Id} to={`/library/${v.Id}`}><I />{v.Name}</NavLink>
        })}
        <NavLink to="/search"><Search />Recherche</NavLink>
        <NavLink to="/ma-liste"><Bookmark />Ma liste</NavLink>
      </nav>
    </>
  )
}
