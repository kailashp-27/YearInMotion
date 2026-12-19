import Papa from 'papaparse';
import {
  GeneralPreferences,
  MeasurementUnit,
  ParsedActivity,
  ParsedProfile,
} from '../types/strava';
import { parseStravaDateToLocal, DateParseOptions } from './dateParser';

const METERS_PER_MILE = 1609.344;
const METERS_PER_FOOT = 0.3048;

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseFiniteNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parses seconds or HH:MM:SS / MM:SS duration strings into non-negative seconds.
 */
export function parseDurationSeconds(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => Number(p));
    if (parts.some((p) => !Number.isFinite(p) || p < 0)) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  }

  const num = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function parseBool(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === '1' || v === '1.0' || v === 'yes';
}

export function parseProfileCsv(csvText: string): ParsedProfile {
  const result = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  if (result.data.length < 2) {
    return { firstName: '', lastName: '', fullName: '' };
  }

  const headers = result.data[0].map(normalizeHeader);
  const row = result.data[1];
  const get = (name: string): string => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  };

  const firstName = get('first name');
  const lastName = get('last name');
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();

  return {
    firstName,
    lastName,
    fullName,
    city: get('city') || undefined,
    country: get('country') || undefined,
  };
}

export function parsePreferencesCsv(csvText: string): GeneralPreferences {
  const defaults: GeneralPreferences = { measurementPreference: 'metric' };
  const result = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  if (result.data.length < 2) return defaults;

  const headers = result.data[0].map(normalizeHeader);
  const row = result.data[1];
  const get = (name: string): string => {
    const idx = headers.indexOf(name);
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  };

  const prefRaw = get('measurement preference').toLowerCase();
  const measurementPreference: MeasurementUnit =
    prefRaw.includes('imperial') || prefRaw.includes('feet') || prefRaw.includes('mile')
      ? 'imperial'
      : 'metric';

  return {
    measurementPreference,
    datePreference: get('date preference') || undefined,
  };
}

interface ColumnMap {
  id: number;
  date: number;
  name: number;
  type: number;
  filename: number;
  movingTime: number;
  elapsedTimeIndices: number[];
  distanceIndices: number[];
  elevationGain: number;
  commuteIndices: number[];
}

function buildColumnMap(rawHeaders: string[]): ColumnMap {
  const normalized = rawHeaders.map(normalizeHeader);

  const findFirst = (aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = normalized.indexOf(alias);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const findAll = (aliases: string[]): number[] => {
    const matches: number[] = [];
    normalized.forEach((h, idx) => {
      if (aliases.includes(h)) matches.push(idx);
    });
    return matches;
  };

  return {
    id: findFirst(['activity id', 'id']),
    date: findFirst(['activity date', 'date', 'start date']),
    name: findFirst(['activity name', 'name', 'title']),
    type: findFirst(['activity type', 'type', 'sport', 'sport type']),
    filename: findFirst(['filename', 'file']),
    movingTime: findFirst(['moving time']),
    elapsedTimeIndices: findAll(['elapsed time']),
    distanceIndices: findAll(['distance', 'distance (m)', 'distance (km)', 'distance (mi)']),
    elevationGain: findFirst(['elevation gain', 'total elevation gain', 'elevation']),
    commuteIndices: findAll(['commute']),
  };
}

/**
 * Resolves Strava's duplicate `Distance` columns safely:
 * - Strava exports `Distance` twice:
 *   1st (col 6): summary distance in account unit (km or mi, e.g. "4.40")
 *   2nd (col 17): detailed distance in meters (e.g. "4399.4")
 * If only one Distance column exists, uses header unit hint or account preference.
 */
function resolveDistanceMeters(
  row: string[],
  headers: string[],
  distanceIndices: number[],
  measurementPreference: MeasurementUnit
): number {
  if (distanceIndices.length === 0) return 0;

  if (distanceIndices.length >= 2) {
    const detailedIdx = distanceIndices[distanceIndices.length - 1];
    const summaryIdx = distanceIndices[0];
    const detailedVal = parseFiniteNumber(row[detailedIdx]);
    const summaryVal = parseFiniteNumber(row[summaryIdx]);

    if (detailedVal !== null && detailedVal >= 0) {
      // Sanity check: if detailed looks ~1000x or ~1609x summary, it is definitely meters.
      // Even if summary is 0/empty, Strava's second Distance column is always meters.
      return detailedVal;
    }
    if (summaryVal !== null && summaryVal >= 0) {
      return summaryVal * (measurementPreference === 'imperial' ? METERS_PER_MILE : 1000);
    }
    return 0;
  }

  const singleIdx = distanceIndices[0];
  const val = parseFiniteNumber(row[singleIdx]);
  if (val === null || val < 0) return 0;

  const headerLower = normalizeHeader(headers[singleIdx] ?? '');
  if (headerLower.includes('(m)')) return val;
  if (headerLower.includes('(mi)')) return val * METERS_PER_MILE;
  if (headerLower.includes('(km)')) return val * 1000;

  // Ambiguous single `Distance` column: Strava summary column is km/mi
  return val * (measurementPreference === 'imperial' ? METERS_PER_MILE : 1000);
}

export interface CsvParseOptions extends DateParseOptions {
  measurementPreference?: MeasurementUnit;
}

export function parseActivitiesCsv(
  csvText: string,
  options: CsvParseOptions = {}
): ParsedActivity[] {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: true,
  });

  if (parsed.data.length < 2) return [];

  const headers = parsed.data[0];
  const cols = buildColumnMap(headers);
  const unit = options.measurementPreference ?? 'metric';
  const activities: ParsedActivity[] = [];

  for (let i = 1; i < parsed.data.length; i++) {
    const row = parsed.data[i];
    if (!row || row.length === 0) continue;

    const rawDate = cols.date >= 0 ? (row[cols.date] ?? '') : '';
    const dateParts = parseStravaDateToLocal(rawDate, {
      datePreference: options.datePreference,
      offsetMinutes: options.offsetMinutes,
    });
    if (!dateParts) continue;

    const idRaw = cols.id >= 0 ? (row[cols.id] ?? '').trim() : '';
    const id = idRaw || `row-${i}`;
    const name = (cols.name >= 0 ? row[cols.name] : '')?.trim() || 'Untitled Activity';
    const type = (cols.type >= 0 ? row[cols.type] : '')?.trim() || 'Workout';
    const filename = cols.filename >= 0 ? (row[cols.filename] ?? '').trim() || undefined : undefined;

    const distanceMeters = resolveDistanceMeters(row, headers, cols.distanceIndices, unit);

    let elapsedTimeSec = 0;
    for (const idx of cols.elapsedTimeIndices) {
      const sec = parseDurationSeconds(row[idx]);
      if (sec > elapsedTimeSec) elapsedTimeSec = sec;
    }

    let movingTimeSec =
      cols.movingTime >= 0 ? parseDurationSeconds(row[cols.movingTime]) : 0;
    if (movingTimeSec === 0 && elapsedTimeSec > 0) {
      movingTimeSec = elapsedTimeSec;
    }

    const rawElev = cols.elevationGain >= 0 ? parseFiniteNumber(row[cols.elevationGain]) : null;
    const elevationHeader =
      cols.elevationGain >= 0 ? normalizeHeader(headers[cols.elevationGain] ?? '') : '';
    let elevationGainMeters = rawElev !== null && rawElev > 0 ? rawElev : 0;
    if (elevationHeader.includes('(ft)') && elevationGainMeters > 0) {
      elevationGainMeters *= METERS_PER_FOOT;
    }

    const commute = cols.commuteIndices.some((idx) => parseBool(row[idx]));

    activities.push({
      id,
      name,
      type,
      ...dateParts,
      distanceMeters,
      movingTimeSec,
      elapsedTimeSec,
      elevationGainMeters,
      filename,
      commute,
    });
  }

  return activities;
}
