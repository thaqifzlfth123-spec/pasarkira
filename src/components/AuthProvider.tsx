'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  getBrowserSupabase,
  isGoogleAuthConfigured,
  mapSupabaseUser,
  sanitizeNextPath,
  saveAuthNextPath,
} from '@/lib/supabase-browser';
import {
  SYNC_DIRTY_EVENT,
  loadBasket,
  loadLang,
  loadTextScale,
  saveBasket,
  saveLang,
  saveTextScale,
  type BasketEntry,
  type TextScale,
} from '@/lib/basket-store';
import { loadFavourites, setFavourites } from '@/lib/favourites';
import { loadBasketHistory, saveBasketHistory } from '@/lib/basket-history';
import { clientHash } from '@/lib/client-hash';
import type { AuthUser, BasketHistoryEntry, Lang } from '@/lib/types';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

const GUEST_ENTRY_KEY = 'pasarkira_entry_guest';

function readGuestMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(GUEST_ENTRY_KEY) === '1';
  } catch {
    return false;
  }
}

interface SyncResponse {
  favourites: string[];
  basket: BasketEntry[];
  basketHistory?: BasketHistoryEntry[];
  lang: Lang;
  textScale: TextScale;
  updatedAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  entryReady: boolean;
  guestMode: boolean;
  configured: boolean;
  syncStatus: SyncStatus;
  signInWithGoogle: (nextPath?: string) => Promise<{ error?: string }>;
  enterAsGuest: () => void;
  resetEntryChoice: () => void;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  accessToken: null,
  loading: false,
  entryReady: false,
  guestMode: false,
  configured: false,
  syncStatus: 'idle',
  signInWithGoogle: async () => ({ error: 'not_configured' }),
  enterAsGuest: () => {},
  resetEntryChoice: () => {},
  signOut: async () => {},
  syncNow: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isGoogleAuthConfigured();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const [entryReady, setEntryReady] = useState<boolean>(false);
  const [guestMode, setGuestMode] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const accessTokenRef = useRef<string | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSync = useCallback(async (mode: 'merge' | 'replace', tokenOverride?: string | null) => {
    const token = tokenOverride ?? accessTokenRef.current;
    if (!token) return;

    setSyncStatus('syncing');
    try {
      const res = await fetch('/api/account/sync', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode,
          favourites: loadFavourites(),
          basket: loadBasket(),
          basketHistory: loadBasketHistory(),
          lang: loadLang(),
          textScale: loadTextScale(),
          clientHash: clientHash(),
        }),
      });

      if (!res.ok) {
        setSyncStatus('error');
        return;
      }

      const data = (await res.json()) as SyncResponse;
      if (mode === 'merge') {
        setFavourites(data.favourites ?? [], 'remote');
        saveBasket(data.basket ?? [], 'remote');
        if (Array.isArray(data.basketHistory)) {
          saveBasketHistory(data.basketHistory, 'remote');
        }
        if (data.lang === 'ms' || data.lang === 'en') {
          saveLang(data.lang, 'remote');
        }
        if (data.textScale === 'normal' || data.textScale === 'large') {
          saveTextScale(data.textScale, 'remote');
        }
      }
      setSyncStatus('synced');
    } catch {
      setSyncStatus('error');
    }
  }, []);

  const applySession = useCallback(
    (session: Session | null) => {
      const nextUser = mapSupabaseUser(session?.user);
      const nextToken = session?.access_token ?? null;
      accessTokenRef.current = nextToken;
      setUser(nextUser);
      setAccessToken(nextToken);
      setLoading(false);

      if (nextUser && nextToken) {
        if (syncedUserIdRef.current !== nextUser.id) {
          syncedUserIdRef.current = nextUser.id;
          void runSync('merge', nextToken);
        }
      } else {
        syncedUserIdRef.current = null;
        setSyncStatus('idle');
      }
    },
    [runSync],
  );

  useEffect(() => {
    setGuestMode(readGuestMode());
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setLoading(false);
      setEntryReady(true);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          applySession(data.session ?? null);
          setEntryReady(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setLoading(false);
          setEntryReady(true);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        applySession(session);
        setEntryReady(true);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applySession]);

  // Debounced cloud push whenever local favourites, basket, language, or text scale change.
  useEffect(() => {
    if (!user || !accessToken) return;

    const onDirty = () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        void runSync('replace');
      }, 600);
    };

    window.addEventListener(SYNC_DIRTY_EVENT, onDirty);
    return () => {
      window.removeEventListener(SYNC_DIRTY_EVENT, onDirty);
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [user, accessToken, runSync]);

  const enterAsGuest = useCallback(() => {
    try {
      sessionStorage.setItem(GUEST_ENTRY_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setGuestMode(true);
  }, []);

  const resetEntryChoice = useCallback(() => {
    try {
      sessionStorage.removeItem(GUEST_ENTRY_KEY);
    } catch {
      // ignore storage failure
    }
    setGuestMode(false);
  }, []);

  const signInWithGoogle = useCallback(async (nextPath?: string) => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      return { error: 'not_configured' };
    }
    const safeNext = sanitizeNextPath(nextPath ?? '/', '/');
    saveAuthNextPath(safeNext);
    // Keep redirectTo free of query strings so exact-match allowlists in
    // Supabase URL Configuration always match cleanly.
    const redirectTo = `${window.location.origin}/auth/callback`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      return { error: error.message };
    }
    return {};
  }, []);

  const signOut = useCallback(async () => {
    resetEntryChoice();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    await supabase.auth.signOut();
    // Clear account-gated local caches so guest sessions never see signed-out user data.
    setFavourites([], 'remote');
    saveBasketHistory([], 'remote');
    accessTokenRef.current = null;
    syncedUserIdRef.current = null;
    setUser(null);
    setAccessToken(null);
    setSyncStatus('idle');
  }, [resetEntryChoice]);

  const syncNow = useCallback(async () => {
    await runSync('merge');
  }, [runSync]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      loading,
      entryReady,
      guestMode,
      configured,
      syncStatus,
      signInWithGoogle,
      enterAsGuest,
      resetEntryChoice,
      signOut,
      syncNow,
    }),
    [
      user,
      accessToken,
      loading,
      entryReady,
      guestMode,
      configured,
      syncStatus,
      signInWithGoogle,
      enterAsGuest,
      resetEntryChoice,
      signOut,
      syncNow,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
