import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockReplace = vi.fn();
const mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => mockSearchParams,
}));

const mockUseAuth = vi.fn();
vi.mock('@/components/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}));

import WelcomePage from './page';

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem('pasarkira_lang', 'en');
});

describe('/welcome standalone entry page', () => {
  it('lets a visitor choose Continue as guest and enters the real home page', () => {
    const enterAsGuest = vi.fn();
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      configured: true,
      signInWithGoogle: vi.fn().mockResolvedValue({}),
      enterAsGuest,
      signOut: vi.fn(),
    });

    render(<WelcomePage />);
    const guestBtn = screen.getByRole('button', { name: /continue as guest/i });
    fireEvent.click(guestBtn);

    expect(enterAsGuest).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('triggers real Google OAuth targeting the real home page', async () => {
    const signInWithGoogle = vi.fn().mockResolvedValue({});
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      configured: true,
      signInWithGoogle,
      enterAsGuest: vi.fn(),
      signOut: vi.fn(),
    });

    render(<WelcomePage />);
    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));

    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalledWith('/'));
  });

  it('shows a clear alert only when Google sign-in is clicked before env vars are set', async () => {
    const signInWithGoogle = vi.fn().mockResolvedValue({ error: 'not_configured' });
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      configured: false,
      signInWithGoogle,
      enterAsGuest: vi.fn(),
      signOut: vi.fn(),
    });

    render(<WelcomePage />);
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    });
  });

  it('lets a signed-in Google user enter directly or switch account', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({
      user: {
        id: 'u-1',
        name: 'Aina Rahman',
        email: 'aina@gmail.com',
        avatarUrl: null,
      },
      loading: false,
      configured: true,
      signInWithGoogle: vi.fn(),
      enterAsGuest: vi.fn(),
      signOut,
    });

    render(<WelcomePage />);
    expect(screen.getByText('Aina Rahman')).toBeTruthy();
    expect(screen.getByText('aina@gmail.com')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /continue to pasarkira/i }));
    expect(mockReplace).toHaveBeenCalledWith('/');

    fireEvent.click(screen.getByRole('button', { name: /switch account/i }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });
});
