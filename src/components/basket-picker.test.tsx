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

  it('matches English keywords like "cooking oil" in search', () => {
    const onChange = vi.fn();
    render(
      <BasketPicker lang="en" basket={firstSix} allItems={CATALOG} onChange={onChange} />,
    );
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'cooking oil' } });
    const option = screen.getByRole('button', { name: /Minyak Masak Sawit/i });
    fireEvent.click(option);
    const oil = CATALOG.find((i) => i.item_code === 'od-minyaksawit')!;
    expect(onChange).toHaveBeenCalledWith([...firstSix, { item_id: oil.id, qty: 1 }]);
  });

  it('Add item button opens quick-add chips for 1-tap adding', () => {
    const onChange = vi.fn();
    render(
      <BasketPicker lang="en" basket={firstSix} allItems={CATALOG} onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /add item/i }));
    const chip = screen.getByRole('button', { name: /Minyak Masak Sawit/i });
    fireEvent.click(chip);
    const oil = CATALOG.find((i) => i.item_code === 'od-minyaksawit')!;
    expect(onChange).toHaveBeenCalledWith([...firstSix, { item_id: oil.id, qty: 1 }]);
  });

  it('auto-opens item picker when basket starts empty and supports optional starter fill', () => {
    const onChange = vi.fn();
    const onFillStarter = vi.fn();
    render(
      <BasketPicker
        lang="en"
        basket={[]}
        allItems={CATALOG}
        onChange={onChange}
        onFillStarter={onFillStarter}
      />,
    );
    // Category chips are immediately visible without clicking Add item first.
    const chip = screen.getByRole('button', { name: /Minyak Masak Sawit/i });
    fireEvent.click(chip);
    const oil = CATALOG.find((i) => i.item_code === 'od-minyaksawit')!;
    expect(onChange).toHaveBeenCalledWith([{ item_id: oil.id, qty: 1 }]);

    fireEvent.click(screen.getByRole('button', { name: /Fill 6 starter staples/i }));
    expect(onFillStarter).toHaveBeenCalledTimes(1);
  });
});
