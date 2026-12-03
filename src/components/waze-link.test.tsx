import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WazeLink } from './WazeLink';

describe('WazeLink', () => {
  it('renders an external Waze navigation link in BM and EN', () => {
    const market = {
      name: 'Pasar Chow Kit',
      lat: 3.1528,
      lng: 101.6893,
      address: 'Jalan Raja Laut',
      district: 'WP KL',
    };
    const { rerender } = render(<WazeLink market={market} lang="ms" />);
    const linkMs = screen.getByRole('link', { name: 'Arah Waze ke Pasar Chow Kit' });
    expect(linkMs.getAttribute('href')).toBe('https://waze.com/ul?ll=3.1528,101.6893&navigate=yes');
    expect(linkMs.getAttribute('target')).toBe('_blank');
    expect(linkMs.getAttribute('rel')).toBe('noopener noreferrer');
    expect(linkMs.textContent).toContain('Buka di Waze');

    rerender(<WazeLink market={market} lang="en" variant="button" />);
    const linkEn = screen.getByRole('link', { name: 'Waze directions to Pasar Chow Kit' });
    expect(linkEn.textContent).toContain('Open in Waze');
  });

  it('uses query fallback when coordinates are missing', () => {
    render(
      <WazeLink
        market={{ name: 'Pasar Sentul', lat: null, lng: null, address: 'Jalan Sentul', district: 'WP KL' }}
        lang="en"
      />,
    );
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe(
      'https://waze.com/ul?q=Pasar%20Sentul%2C%20Jalan%20Sentul%2C%20WP%20KL&navigate=yes',
    );
  });

  it('renders nothing when neither coordinates nor query text exist', () => {
    const { container } = render(
      <WazeLink market={{ lat: null, lng: null, name: '', address: '', district: '' }} lang="ms" />,
    );
    expect(container.firstChild).toBeNull();
  });
});
