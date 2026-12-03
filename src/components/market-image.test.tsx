import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MarketImage } from './MarketImage';

function img(): HTMLImageElement {
  return document.querySelector('img') as HTMLImageElement;
}

function expectSrcEndsWith(suffix: string) {
  expect(img().getAttribute('src')).toBeTruthy();
  expect(img().getAttribute('src')?.endsWith(suffix)).toBe(true);
}

describe('MarketImage', () => {
  it('renders per-market image and updates when market prop changes', () => {
    const { rerender } = render(
      <MarketImage market={{ premise_code: 'PB01', market_type: 'pasar_basah', market_subtype: null }} />,
    );
    expectSrcEndsWith('/markets/PB01.jpg');

    rerender(
      <MarketImage market={{ premise_code: 'MT01', market_type: 'mart', market_subtype: null }} />,
    );
    expectSrcEndsWith('/markets/MT01.svg');
  });

  it('swaps to the subtype/type fallback when the image fails to load', () => {
    render(
      <MarketImage market={{ premise_code: 'PB01', market_type: 'pasar_basah', market_subtype: 'pasar_malam' }} />,
    );
    expectSrcEndsWith('/markets/PB01.jpg');
    fireEvent.error(img());
    expectSrcEndsWith('/markets/_type-pasar_malam.svg');
  });

  it('resets the fallback when switching to another market', () => {
    const { rerender } = render(
      <MarketImage market={{ premise_code: 'PB01', market_type: 'pasar_basah', market_subtype: null }} />,
    );
    fireEvent.error(img());
    expectSrcEndsWith('/markets/_type-pasar_basah.svg');

    rerender(
      <MarketImage market={{ premise_code: 'PB02', market_type: 'pasar_basah', market_subtype: null }} />,
    );
    expectSrcEndsWith('/markets/PB02.jpg');
  });

  it('is decorative when alt is omitted and accessible when alt is provided', () => {
    const { rerender } = render(
      <MarketImage market={{ premise_code: 'PB01', market_type: 'pasar_basah' }} />,
    );
    expect(img().getAttribute('alt')).toBe('');
    expect(img().getAttribute('aria-hidden')).toBe('true');

    rerender(
      <MarketImage
        market={{ premise_code: 'PB01', market_type: 'pasar_basah' }}
        variant="banner"
        alt="Gambar Pasar Chow Kit"
      />,
    );
    expect(img().getAttribute('alt')).toBe('Gambar Pasar Chow Kit');
    expect(img().getAttribute('aria-hidden')).toBeNull();
  });
});
