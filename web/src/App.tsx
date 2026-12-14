import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './state/auth'
import { Header } from './components/Header'
import { Intro } from './components/Intro'
import { Profiles } from './pages/Profiles'
import { Home } from './pages/Home'
import { Detail } from './pages/Detail'
import { Library } from './pages/Library'
import { Search } from './pages/Search'
import { MyList } from './pages/MyList'
import { DeviceLink } from './pages/DeviceLink'

// Chargés à la demande : le lecteur (hls.js) et l'administration.
const Player = lazy(() => import('./pages/Player').then((m) => ({ default: m.Player })))
const Admin = lazy(() => import('./admin/Admin').then((m) => ({ default: m.Admin })))

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export function App() {
  const { current, introPending, setIntroPending } = useAuth()
  const loc = useLocation()

  if (!current) return <Profiles />

  const watching = loc.pathname.startsWith('/watch/')
  return (
    <>
      <ScrollTop />
      {!watching && <Header />}
      <Suspense fallback={<div className="player-center" style={{ position: 'fixed' }}><div className="spinner" /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/library/:id" element={<Library />} />
          <Route path="/title/:id" element={<Detail />} />
          <Route path="/watch/:id" element={<Player />} />
          <Route path="/search" element={<Search />} />
          <Route path="/ma-liste" element={<MyList />} />
          <Route path="/appareil" element={<DeviceLink />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {introPending && <Intro onDone={() => setIntroPending(false)} />}
    </>
  )
}
