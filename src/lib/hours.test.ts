import { describe, it, expect } from 'vitest';
import {
  getSchedule,
  openStatus,
  formatSchedule,
  formatOpenStatus,
  klClock,
} from './hours';

describe('market hours & schedules', () => {
  it('parses structured schedule slots and computes open/closing-soon/closed in KL time', () => {
    const market = {
      market_type: 'pasar_basah',
      hours_json: {
        schedule: [{ days: [2, 3, 4, 5, 6, 0], open: '06:00', close: '12:00' }],
      },
    };
    const sched = getSchedule(market);
    expect(sched.typical).toBe(false);

    // Thursday 2026-12-03 08:30 KL (+08:00) -> open
    const morning = new Date('2026-12-03T08:30:00+08:00');
    expect(klClock(morning)).toEqual({ day: 4, minutes: 510 });
    const stMorning = openStatus(sched, morning);
    expect(stMorning.open).toBe(true);
    expect(stMorning.closingSoon).toBe(false);
    expect(formatOpenStatus(stMorning, 'ms')).toContain('Buka sekarang');

    // Thursday 11:30 KL -> closing soon
    const late = new Date('2026-12-03T11:30:00+08:00');
    const stLate = openStatus(sched, late);
    expect(stLate.open).toBe(true);
    expect(stLate.closingSoon).toBe(true);

    // Monday 09:00 KL (closed day) -> opens tomorrow (Tue)
    const monday = new Date('2026-11-30T09:00:00+08:00');
    const stMon = openStatus(sched, monday);
    expect(stMon.open).toBe(false);
    expect(stMon.opensInDays).toBe(1);
    expect(formatOpenStatus(stMon, 'en')).toContain('opens tomorrow');
  });

  it('parses legacy hours_json strings and 24-hour markets', () => {
    const m24 = getSchedule({ hours_json: { daily: 'Open 24 hours' } });
    expect(openStatus(m24, new Date('2026-12-03T03:00:00+08:00')).is24h).toBe(true);
    expect(formatSchedule(m24, 'ms')).toBe('Buka 24 jam');
    expect(formatSchedule(m24, 'en')).toBe('Open 24 hours');

    const mLegacy = getSchedule({ hours_json: { tue_sun: '6:00 AM - 2:00 PM' } });
    expect(mLegacy.typical).toBe(false);
    expect(formatSchedule(mLegacy, 'ms')).toContain('Sel–Ahd');
    expect(formatSchedule(mLegacy, 'en')).toContain('Tue–Sun');
  });
});
