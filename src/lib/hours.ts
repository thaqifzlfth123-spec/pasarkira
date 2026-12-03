import type { Lang } from './types';

/**
 * Market opening hours.
 *
 * Preferred DB shape (markets.hours_json):
 *   { "schedule": [ { "days": [2,3,4,5,6,0], "open": "06:00", "close": "12:00" } ] }
 * days: 0 = Sunday ... 6 = Saturday. close may be "24:00", or earlier than
 * open for overnight markets (e.g. pasar malam 18:00 - 01:00).
 *
 * Legacy shapes ({ "daily": "6:00 AM - 7:00 PM" }, { "tue_sun": "..." },
 * { "daily": "Open 24 hours" }) are still parsed so older rows keep working.
 * Markets without hours fall back to a typical schedule for their type,
 * flagged `typical: true` so the UI can say "usually".
 */

export interface HoursSlot {
  days: number[];
  open: string;
  close: string;
}

export interface MarketSchedule {
  slots: HoursSlot[];
  typical: boolean;
}

export interface HoursSubject {
  hours_json?: Record<string, unknown> | null;
  market_type?: string | null;
  market_subtype?: string | null;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

const LEGACY_DAY_KEYS: Record<string, number[]> = {
  daily: ALL_DAYS,
  everyday: ALL_DAYS,
  sun: [0],
  mon: [1],
  tue: [2],
  wed: [3],
  thu: [4],
  fri: [5],
  sat: [6],
  tue_sun: [2, 3, 4, 5, 6, 0],
  mon_sat: [1, 2, 3, 4, 5, 6],
  mon_fri: [1, 2, 3, 4, 5],
  weekdays: [1, 2, 3, 4, 5],
  sat_sun: [6, 0],
  weekend: [6, 0],
};

const HHMM = /^([01]?\d|2[0-4]):([0-5]\d)$/;

function isHhmm(v: unknown): v is string {
  return typeof v === 'string' && HHMM.test(v);
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** "6:00 AM" / "12:30 pm" -> "06:00" / "12:30". */
function parseClock(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? '0');
  const ampm = m[3]?.toLowerCase();
  if (ampm === 'am' && h === 12) h = 0;
  if (ampm === 'pm' && h < 12) h += 12;
  if (h > 24 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function parseLegacyRange(raw: string): { open: string; close: string } | null {
  if (/24\s*(hours|jam)/i.test(raw)) return { open: '00:00', close: '24:00' };
  const parts = raw.split(/\s*[-–]\s*/);
  if (parts.length !== 2) return null;
  const open = parseClock(parts[0]);
  const close = parseClock(parts[1]);
  return open && close ? { open, close } : null;
}

function typicalFor(m: HoursSubject): MarketSchedule {
  const key = m.market_subtype ?? m.market_type;
  if (key === 'pasar_malam') return { typical: true, slots: [{ days: ALL_DAYS, open: '17:00', close: '22:00' }] };
  if (key === 'mart' || key === 'hypermarket' || key === 'supermarket' || key === 'mini_mart') {
    return { typical: true, slots: [{ days: ALL_DAYS, open: '08:00', close: '22:00' }] };
  }
  return { typical: true, slots: [{ days: ALL_DAYS, open: '06:00', close: '12:00' }] };
}

export function getSchedule(m: HoursSubject): MarketSchedule {
  const hours = m.hours_json ?? {};
  const structured = (hours as { schedule?: unknown }).schedule;
  if (Array.isArray(structured)) {
    const slots = structured.filter(
      (s): s is HoursSlot =>
        typeof s === 'object' &&
        s !== null &&
        Array.isArray((s as HoursSlot).days) &&
        (s as HoursSlot).days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
        isHhmm((s as HoursSlot).open) &&
        isHhmm((s as HoursSlot).close),
    );
    if (slots.length > 0) return { slots, typical: false };
  }

  const legacy: HoursSlot[] = [];
  for (const [key, value] of Object.entries(hours)) {
    const days = LEGACY_DAY_KEYS[key.toLowerCase()];
    if (!days || typeof value !== 'string') continue;
    const range = parseLegacyRange(value);
    if (range) legacy.push({ days, ...range });
  }
  if (legacy.length > 0) return { slots: legacy, typical: false };

  return typicalFor(m);
}

/** Day of week (0 = Sun) and minutes since midnight in Malaysia time (UTC+8, no DST). */
export function klClock(now: Date = new Date()): { day: number; minutes: number } {
  const t = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return { day: t.getUTCDay(), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

export interface OpenStatus {
  open: boolean;
  typical: boolean;
  closingSoon: boolean;
  closesAt?: string;
  opensAt?: string;
  /** 0 = later today, 1 = tomorrow, n = in n days. */
  opensInDays?: number;
  opensDay?: number;
  is24h: boolean;
}

function slotIs24h(s: HoursSlot): boolean {
  return s.open === '00:00' && s.close === '24:00' && s.days.length === 7;
}

export function openStatus(schedule: MarketSchedule, now: Date = new Date()): OpenStatus {
  const { day, minutes } = klClock(now);
  const base = { typical: schedule.typical, closingSoon: false, is24h: false };

  for (const s of schedule.slots) {
    if (slotIs24h(s)) return { ...base, open: true, is24h: true };
    const o = toMinutes(s.open);
    const c = toMinutes(s.close);
    const prev = (day + 6) % 7;
    let minsToClose: number | null = null;
    if (c > o) {
      if (s.days.includes(day) && minutes >= o && minutes < c) minsToClose = c - minutes;
    } else {
      // Overnight slot, e.g. 18:00 - 01:00.
      if (s.days.includes(day) && minutes >= o) minsToClose = 24 * 60 - minutes + c;
      else if (s.days.includes(prev) && minutes < c) minsToClose = c - minutes;
    }
    if (minsToClose != null) {
      return { ...base, open: true, closesAt: s.close, closingSoon: minsToClose <= 60 };
    }
  }

  // Closed: find the next opening within a week.
  let best: { inDays: number; mins: number; open: string; day: number } | null = null;
  for (let offset = 0; offset <= 7; offset++) {
    const d = (day + offset) % 7;
    for (const s of schedule.slots) {
      if (!s.days.includes(d)) continue;
      const o = toMinutes(s.open);
      if (offset === 0 && o <= minutes) continue;
      const score = offset * 24 * 60 + o;
      if (!best || score < best.inDays * 24 * 60 + best.mins) {
        best = { inDays: offset, mins: o, open: s.open, day: d };
      }
    }
    if (best) break;
  }
  return {
    ...base,
    open: false,
    opensAt: best?.open,
    opensInDays: best?.inDays,
    opensDay: best?.day,
  };
}

/** True when the market has a slot on today's KL date (used for "pasar malam tonight"). */
export function opensToday(schedule: MarketSchedule, now: Date = new Date()): boolean {
  const { day } = klClock(now);
  return schedule.slots.some((s) => s.days.includes(day));
}

const DAY_SHORT: Record<Lang, string[]> = {
  ms: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const DAY_FULL: Record<Lang, string[]> = {
  ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export function dayName(day: number, lang: Lang, full = true): string {
  return (full ? DAY_FULL : DAY_SHORT)[lang][day];
}

export function formatClock(hhmm: string, lang: Lang): string {
  const total = toMinutes(hhmm) % (24 * 60);
  const h24 = Math.floor(total / 60);
  const min = String(total % 60).padStart(2, '0');
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  if (lang === 'en') return `${h12}:${min} ${h24 < 12 ? 'AM' : 'PM'}`;
  const period = h24 < 12 ? 'pagi' : h24 < 14 ? 'tgh' : h24 < 19 ? 'ptg' : 'mlm';
  return `${h12}:${min} ${period}`;
}

export function formatDays(days: number[], lang: Lang): string {
  const set = new Set(days);
  if (set.size === 7) return lang === 'ms' ? 'Setiap hari' : 'Daily';
  if (set.size === 1) return dayName(days[0], lang);
  // Contiguous run on the weekly circle, e.g. Tue..Sun.
  const start = [...set].find((d) => !set.has((d + 6) % 7));
  if (start != null) {
    let len = 0;
    while (set.has((start + len) % 7)) len++;
    if (len === set.size) {
      const end = (start + len - 1) % 7;
      return `${dayName(start, lang, false)}–${dayName(end, lang, false)}`;
    }
  }
  return [...set]
    .sort((a, b) => a - b)
    .map((d) => dayName(d, lang, false))
    .join(', ');
}

export function formatSchedule(schedule: MarketSchedule, lang: Lang): string {
  const body = schedule.slots
    .map((s) => {
      if (slotIs24h(s)) return lang === 'ms' ? 'Buka 24 jam' : 'Open 24 hours';
      return `${formatDays(s.days, lang)} · ${formatClock(s.open, lang)} – ${formatClock(s.close, lang)}`;
    })
    .join('; ');
  if (!schedule.typical) return body;
  return `${lang === 'ms' ? 'Biasanya' : 'Usually'} ${body.replace(/^Setiap hari · |^Daily · /, '')}`;
}

/** Short status line: "Open now · closes 12:00 PM", "Closed · opens tomorrow 6:00 AM". */
export function formatOpenStatus(status: OpenStatus, lang: Lang): string {
  const usually = status.typical ? (lang === 'ms' ? 'Biasanya ' : 'Usually ') : '';
  if (status.open) {
    if (status.is24h) return lang === 'ms' ? 'Buka 24 jam' : 'Open 24 hours';
    const close = status.closesAt ? formatClock(status.closesAt, lang) : '';
    if (status.closingSoon) {
      return lang === 'ms' ? `${usually}Hampir tutup · ${close}` : `${usually}Closing soon · ${close}`;
    }
    const open = lang === 'ms' ? `${usually}buka` : `${usually}open`;
    const cap = open.charAt(0).toUpperCase() + open.slice(1);
    return lang === 'ms' ? `${cap} sekarang · tutup ${close}` : `${cap} now · closes ${close}`;
  }
  const closed = lang === 'ms' ? `${usually}tutup` : `${usually}closed`;
  const cap = closed.charAt(0).toUpperCase() + closed.slice(1);
  if (!status.opensAt || status.opensInDays == null) return cap;
  const time = formatClock(status.opensAt, lang);
  if (status.opensInDays === 0) return lang === 'ms' ? `${cap} · buka ${time}` : `${cap} · opens ${time}`;
  if (status.opensInDays === 1) {
    return lang === 'ms' ? `${cap} · buka esok ${time}` : `${cap} · opens tomorrow ${time}`;
  }
  const d = dayName(status.opensDay ?? 0, lang);
  return lang === 'ms' ? `${cap} · buka ${d} ${time}` : `${cap} · opens ${d} ${time}`;
}
