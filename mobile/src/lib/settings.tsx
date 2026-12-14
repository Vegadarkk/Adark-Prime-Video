import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { getJSON, setJSON } from './storage';

export type Quality = 'auto' | '1080p' | '720p' | '480p';

export interface Settings {
  /** Joue l'intro animée Adark Prime Video au lancement. */
  introOnLaunch: boolean;
  /** Enchaîne automatiquement l'épisode suivant. */
  autoplayNext: boolean;
  /** Passe l'intro des épisodes sans demander (si le serveur l'a détectée). */
  autoSkipIntro: boolean;
  quality: Quality;
  subtitleSize: 'small' | 'medium' | 'large';
  haptics: boolean;
}

export const defaultSettings: Settings = {
  introOnLaunch: true,
  autoplayNext: true,
  autoSkipIntro: false,
  quality: 'auto',
  subtitleSize: 'medium',
  haptics: true,
};

export const QUALITY_BITRATE: Record<Quality, number> = {
  auto: 120_000_000,
  '1080p': 12_000_000,
  '720p': 5_000_000,
  '480p': 2_000_000,
};

export const QUALITY_LABEL: Record<Quality, string> = {
  auto: 'Automatique (meilleure qualité)',
  '1080p': 'Haute (1080p)',
  '720p': 'Standard (720p)',
  '480p': 'Économie de données (480p)',
};

const KEY = 'adark.settings';

interface SettingsValue {
  settings: Settings;
  loaded: boolean;
  update(patch: Partial<Settings>): void;
}

const Ctx = createContext<SettingsValue | null>(null);
let current: Settings = defaultSettings;

/** Lecture hors React (retour haptique, etc.). */
export const getSettings = () => current;

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getJSON<Settings>(KEY, defaultSettings).then((s) => {
      current = s;
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const update = (patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      current = next;
      setJSON(KEY, next);
      return next;
    });
  };

  return <Ctx.Provider value={{ settings, loaded, update }}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings hors de SettingsProvider');
  return ctx;
}
