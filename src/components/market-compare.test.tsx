import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MarketCompare, type DisplayMarket } from './MarketCompare';

const itemsMeta = [
  { id: 'ikan', item_code: 'od-ikankembung', name_bm: 'Ikan Kembung', name_en: 'Ikan Kembung', unit: '1kg', category: 'ikan' },
  { id: 'ayam', item_code: 'od-ayamstandard', name_bm: 'Ayam Standard', name_en: 'Ayam Standard', unit: '1kg', category: 'ayam' },
];

function market(
  id: string,
  name: string,
  type: 'pasar_basah' | 'mart',
  prices: { ikan: number | null; ayam: number | null },
  distance_km: number | null,
): DisplayMarket {
  const items = (['ikan', 'ayam'] as const).map((item_id) => ({
    item_id,
    qty: 1,
    price_rm: prices[item_id],
    badge: prices[item_id] == null ? ('none' as const) : ('baseline' as const),
    source_month: '2026-11',
    tier: item_id === 'ikan' && id === 'B' ? ('spike' as const) : ('fair' as const),
    pct: item_id === 'ikan' && id === 'B' ? 30 : 0,
  }));
  const total = items.reduce((s, i) => s + (i.price_rm ?? 0), 0);
  return {
    id,
    premise_code: `PB0${id}`,
    name,
    market_type: type,
    market_subtype: null,
    lat: 3.15,
    lng: 101.69,
    address: '',
    district: 'WP KL',
    hours_json: {},
    basket_total_rm: Math.round(total * 100) / 100,
    estimated_count: 0,
    items,
    distance_km,
  };
}

// A: 17 + 8 = 25 ; B: 12 + 12 = 24 (cheapest) ; M: 20 + 10 = 30.
// Best split A + B = 12 + 8 = 20 -> saves RM 4.00 vs B.
const A = market('A', 'Pasar Alpha', 'pasar_basah', { ikan: 17, ayam: 8 }, 1.2);
const B = market('B', 'Pasar Beta', 'pasar_basah', { ikan: 12, ayam: 12 }, 4.56);
const M = market('M', 'Mart Gamma', 'mart', { ikan: 20, ayam: 10 }, null);

describe('MarketCompare', () => {
  it('shows distance on market cards and marks the cheapest even when sorted by distance', () => {
    render(<MarketCompare lang="en" markets={[A, B, M]} spotlight={null} itemsMeta={itemsMeta} />);
    expect(screen.getByText('1.2 km')).toBeTruthy();
    expect(screen.getByText('4.6 km')).toBeTruthy();
    const cards = screen.getAllByRole('listitem').filter((li) => li.closest('ol'));
    const alpha = cards.find((c) => within(c).queryByText('Pasar Alpha'))!;
    expect(within(alpha).getByText('RM 1.00 more')).toBeTruthy();
    expect(screen.getByLabelText('Cheapest')).toBeTruthy();
  });

  it('shows "No prices yet" instead of RM 0.00 for unpriced markets', () => {
    const empty = market('Z', 'Pasar Kosong', 'pasar_basah', { ikan: null, ayam: null }, 2);
    render(<MarketCompare lang="en" markets={[B, empty]} spotlight={null} itemsMeta={itemsMeta} />);
    expect(screen.getByText('No prices yet')).toBeTruthy();
    expect(screen.queryByText('RM 0.00')).toBeNull();
  });

  it('By Item view lists every market per item with the cheapest badge and Spike Shield', () => {
    render(<MarketCompare lang="en" markets={[A, B, M]} spotlight={null} itemsMeta={itemsMeta} />);
    fireEvent.click(screen.getByRole('button', { name: /View item price breakdown/ }));
    const byMarket = screen.getByRole('button', { name: /By market/ });
    expect(byMarket.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /By item/ }));
    expect(screen.getByRole('button', { name: /By item/ }).getAttribute('aria-pressed')).toBe('true');

    // Cheapest Ikan Kembung is at Pasar Beta (RM 12.00) and it carries a Spike badge.
    const ikanRow = screen.getByRole('heading', { level: 4, name: /Ikan Kembung/ }).parentElement!;
    const ikanCells = within(ikanRow).getAllByRole('listitem');
    expect(ikanCells).toHaveLength(3);
    expect(within(ikanCells[0]).getByText('Pasar Beta')).toBeTruthy();
    expect(within(ikanCells[0]).getByText('Cheapest')).toBeTruthy();
    expect(within(ikanCells[0]).getByText(/Spike \+30%/)).toBeTruthy();
    expect(within(ikanCells[1]).queryByText('Cheapest')).toBeNull();
  });

  it('Split-Trip Check recommends 2 markets when it saves >= RM 2', () => {
    render(<MarketCompare lang="ms" markets={[A, B, M]} spotlight={null} itemsMeta={itemsMeta} />);
    fireEvent.click(screen.getByRole('button', { name: /Lihat pecahan harga item/ }));
    fireEvent.click(screen.getByRole('button', { name: /Ikut barang/ }));
    expect(screen.getByText('Gabung 2 pasar boleh jimat lagi RM 4.00')).toBeTruthy();
    expect(screen.getByText('Beli di Pasar Alpha:')).toBeTruthy();
    expect(screen.getByText('Beli di Pasar Beta:')).toBeTruthy();
  });

  it('Split-Trip Check says one market is enough when savings are small', () => {
    // A2 = 24.50, B = 24.00; best split = 12 + 11.50 = 23.50 -> only RM 0.50 saved.
    const A2 = market('A', 'Pasar Alpha', 'pasar_basah', { ikan: 13, ayam: 11.5 }, 1);
    render(<MarketCompare lang="ms" markets={[A2, B]} spotlight={null} itemsMeta={itemsMeta} />);
    fireEvent.click(screen.getByRole('button', { name: /Lihat pecahan harga item/ }));
    fireEvent.click(screen.getByRole('button', { name: /Ikut barang/ }));
    expect(screen.getByText(/Beli di 1 pasar sudah paling jimat \(Pasar Beta\)/)).toBeTruthy();
  });

  it('renders the recomputed Local Trader Spotlight', () => {
    render(
      <MarketCompare
        lang="en"
        markets={[A, B, M]}
        spotlight={{ winner: B, mart: M, savingsRm: 6 }}
        itemsMeta={itemsMeta}
        hideSavingsBanner
      />,
    );
    expect(screen.getByText('Local Trader Spotlight')).toBeTruthy();
    expect(screen.getByText('Beats Mart Gamma (RM 30.00) by RM 6.00')).toBeTruthy();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(
      <MarketCompare lang="en" markets={[]} spotlight={null} itemsMeta={itemsMeta} />,
    );
    expect(container.innerHTML).toBe('');
  });
});
