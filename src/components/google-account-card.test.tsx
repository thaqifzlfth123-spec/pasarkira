import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockUseAuth = vi.fn();
vi.mock('@/components/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}));

import { GoogleAccountCard } from './GoogleAccountCard';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GoogleAccountCard', () => {
  it('renders Continue with Google button for guests and triggers OAuth sign-in', async () => {
    const signInWithGoogle = vi.fn().mockResolvedValue({});
    mockUseAuth.mockReturnValue({
      user: null,
      accessToken: null,
      loading: false,
      configured: true,
      syncStatus: 'idle',
      signInWithGoogle,
      signOut: vi.fn(),
      syncNow: vi.fn(),
    });

    render(<GoogleAccountCard lang="en" nextPath="/me" />);
    const btn = screen.getByRole('button', { name: /continue with google/i });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalledWith('/me'));
  });

  it('shows setup notice when public Supabase env vars are missing', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      accessToken: null,
      loading: false,
      configured: false,
      syncStatus: 'idle',
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      syncNow: vi.fn(),
    });

    render(<GoogleAccountCard lang="en" />);
    const btn = screen.getByRole('button', { name: /continue with google/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByRole('note').textContent).toMatch(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it('renders signed-in Google profile with sync and sign-out controls', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    const syncNow = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({
      user: {
        id: 'u1',
        name: 'Siti Nur',
        email: 'siti@gmail.com',
        avatarUrl: 'https://lh3.googleusercontent.com/a/avatar',
      },
      accessToken: 'jwt',
      loading: false,
      configured: true,
      syncStatus: 'synced',
      signInWithGoogle: vi.fn(),
      signOut,
      syncNow,
    });

    render(<GoogleAccountCard lang="en" />);
    expect(screen.getByText('Siti Nur')).toBeTruthy();
    expect(screen.getByText('siti@gmail.com')).toBeTruthy();
    expect(screen.getByText('Google connected')).toBeTruthy();
    expect(screen.getByText('Synced')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /sync now/i }));
    await waitFor(() => expect(syncNow).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
  });
});
