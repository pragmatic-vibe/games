'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { sfx } from '@/lib/sound';
import { loadMuted, saveMuted } from '@/lib/storage';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
}

const SoundContext = createContext<SoundContextValue>({ muted: false, toggleMute: () => {} });

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMutedState] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = loadMuted();
    setMutedState(stored);
    sfx.setMuted(stored);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    sfx.setMuted(muted);
    saveMuted(muted);
  }, [muted, hydrated]);

  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMutedState(next);
    sfx.setMuted(next);
    saveMuted(next);
    if (!next) {
      sfx.unlock();
      sfx.click();
    }
  }, [muted]);

  const value = useMemo(() => ({ muted, toggleMute }), [muted, toggleMute]);

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
