import { getClient } from './db';
import type { AuthUser } from './types';

/**
 * Extract and cryptographically verify a Supabase Auth bearer token on API routes.
 * Returns null immediately when no Authorization header is present so unauthenticated
 * guest calls and unit tests never touch Supabase Auth.
 */
export async function getAuthUserFromRequest(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get('authorization') ?? request.headers.get('Authorization');
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) return null;

  try {
    const { data, error } = await getClient().auth.getUser(token);
    if (error || !data?.user) return null;
    const u = data.user;
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      (typeof u.email === 'string' && u.email.split('@')[0]) ||
      'PasarKira User';
    const avatarUrl =
      (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
      (typeof meta.picture === 'string' && meta.picture.trim()) ||
      null;

    return {
      id: u.id,
      email: u.email ?? '',
      name,
      avatarUrl,
    };
  } catch {
    return null;
  }
}
