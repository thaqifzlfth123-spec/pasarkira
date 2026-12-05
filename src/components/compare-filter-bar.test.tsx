import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CompareFilterBar } from './CompareFilterBar';
import { DEFAULT_COMPARE_FILTERS } from '@/lib/compare-filters';

function setup(filters = DEFAULT_COMPARE_FILTERS, lang: 'ms' | 'en' = 'en') {
  const onChange = vi.fn();
  const onReset = vi.fn();
  render(
    <CompareFilterBar
      lang={lang}
      filters={filters}
      onChange={onChange}
      onReset={onReset}
      shownCount={4}
      totalCount={12}
      originLabel="Bangsar"
    />,
  );
  return { onChange, onReset };
}

describe('CompareFilterBar', () => {
  it('renders scope, type and sort chips with pressed state', () => {
    setup();
    for (const name of [/Nearest 5/, /Within 10 km/, /Favourites/, /Open now/, /Wet Market/, /Mart/, /Cheapest/, /Nearest$/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: /Cheapest/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Within 10 km/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('emits the next filters on chip taps', () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Within 10 km/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_COMPARE_FILTERS, scope: 'within10' });
    fireEvent.click(screen.getByRole('button', { name: /Wet Market/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_COMPARE_FILTERS, type: 'pasar_basah' });
    fireEvent.click(screen.getByRole('button', { name: /^Nearest$/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_COMPARE_FILTERS, sort: 'nearest' });
  });

  it('shows the count and distance origin, and reset only when filters differ', () => {
    setup();
    expect(screen.getByText(/Showing 4 of 12 markets/)).toBeTruthy();
    expect(screen.getByText(/Distance from Bangsar/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reset filters/ })).toBeNull();
  });

  it('reset button calls onReset', () => {
    const { onReset } = setup({ scope: 'favourites', type: 'mart', sort: 'nearest' });
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/ }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('is fully translated in BM', () => {
    setup(DEFAULT_COMPARE_FILTERS, 'ms');
    expect(screen.getByRole('button', { name: /5 terdekat/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Termurah/ })).toBeTruthy();
    expect(screen.getByText(/Menunjukkan 4 daripada 12 pasar/)).toBeTruthy();
  });
});
