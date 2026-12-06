import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { loadFavourites } from '@/lib/favourites';

const mockUseAuth = vi.fn();
vi.mock('@/components/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}));

import { FavouriteButton } from './FavouriteButton';

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('FavouriteButton sign-in gate', () => {
  it('opens a sign-in dialog and does not save favourites for guest users', () => {
    mockUseAuth.mockReturnValue({ user: null });
    render(<FavouriteButton marketId="m1" lang="en" />);

    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Sign in with Google/i })).toBeTruthy();
    expect(loadFavourites()).toEqual([]);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('toggles favourites normally when signed in', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'u1', email: 'a@gmail.com', name: 'Ali', avatarUrl: null },
    });
    render(<FavouriteButton marketId="m1" lang="en" />);

    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadFavourites()).toEqual(['m1']);
  });
});
