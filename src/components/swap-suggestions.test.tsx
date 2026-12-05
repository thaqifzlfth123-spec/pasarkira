import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SwapSuggestions } from './SwapSuggestions';
import type { SwapSuggestion } from '@/lib/smart-swaps';

const siakap = {
  id: 'i-siakap',
  item_code: 'od-ikansiakap',
  name_bm: 'Ikan Siakap',
  name_en: 'Ikan Siakap',
  category: 'ikan',
  unit: '1kg',
  price_rm: 24,
  tier: 'spike' as const,
  pct: 28,
};
const kembung = { ...siakap, id: 'i-kembung', item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', price_rm: 17.5, tier: 'fair' as const, pct: 2 };

const suggestion: SwapSuggestion = {
  from: siakap,
  to: kembung,
  qty: 1,
  tier: 'spike',
  pct: 28,
  savingsRm: 6.5,
};

describe('SwapSuggestions', () => {
  it('renders nothing without suggestions', () => {
    const { container } = render(
      <SwapSuggestions lang="ms" marketName="Pasar X" suggestions={[]} onSwap={vi.fn()} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('shows the bilingual tip with Spike badge and swaps on tap', () => {
    const onSwap = vi.fn();
    render(<SwapSuggestions lang="ms" marketName="Pasar X" suggestions={[suggestion]} onSwap={onSwap} />);
    expect(
      screen.getByText('Ikan Siakap sedang naik (+28%). Tukar ke Ikan Kembung untuk jimat ~RM 6.50'),
    ).toBeTruthy();
    expect(screen.getByText(/Lonjakan \+28%/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tukar Ikan Siakap kepada Ikan Kembung' }));
    expect(onSwap).toHaveBeenCalledWith('i-siakap', 'i-kembung');
  });

  it('uses English copy', () => {
    render(<SwapSuggestions lang="en" marketName="Pasar X" suggestions={[suggestion]} onSwap={vi.fn()} />);
    expect(screen.getByText(/Ikan Siakap is up \(\+28%\)\. Switch to Ikan Kembung to save ~RM 6\.50/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Swap Ikan Siakap for Ikan Kembung/ })).toBeTruthy();
  });
});
