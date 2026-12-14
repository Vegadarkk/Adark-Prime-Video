// Avatar de profil : photo si disponible, sinon initiale sur un dégradé propre à la personne.
const PALETTE = [
  ['#dea0c8', '#e8203f'], ['#8f7bff', '#e45579'], ['#ff9a62', '#e8203f'], ['#4fd1c5', '#5b6cff'],
  ['#f6c453', '#ef5a7a'], ['#7ee0a3', '#2f8f9d'], ['#c084fc', '#6d28d9'], ['#60a5fa', '#e45579'],
]

export function avatarGradient(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const [a, b] = PALETTE[h % PALETTE.length]
  return `linear-gradient(140deg, ${a}, ${b})`
}

export function Avatar({ name, src, className = 'avatar' }: { name: string; src?: string | null; className?: string }) {
  return (
    <span className={className} style={src ? undefined : { background: avatarGradient(name) }}>
      {src ? <img src={src} alt="" /> : name.slice(0, 1).toUpperCase()}
    </span>
  )
}
