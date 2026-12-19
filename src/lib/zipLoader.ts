import JSZip from 'jszip';
import { LoadedArchive, RoutePoint } from '../types/strava';
import { parseActivitiesCsv, parsePreferencesCsv, parseProfileCsv } from './csvParser';
import { parseRouteBytes, trimRoutePrivacy } from './routeParser';

function findArchiveFile(zip: JSZip, targetSuffix: string): JSZip.JSZipObject | null {
  const normalizedTarget = targetSuffix.toLowerCase();
  const candidates: JSZip.JSZipObject[] = [];

  zip.forEach((relativePath, file) => {
    if (file.dir) return;
    const norm = relativePath.replace(/\\/g, '/').toLowerCase();
    if (norm === normalizedTarget || norm.endsWith(`/${normalizedTarget}`)) {
      candidates.push(file);
    }
  });

  if (candidates.length === 0) return null;
  // Prefer shallowest path (e.g. activities.csv over nested duplicates)
  candidates.sort((a, b) => a.name.length - b.name.length);
  return candidates[0];
}

function buildZipLookup(zip: JSZip): Map<string, JSZip.JSZipObject> {
  const map = new Map<string, JSZip.JSZipObject>();
  zip.forEach((relativePath, file) => {
    if (file.dir) return;
    const norm = relativePath.replace(/\\/g, '/').toLowerCase();
    map.set(norm, file);
    // Also index by path after first folder (e.g. "export_123/activities/1.gpx" -> "activities/1.gpx")
    const slashIdx = norm.indexOf('/');
    if (slashIdx >= 0) {
      const withoutRoot = norm.slice(slashIdx + 1);
      if (!map.has(withoutRoot)) {
        map.set(withoutRoot, file);
      }
    }
    const basename = norm.split('/').pop();
    if (basename && !map.has(basename)) {
      map.set(basename, file);
    }
  });
  return map;
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

export async function loadStravaZip(
  fileOrBuffer: File | ArrayBuffer | Uint8Array,
  onProgress?: (message: string, ratio: number) => void
): Promise<LoadedArchive> {
  onProgress?.('Opening ZIP archive in browser…', 0.1);
  const zip = await JSZip.loadAsync(fileOrBuffer);

  const activitiesFile = findArchiveFile(zip, 'activities.csv');
  if (!activitiesFile) {
    throw new Error(
      'Could not find activities.csv inside this ZIP. Please upload a standard Strava account export ZIP.'
    );
  }

  onProgress?.('Reading profile & preferences…', 0.25);
  const profileFile = findArchiveFile(zip, 'profile.csv');
  const prefsFile = findArchiveFile(zip, 'general_preferences.csv');
  const avatarJpg = findArchiveFile(zip, 'profile.jpg') ?? findArchiveFile(zip, 'profile.jpeg');
  const avatarPng = !avatarJpg ? findArchiveFile(zip, 'profile.png') : null;

  const [activitiesCsv, profileCsv, prefsCsv, avatarBytes] = await Promise.all([
    activitiesFile.async('string'),
    profileFile ? profileFile.async('string') : Promise.resolve(''),
    prefsFile ? prefsFile.async('string') : Promise.resolve(''),
    avatarJpg
      ? avatarJpg.async('uint8array')
      : avatarPng
      ? avatarPng.async('uint8array')
      : Promise.resolve(null),
  ]);

  const profile = profileCsv
    ? parseProfileCsv(profileCsv)
    : { firstName: '', lastName: '', fullName: '' };
  if (avatarBytes && avatarBytes.length > 0) {
    profile.avatarDataUrl = bytesToDataUrl(avatarBytes, avatarJpg ? 'image/jpeg' : 'image/png');
  }
  const preferences = prefsCsv
    ? parsePreferencesCsv(prefsCsv)
    : { measurementPreference: 'metric' as const };

  onProgress?.('Parsing activities.csv…', 0.4);
  const activities = parseActivitiesCsv(activitiesCsv, {
    measurementPreference: preferences.measurementPreference,
    datePreference: preferences.datePreference,
  });

  if (activities.length === 0) {
    throw new Error('activities.csv was found, but it contains no valid activity rows.');
  }

  // Group available years sorted newest first
  const yearCounts = new Map<number, number>();
  for (const act of activities) {
    yearCounts.set(act.localYear, (yearCounts.get(act.localYear) ?? 0) + 1);
  }
  const years = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);

  // Parse GPS route files referenced in activities.csv
  const zipLookup = buildZipLookup(zip);
  const routesByActivityId = new Map<string, RoutePoint[]>();
  const routeActivities = activities.filter((a) => Boolean(a.filename));

  let found = 0;
  let parsed = 0;
  let skipped = 0;

  for (let i = 0; i < routeActivities.length; i++) {
    const act = routeActivities[i];
    if (!act.filename) continue;

    if (i % 8 === 0) {
      const ratio = 0.45 + 0.5 * (i / Math.max(1, routeActivities.length));
      onProgress?.(`Parsing route files (${i + 1}/${routeActivities.length})…`, ratio);
    }

    const normRef = act.filename.replace(/\\/g, '/').toLowerCase();
    const basename = normRef.split('/').pop() ?? normRef;
    const entry =
      zipLookup.get(normRef) ??
      zipLookup.get(normRef.replace(/^\/+/, '')) ??
      zipLookup.get(basename);

    if (!entry) {
      skipped++;
      continue;
    }

    found++;
    try {
      const rawBytes = await entry.async('uint8array');
      const rawPoints = parseRouteBytes(entry.name, rawBytes);
      const trimmed = trimRoutePrivacy(rawPoints);
      if (trimmed.length >= 4) {
        routesByActivityId.set(act.id, trimmed);
        parsed++;
      } else {
        skipped++;
      }
    } catch {
      skipped++;
    }
  }

  onProgress?.('Ready!', 1);

  return {
    profile,
    preferences,
    activities,
    years,
    routesByActivityId,
    routeStats: { found, parsed, skipped },
    isDemo: false,
  };
}
