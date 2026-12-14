import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getDeviceId, JellyfinClient } from './jellyfin';
import { getJSON, getSecret, setJSON, setSecret } from './storage';
import type { AuthResult, PublicSystemInfo } from './types';

export interface ServerInfo {
  url: string;
  id: string;
  name: string;
  version?: string;
}

/** Un profil enregistré sur cet appareil (= un compte Jellyfin). */
export interface Account {
  userId: string;
  name: string;
  imageTag?: string;
  isAdmin?: boolean;
  /** Teinte de l'avatar par défaut, stable pour un même profil. */
  hue: number;
}

interface Persisted {
  server: ServerInfo | null;
  accounts: Account[];
  activeUserId: string | null;
}

interface SessionValue {
  ready: boolean;
  deviceId: string;
  server: ServerInfo | null;
  accounts: Account[];
  account: Account | null;
  /** Client authentifié du profil actif (null si aucun profil n'est choisi). */
  client: JellyfinClient | null;
  /** Client anonyme du serveur (connexion, Quick Connect). */
  publicClient: JellyfinClient | null;
  setServer(url: string, info: PublicSystemInfo): Promise<void>;
  forgetServer(): Promise<void>;
  addAccount(auth: AuthResult): Promise<void>;
  switchAccount(userId: string): Promise<void>;
  /** Revient à l'écran « Qui regarde ? » sans déconnecter. */
  leaveProfile(): Promise<void>;
  removeAccount(userId: string): Promise<void>;
}

const KEY = 'adark.session';
const empty: Persisted = { server: null, accounts: [], activeUserId: null };
const SessionContext = createContext<SessionValue | null>(null);

const tokenKey = (serverId: string, userId: string) => `adark_token_${serverId}_${userId}`;

function hueFor(id: string): number {
  // Teintes choisies dans l'univers du logo (rose, framboise, corail, violet, prune).
  const palette = [338, 350, 8, 318, 290, 20];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [deviceId, setDeviceId] = useState('');
  const [state, setState] = useState<Persisted>(empty);
  const [token, setToken] = useState<string | null>(null);

  // Chargement initial
  useEffect(() => {
    (async () => {
      const [id, saved] = await Promise.all([getDeviceId(), getJSON<Persisted>(KEY, empty)]);
      setDeviceId(id);
      let activeToken: string | null = null;
      if (saved.server && saved.activeUserId) {
        activeToken = await getSecret(tokenKey(saved.server.id, saved.activeUserId));
      }
      setState(activeToken ? saved : { ...saved, activeUserId: null });
      setToken(activeToken);
      setReady(true);
    })();
  }, []);

  const persist = useCallback(async (next: Persisted) => {
    setState(next);
    await setJSON(KEY, next);
  }, []);

  const account = useMemo(
    () => state.accounts.find((a) => a.userId === state.activeUserId) ?? null,
    [state.accounts, state.activeUserId],
  );

  const leaveProfile = useCallback(async () => {
    queryClient.clear();
    setToken(null);
    await persist({ ...state, activeUserId: null });
  }, [persist, queryClient, state]);

  const removeAccount = useCallback(
    async (userId: string) => {
      if (!state.server) return;
      const key = tokenKey(state.server.id, userId);
      const t = await getSecret(key);
      if (t) {
        // Révoque la session côté serveur (best effort)
        new JellyfinClient({ serverUrl: state.server.url, token: t, deviceId }).logout().catch(() => {});
      }
      await setSecret(key, null);
      const accounts = state.accounts.filter((a) => a.userId !== userId);
      if (state.activeUserId === userId) {
        queryClient.clear();
        setToken(null);
      }
      await persist({ ...state, accounts, activeUserId: state.activeUserId === userId ? null : state.activeUserId });
    },
    [deviceId, persist, queryClient, state],
  );

  const client = useMemo(() => {
    if (!state.server || !account || !token) return null;
    return new JellyfinClient({
      serverUrl: state.server.url,
      token,
      userId: account.userId,
      deviceId,
      onUnauthorized: () => {
        // Jeton révoqué (mot de passe changé, appareil supprimé…) : retour aux profils.
        setToken(null);
        setState((s) => ({ ...s, activeUserId: null }));
      },
    });
  }, [state.server, account, token, deviceId]);

  const publicClient = useMemo(
    () => (state.server ? new JellyfinClient({ serverUrl: state.server.url, deviceId }) : null),
    [state.server, deviceId],
  );

  const value: SessionValue = {
    ready,
    deviceId,
    server: state.server,
    accounts: state.accounts,
    account,
    client,
    publicClient,
    async setServer(url, info) {
      const sameServer = state.server?.id === info.Id;
      await persist({
        server: { url, id: info.Id, name: info.ServerName, version: info.Version },
        accounts: sameServer ? state.accounts : [],
        activeUserId: sameServer ? state.activeUserId : null,
      });
    },
    async forgetServer() {
      if (state.server) {
        for (const a of state.accounts) await setSecret(tokenKey(state.server.id, a.userId), null);
      }
      queryClient.clear();
      setToken(null);
      await persist(empty);
    },
    async addAccount(auth) {
      if (!state.server) return;
      await setSecret(tokenKey(state.server.id, auth.User.Id), auth.AccessToken);
      const acc: Account = {
        userId: auth.User.Id,
        name: auth.User.Name,
        imageTag: auth.User.PrimaryImageTag,
        isAdmin: auth.User.Policy?.IsAdministrator,
        hue: hueFor(auth.User.Id),
      };
      const accounts = [...state.accounts.filter((a) => a.userId !== acc.userId), acc];
      queryClient.clear();
      setToken(auth.AccessToken);
      await persist({ ...state, accounts, activeUserId: acc.userId });
    },
    async switchAccount(userId) {
      if (!state.server) return;
      const t = await getSecret(tokenKey(state.server.id, userId));
      if (!t) {
        await removeAccount(userId);
        return;
      }
      queryClient.clear();
      setToken(t);
      await persist({ ...state, activeUserId: userId });
    },
    leaveProfile,
    removeAccount,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession hors de SessionProvider');
  return ctx;
}

/** Client authentifié ; à n'utiliser que dans les écrans protégés. */
export function useClient(): JellyfinClient {
  const { client } = useSession();
  if (!client) throw new Error('Aucun profil actif');
  return client;
}
