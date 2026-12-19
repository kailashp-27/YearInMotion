import { MeasurementUnit } from '../types/strava';

const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

export function formatDistance(meters: number, unit: MeasurementUnit = 'metric'): string {
  if (!Number.isFinite(meters) || meters <= 0) return unit === 'imperial' ? '0.0 mi' : '0.0 km';
  if (unit === 'imperial') {
    const miles = meters / METERS_PER_MILE;
    return `${miles >= 100 ? Math.round(miles).toLocaleString() : miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return `${km >= 100 ? Math.round(km).toLocaleString() : km.toFixed(1)} km`;
}

export function formatDistanceNumber(meters: number, unit: MeasurementUnit = 'metric'): {
  value: string;
  unitLabel: string;
} {
  if (!Number.isFinite(meters) || meters <= 0) {
    return { value: '0', unitLabel: unit === 'imperial' ? 'MI' : 'KM' };
  }
  if (unit === 'imperial') {
    const miles = meters / METERS_PER_MILE;
    return {
      value: miles >= 100 ? Math.round(miles).toLocaleString() : miles.toFixed(1),
      unitLabel: 'MI',
    };
  }
  const km = meters / 1000;
  return {
    value: km >= 100 ? Math.round(km).toLocaleString() : km.toFixed(1),
    unitLabel: 'KM',
  };
}

export function formatElevation(meters: number, unit: MeasurementUnit = 'metric'): string {
  if (!Number.isFinite(meters) || meters <= 0) return unit === 'imperial' ? '0 ft' : '0 m';
  if (unit === 'imperial') {
    return `${Math.round(meters * FEET_PER_METER).toLocaleString()} ft`;
  }
  return `${Math.round(meters).toLocaleString()} m`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0m';
  const totalMin = Math.round(seconds / 60);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatShortDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return '';
  return new Date(timestampMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
