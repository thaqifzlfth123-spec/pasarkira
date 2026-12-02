import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ItemIcon } from './ItemIcon';

function img(): HTMLImageElement {
  // alt="" makes the img role "presentation" and aria-hidden removes it
  // from the a11y tree, so query the DOM directly.
  return document.querySelector('img') as HTMLImageElement;
}

function expectSrcEndsWith(suffix: string) {
  expect(img().getAttribute('src')).toBeTruthy();
  expect(img().getAttribute('src')?.endsWith(suffix)).toBe(true);
}

describe('ItemIcon', () => {
  it('updates the icon when the item prop changes', () => {
    const { rerender } = render(
      <ItemIcon item={{ item_code: 'od-kangkung', category: 'sayur' }} />,
    );
    expectSrcEndsWith('/items/od-kangkung.svg');
    rerender(<ItemIcon item={{ item_code: 'od-tomato', category: 'sayur' }} />);
    expectSrcEndsWith('/items/od-tomato.svg');
  });

  it('swaps to the category fallback when the image fails to load', () => {
    render(<ItemIcon item={{ item_code: 'od-kangkung', category: 'sayur' }} />);
    fireEvent.error(img());
    expectSrcEndsWith('/items/_category-sayur.svg');
  });

  it('does not keep the fallback for the next item', () => {
    const { rerender } = render(
      <ItemIcon item={{ item_code: 'od-kangkung', category: 'sayur' }} />,
    );
    fireEvent.error(img());
    rerender(<ItemIcon item={{ item_code: 'od-tomato', category: 'sayur' }} />);
    expectSrcEndsWith('/items/od-tomato.svg');
  });

  it('is decorative with default size 32', () => {
    render(<ItemIcon item={{ item_code: 'od-kangkung', category: 'sayur' }} />);
    const el = img();
    expect(el.getAttribute('alt')).toBe('');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('width')).toBe('32');
    expect(el.getAttribute('height')).toBe('32');
  });
});
