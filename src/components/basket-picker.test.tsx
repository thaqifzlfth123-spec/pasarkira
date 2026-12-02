import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BasketPicker } from './BasketPicker';
import { CATALOG } from '@/lib/catalog';

const firstSix = CATALOG.slice(0, 6).map((i) => ({ item_id: i.id, qty: 1 }));

describe('BasketPicker', () => {
  it('renders the 6 default staples on first visit', () => {
    render(
      <BasketPicker
        lang="ms"
        basket={firstSix}
        allItems={CATALOG}
        onChange={vi.fn()}
      />,
    );
    for (const item of CATALOG.slice(0, 6)) {
      expect(screen.getByText(item.name_bm)).toBeTruthy();
    }
  });

  it('+ button increases qty via onChange', () => {
    const onChange = vi.fn();
    render(
      <BasketPicker lang="ms" basket={firstSix} allItems={CATALOG} onChange={onChange} />,
    );
    const plus = screen.getAllByRole('button', { name: /\+/ })[0];
    fireEvent.click(plus);
    expect(onChange).toHaveBeenCalledWith([
      ...firstSix.slice(0, 0),
      { item_id: firstSix[0].item_id, qty: 2 },
      ...firstSix.slice(1),
    ]);
  });

  it('- button at qty 1 removes the item', () => {
    const onChange = vi.fn();
    render(
      <BasketPicker lang="ms" basket={firstSix} allItems={CATALOG} onChange={onChange} />,
    );
    const minus = screen.getAllByRole('button', { name: /−|-/ })[0];
    fireEvent.click(minus);
    expect(onChange).toHaveBeenCalledWith(firstSix.slice(1));
  });

  it('searchable add-item appends a new staple', () => {
    const onChange = vi.fn();
    const basket = CATALOG.slice(0, 2).map((i) => ({ item_id: i.id, qty: 1 }));
    render(
      <BasketPicker lang="en" basket={basket} allItems={CATALOG} onChange={onChange} />,
    );
    // Type a query matching the sixth catalog item (not yet in basket).
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: CATALOG[5].name_en } });
    // The results listbox offers add buttons for matching items.
    const option = screen.getByRole('button', { name: new RegExp(CATALOG[5].name_en, 'i') });
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith([...basket, { item_id: CATALOG[5].id, qty: 1 }]);
  });

  it('quantity controls expose accessible names', () => {
    render(
      <BasketPicker lang="ms" basket={firstSix} allItems={CATALOG} onChange={vi.fn()} />,
    );
    expect(screen.getAllByRole('button', { name: /kuantiti/i }).length).toBeGreaterThan(0);
  });
});
