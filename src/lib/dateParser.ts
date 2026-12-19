const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export interface LocalDateParts {
  timestampMs: number;
  localYear: number;
  localMonth: number;
  localDay: number;
  localWeekday: number;
  localHour: number;
  localDateKey: string;
}

export interface DateParseOptions {
  /** e.g., "mm/dd/YYYY" or "dd/mm/YYYY" from general_preferences.csv */
  datePreference?: string;
  /** Fixed UTC offset in minutes (e.g., 330 for +05:30). Omit to use runtime local timezone. */
  offsetMinutes?: number;
}

function to24Hour(hour: number, meridiem?: string): number {
  if (!meridiem) return hour;
  const upper = meridiem.toUpperCase();
  if (upper === 'AM') {
    return hour === 12 ? 0 : hour;
  }
  if (upper === 'PM') {
    return hour === 12 ? 12 : hour + 12;
  }
  return hour;
}

/**
 * Parses a Strava `Activity Date` string into UTC epoch milliseconds.
 * Strava's CSV export records Activity Date in UTC (e.g. "Dec 13, 2026, 2:01:05 AM")
 * without an explicit timezone suffix.
 */
export function parseStravaDateUtcMs(raw: string, datePreference?: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. ISO-8601 with explicit Z or offset: "2026-12-13T02:01:05Z" or "2026-12-13T02:01:05+00:00"
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const ms = Date.parse(trimmed.replace(' ', 'T'));
    return Number.isFinite(ms) ? ms : null;
  }

  // 2. Naive ISO-like: "2026-12-13 02:01:05" or "2026-12-13T02:01:05" -> treat as UTC
  const isoNaive = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (isoNaive) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = isoNaive;
    const ms = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    return Number.isFinite(ms) ? ms : null;
  }

  // 3. Strava English format: "Dec 13, 2026, 2:01:05 AM" or "Dec 13, 2026, 14:01:05"
  const mdyText = trimmed.match(
    /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (mdyText) {
    const monthIndex = MONTHS[mdyText[1].toLowerCase()];
    if (monthIndex !== undefined) {
      const day = Number(mdyText[2]);
      const year = Number(mdyText[3]);
      const hour = to24Hour(Number(mdyText[4] ?? '0'), mdyText[7]);
      const min = Number(mdyText[5] ?? '0');
      const sec = Number(mdyText[6] ?? '0');
      const ms = Date.UTC(year, monthIndex, day, hour, min, sec);
      return Number.isFinite(ms) ? ms : null;
    }
  }

  // 4. Day-first text format: "13 Dec 2026, 02:01:05" or "13 Dec 2026, 2:01:05 AM"
  const dmyText = trimmed.match(
    /^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (dmyText) {
    const monthIndex = MONTHS[dmyText[2].toLowerCase()];
    if (monthIndex !== undefined) {
      const day = Number(dmyText[1]);
      const year = Number(dmyText[3]);
      const hour = to24Hour(Number(dmyText[4] ?? '0'), dmyText[7]);
      const min = Number(dmyText[5] ?? '0');
      const sec = Number(dmyText[6] ?? '0');
      const ms = Date.UTC(year, monthIndex, day, hour, min, sec);
      return Number.isFinite(ms) ? ms : null;
    }
  }

  // 5. Numeric slash format: "12/13/2026, 2:01:05 AM" or "13/12/2026, 14:01:05"
  const slashMatch = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    const preferDayFirst = datePreference?.toLowerCase().startsWith('dd') ?? false;
    let month: number;
    let day: number;
    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else if (preferDayFirst) {
      day = first;
      month = second;
    } else {
      month = first;
      day = second;
    }
    const hour = to24Hour(Number(slashMatch[4] ?? '0'), slashMatch[7]);
    const min = Number(slashMatch[5] ?? '0');
    const sec = Number(slashMatch[6] ?? '0');
    const ms = Date.UTC(year, month - 1, day, hour, min, sec);
    return Number.isFinite(ms) ? ms : null;
  }

  // 6. Last-resort fallback (appending UTC if no TZ marker present)
  const hasTz = /(GMT|UTC|Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = Date.parse(hasTz ? trimmed : `${trimmed} UTC`);
  return Number.isFinite(parsed) ? parsed : null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Converts a UTC epoch timestamp into local calendar fields.
 */
export function toLocalDateParts(timestampMs: number, offsetMinutes?: number): LocalDateParts {
  if (typeof offsetMinutes === 'number' && Number.isFinite(offsetMinutes)) {
    const shifted = new Date(timestampMs + offsetMinutes * 60_000);
    const localYear = shifted.getUTCFullYear();
    const localMonth = shifted.getUTCMonth();
    const localDay = shifted.getUTCDate();
    const localWeekday = shifted.getUTCDay();
    const localHour = shifted.getUTCHours();
    const localDateKey = `${localYear}-${pad2(localMonth + 1)}-${pad2(localDay)}`;
    return { timestampMs, localYear, localMonth, localDay, localWeekday, localHour, localDateKey };
  }

  const local = new Date(timestampMs);
  const localYear = local.getFullYear();
  const localMonth = local.getMonth();
  const localDay = local.getDate();
  const localWeekday = local.getDay();
  const localHour = local.getHours();
  const localDateKey = `${localYear}-${pad2(localMonth + 1)}-${pad2(localDay)}`;
  return { timestampMs, localYear, localMonth, localDay, localWeekday, localHour, localDateKey };
}

export function parseStravaDateToLocal(
  raw: string,
  options: DateParseOptions = {}
): LocalDateParts | null {
  const utcMs = parseStravaDateUtcMs(raw, options.datePreference);
  if (utcMs === null) return null;
  return toLocalDateParts(utcMs, options.offsetMinutes);
}
