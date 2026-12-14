// Profils enregistrés sur cet appareil (comme « Qui regarde ? ») et session active.
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Api } from '../api/client'
import type { AuthResult } from '../api/types'

export interface Account {
  userId: string
  name: string
  token: string
  imageTag?: string
  isAdmin: boolean
}

interface AuthState {
  accounts: Account[]
  current: Account | null
  api: Api
  addAccount: (auth: AuthResult) => Account
  switchTo: (userId: string | null) => void
  removeAccount: (userId: string) => void
  /** Vrai juste après le choix d'un profil : l'intro doit être jouée. */
  introPending: boolean
  setIntroPending: (v: boolean) => void
}

const KEY_ACCOUNTS = 'adark.accounts'
const KEY_CURRENT = 'adark.current'

function load(): Account[] {
  try {
    return JSON.parse(localStorage.getItem(KEY_ACCOUNTS) ?? '[]') as Account[]
  } catch {
    return []
  }
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Account[]>(load)
  // Le profil actif est mémorisé pour la session du navigateur seulement : au prochain lancement,
  // on repasse par « Qui regarde ? » (et l'intro).
  const [currentId, setCurrentId] = useState<string | null>(() => sessionStorage.getItem(KEY_CURRENT))
  const [introPending, setIntroPending] = useState(false)

  const persist = (list: Account[]) => {
    localStorage.setItem(KEY_ACCOUNTS, JSON.stringify(list))
    setAccounts(list)
  }

  const current = accounts.find((a) => a.userId === currentId) ?? null
  const api = useMemo(() => new Api(current?.token ?? null, current?.userId ?? null), [current?.token, current?.userId])

  const switchTo = useCallback((userId: string | null) => {
    if (userId) sessionStorage.setItem(KEY_CURRENT, userId)
    else sessionStorage.removeItem(KEY_CURRENT)
    setCurrentId(userId)
  }, [])

  const addAccount = useCallback((auth: AuthResult) => {
    const acc: Account = {
      userId: auth.User.Id,
      name: auth.User.Name,
      token: auth.AccessToken,
      imageTag: auth.User.PrimaryImageTag,
      isAdmin: !!auth.User.Policy?.IsAdministrator,
    }
    const list = [...load().filter((a) => a.userId !== acc.userId), acc]
    persist(list)
    return acc
  }, [])

  const removeAccount = useCallback((userId: string) => {
    const acc = load().find((a) => a.userId === userId)
    if (acc) new Api(acc.token, acc.userId).logout().catch(() => {})
    persist(load().filter((a) => a.userId !== userId))
    if (sessionStorage.getItem(KEY_CURRENT) === userId) switchTo(null)
  }, [switchTo])

  const value: AuthState = { accounts, current, api, addAccount, switchTo, removeAccount, introPending, setIntroPending }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth hors de AuthProvider')
  return v
}

export function useApi() {
  return useAuth().api
}
