import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TripBudgetBar } from './TripBudgetBar';

describe('TripBudgetBar', () => {
  it('prompts for an optional budget and sets one via quick chips', () => {
    const onBudgetChange = vi.fn();
    render(
      <TripBudgetBar lang="en" budget={null} onBudgetChange={onBudgetChange} total={42} marketName="Pasar Chow Kit" />,
    );
    expect(screen.getByText(/Set a budget/)).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /RM 80/ }));
    expect(onBudgetChange).toHaveBeenCalledWith(80);
  });

  it('shows under-budget text in BM with a progress bar', () => {
    render(
      <TripBudgetBar lang="ms" budget={80} onBudgetChange={vi.fn()} total={71.6} marketName="Pasar Chow Kit" />,
    );
    expect(screen.getByText('RM 8.40 di bawah bajet di Pasar Chow Kit')).toBeTruthy();
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('90');
    expect(screen.getByRole('button', { name: /RM 80/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows over-budget text in words, not colour alone', () => {
    render(
      <TripBudgetBar lang="ms" budget={100} onBudgetChange={vi.fn()} total={106.2} marketName="Pasar X" />,
    );
    expect(screen.getByText('RM 6.20 melebihi bajet di Pasar X')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('accepts a custom amount and rejects invalid input', () => {
    const onBudgetChange = vi.fn();
    render(
      <TripBudgetBar lang="en" budget={null} onBudgetChange={onBudgetChange} total={42} marketName="Pasar X" />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Custom/ }));
    const input = screen.getByLabelText(/Custom budget/);
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(screen.getByRole('alert').textContent).toMatch(/between RM 1 and RM 9999/);
    expect(onBudgetChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '65.50' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(onBudgetChange).toHaveBeenCalledWith(65.5);
  });

  it('clears the budget', () => {
    const onBudgetChange = vi.fn();
    render(
      <TripBudgetBar lang="en" budget={50} onBudgetChange={onBudgetChange} total={42} marketName="Pasar X" />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Clear budget/ }));
    expect(onBudgetChange).toHaveBeenCalledWith(null);
  });
});
