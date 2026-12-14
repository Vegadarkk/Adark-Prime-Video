import { useCallback, useEffect, useState } from 'react'
import type { DependencyList } from 'react'
import { ApiError } from '../api/client'
import { useAuth } from '../state/auth'

/** Charge une donnée asynchrone ; une session expirée renvoie vers « Qui regarde ? ». */
export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, deps: DependencyList) {
  const { current, removeAccount } = useAuth()
  const [state, setState] = useState<{ data: T | null; error: Error | null; loading: boolean }>({ data: null, error: null, loading: true })
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    setState((s) => ({ ...s, loading: true, error: null }))
    fn(ctrl.signal)
      .then((data) => { if (!ctrl.signal.aborted) setState({ data, error: null, loading: false }) })
      .catch((error: Error) => {
        if (ctrl.signal.aborted) return
        if (error instanceof ApiError && error.status === 401 && current) removeAccount(current.userId)
        setState({ data: null, error, loading: false })
      })
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { ...state, reload }
}
