import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AuthUser } from './types';

let browserClient: SupabaseClient | null = null;

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

/**
 * Browser-only Supabase client configured for PKCE Google OAuth.
 * Returns null if NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY
 * is not configured so guest mode keeps working seamlessly.
 */
export function getBrowserSupabase(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  browserClient = createClient(url, anonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'pasarkira_supabase_auth',
    },
  });
  return browserClient;
}

export function mapSupabaseUser(user: User | null | undefined): AuthUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const nameRaw =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof user.email === 'string' && user.email.split('@')[0]) ||
    'PasarKira User';
  const avatarRaw =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;

  return {
    id: user.id,
    email: user.email ?? '',
    name: nameRaw,
    avatarUrl: avatarRaw,
  };
}

const AUTH_NEXT_KEY = 'pasarkira_auth_next';

/** Ensure OAuth return targets stay strictly on this origin. */
export function sanitizeNextPath(raw: string | null | undefined, fallback = '/me'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

/** Remember where to return after OAuth without putting query params on redirectTo. */
export function saveAuthNextPath(path: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(AUTH_NEXT_KEY, sanitizeNextPath(path, '/'));
  } catch {
    // ignore storage failure
  }
}

export function consumeAuthNextPath(fallback = '/'): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = sessionStorage.getItem(AUTH_NEXT_KEY);
    sessionStorage.removeItem(AUTH_NEXT_KEY);
    return sanitizeNextPath(stored, fallback);
  } catch {
    return fallback;
  }
}
