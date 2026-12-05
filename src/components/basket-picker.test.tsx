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

describe('BasketPicker presets', () => {
  const idOf = (code: string) => CATALOG.find((i) => i.item_code === code)!.id;

  it('shows the 2 Malaysian presets on an empty basket and fills in 1 tap', () => {
    const onChange = vi.fn();
    render(<BasketPicker lang="ms" basket={[]} allItems={CATALOG} onChange={onChange} />);
    expect(screen.getByRole('button', { name: /Mingguan Keluarga/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Masak Lemak/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Bujang \/ Jimat/ }));
    const next = onChange.mock.calls[0][0] as Array<{ item_id: string; qty: number }>;
    expect(next).toHaveLength(7);
    expect(next[0]).toEqual({ item_id: idOf('od-pahaayam'), qty: 1 });
  });

  it('asks before changing a non-empty basket and supports merge', () => {
    const onChange = vi.fn();
    const basket = [{ item_id: idOf('od-ikansiakap'), qty: 2 }];
    render(<BasketPicker lang="en" basket={basket} allItems={CATALOG} onChange={onChange} />);
    // Presets sit behind a compact toggle when the basket has items.
    expect(screen.queryByRole('button', { name: /Family Weekly/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Quick basket presets/ }));
    fireEvent.click(screen.getByRole('button', { name: /Family Weekly/ }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/Use the "Family Weekly" basket\?/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add to basket/ }));
    const merged = onChange.mock.calls[0][0] as Array<{ item_id: string; qty: number }>;
    expect(merged[0]).toEqual({ item_id: idOf('od-ikansiakap'), qty: 2 });
    expect(merged).toHaveLength(10);
  });

  it('replace swaps the basket for the preset; cancel leaves it untouched', () => {
    const onChange = vi.fn();
    const basket = [{ item_id: idOf('od-ikansiakap'), qty: 2 }];
    render(<BasketPicker lang="en" basket={basket} allItems={CATALOG} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Quick basket presets/ }));
    fireEvent.click(screen.getByRole('button', { name: /Budget Solo/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/ }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText(/Use the/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Budget Solo/ }));
    fireEvent.click(screen.getByRole('button', { name: /Replace basket/ }));
    const replaced = onChange.mock.calls[0][0] as Array<{ item_id: string; qty: number }>;
    expect(replaced).toHaveLength(7);
    expect(replaced.some((e) => e.item_id === idOf('od-ikansiakap'))).toBe(false);
  });

  it('hides presets whose items are missing from the DB', () => {
    const onlyFish = CATALOG.filter((i) => i.category === 'ikan');
    render(<BasketPicker lang="en" basket={[]} allItems={onlyFish} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Family Weekly/ })).toBeTruthy(); // has ikan kembung
    expect(screen.queryByRole('button', { name: /Budget Solo/ })).toBeNull();
  });
});
