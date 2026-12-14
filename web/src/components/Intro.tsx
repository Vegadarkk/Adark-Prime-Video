import { useEffect, useRef, useState } from 'react'

/** Intro animée Adark Prime Video, jouée après le choix du profil (avec le son). */
export function Intro({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [out, setOut] = useState(false)
  const finish = () => {
    if (out) return
    setOut(true)
    setTimeout(onDone, 550)
  }
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.play().catch(() => {
      // Lecture avec le son refusée par le navigateur : on tente en muet, sinon on passe.
      v.muted = true
      v.play().catch(finish)
    })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') finish() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={`intro ${out ? 'out' : ''}`} onClick={finish}>
      <video ref={ref} src="/intro.mp4" playsInline preload="auto" onEnded={finish} onError={finish} />
      <button className="btn btn-ghost btn-sm intro-skip" onClick={(e) => { e.stopPropagation(); finish() }}>Passer</button>
    </div>
  )
}
