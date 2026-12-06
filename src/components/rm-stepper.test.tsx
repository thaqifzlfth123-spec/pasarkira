import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RmStepper } from './RmStepper';

describe('RmStepper', () => {
  it('increments and decrements by the step, firing onChange per press', () => {
    const onChange = vi.fn();
    render(<RmStepper lang="en" initialRm={12} step={0.5} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /\+ RM 0\.50/i }));
    expect(onChange).toHaveBeenLastCalledWith(12.5);
    fireEvent.click(screen.getByRole('button', { name: /− RM 0\.50|- RM 0\.50/i }));
    expect(onChange).toHaveBeenLastCalledWith(11.5);
  });

  it('never goes below the RM 0.10 floor', () => {
    const onChange = vi.fn();
    render(<RmStepper lang="en" initialRm={0.5} step={0.5} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /− RM 0\.50|- RM 0\.50/i }));
    expect(onChange).toHaveBeenLastCalledWith(0.1);
  });

  it('shows the value with tabular numerals', () => {
    render(<RmStepper lang="en" initialRm={12} step={0.5} onChange={vi.fn()} />);
    const out = screen.getByText('RM 12.00');
    expect(out.className).toContain('rm-nums');
  });

  it('exposes accessible names on the +/- buttons', () => {
    render(<RmStepper lang="en" initialRm={12} step={0.5} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /\+ RM 0\.50/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /− RM 0\.50|- RM 0\.50/i })).toBeTruthy();
  });
});
