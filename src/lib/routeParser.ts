import pako from 'pako';
import { NormalizedPoint, RoutePoint } from '../types/strava';

const EARTH_RADIUS_M = 6_371_000;
const SEMICIRCLE_TO_DEG = 180 / 2147483648;
const FIT_INVALID_SINT32 = 0x7fffffff;

function isValidCoord(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

export function haversineMeters(a: RoutePoint, b: RoutePoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function parseGpxPoints(xmlText: string): RoutePoint[] {
  const points: RoutePoint[] = [];
  // Matches <trkpt ...> or <rtept ...> with lat/lon attributes in either order
  const tagRegex = /<(?:trkpt|rtept)\b([^>]*)>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(xmlText)) !== null) {
    const attrs = match[1];
    const latMatch = attrs.match(/\blat\s*=\s*["']([^"']+)["']/i);
    const lonMatch = attrs.match(/\blon\s*=\s*["']([^"']+)["']/i);
    if (!latMatch || !lonMatch) continue;

    const lat = Number(latMatch[1]);
    const lon = Number(lonMatch[1]);
    if (isValidCoord(lat, lon)) {
      points.push({ lat, lon });
    }
  }

  return points;
}

export function parseTcxPoints(xmlText: string): RoutePoint[] {
  const points: RoutePoint[] = [];
  const tpRegex = /<Trackpoint\b[^>]*>([\s\S]*?)<\/Trackpoint>/gi;
  let match: RegExpExecArray | null;

  while ((match = tpRegex.exec(xmlText)) !== null) {
    const body = match[1];
    const latMatch = body.match(/<LatitudeDegrees>\s*([^<\s]+)\s*<\/LatitudeDegrees>/i);
    const lonMatch = body.match(/<LongitudeDegrees>\s*([^<\s]+)\s*<\/LongitudeDegrees>/i);
    if (!latMatch || !lonMatch) continue;

    const lat = Number(latMatch[1]);
    const lon = Number(lonMatch[1]);
    if (isValidCoord(lat, lon)) {
      points.push({ lat, lon });
    }
  }

  return points;
}

interface FitFieldDef {
  fieldNum: number;
  size: number;
}

interface FitLocalDef {
  globalMsgNum: number;
  littleEndian: boolean;
  fields: FitFieldDef[];
  devBytes: number;
  totalDataBytes: number;
}

export function parseFitPoints(bytes: Uint8Array): RoutePoint[] {
  if (bytes.byteLength < 14) return [];

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint8(0);
  if (headerSize < 12 || headerSize > bytes.byteLength) return [];

  const sig =
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (sig !== '.FIT') return [];

  const dataSize = view.getUint32(4, true);
  const dataEnd = Math.min(bytes.byteLength, headerSize + dataSize);
  let offset = headerSize;

  const localDefs = new Map<number, FitLocalDef>();
  const points: RoutePoint[] = [];

  while (offset < dataEnd) {
    const recordHeader = bytes[offset++];
    const isCompressedTs = (recordHeader & 0x80) !== 0;

    if (isCompressedTs) {
      const localMsgType = (recordHeader >> 5) & 0x03;
      const def = localDefs.get(localMsgType);
      if (!def || offset + def.totalDataBytes > dataEnd) break;
      readFitRecord(view, offset, def, points);
      offset += def.totalDataBytes;
      continue;
    }

    const isDefinition = (recordHeader & 0x40) !== 0;
    const localMsgType = recordHeader & 0x0f;

    if (isDefinition) {
      const hasDevData = (recordHeader & 0x20) !== 0;
      if (offset + 5 > dataEnd) break;
      offset += 1; // reserved
      const architecture = bytes[offset++];
      const littleEndian = architecture === 0;
      const globalMsgNum = view.getUint16(offset, littleEndian);
      offset += 2;
      const numFields = bytes[offset++];

      if (offset + numFields * 3 > dataEnd) break;
      const fields: FitFieldDef[] = [];
      let totalDataBytes = 0;

      for (let i = 0; i < numFields; i++) {
        const fieldNum = bytes[offset++];
        const size = bytes[offset++];
        offset += 1; // baseType
        fields.push({ fieldNum, size });
        totalDataBytes += size;
      }

      let devBytes = 0;
      if (hasDevData) {
        if (offset + 1 > dataEnd) break;
        const numDevFields = bytes[offset++];
        if (offset + numDevFields * 3 > dataEnd) break;
        for (let i = 0; i < numDevFields; i++) {
          const size = bytes[offset + 1];
          devBytes += size;
          offset += 3;
        }
        totalDataBytes += devBytes;
      }

      localDefs.set(localMsgType, {
        globalMsgNum,
        littleEndian,
        fields,
        devBytes,
        totalDataBytes,
      });
    } else {
      const def = localDefs.get(localMsgType);
      if (!def || offset + def.totalDataBytes > dataEnd) break;
      readFitRecord(view, offset, def, points);
      offset += def.totalDataBytes;
    }
  }

  return points;
}

function readFitRecord(
  view: DataView,
  startOffset: number,
  def: FitLocalDef,
  out: RoutePoint[]
): void {
  if (def.globalMsgNum !== 20) return;

  let cursor = startOffset;
  let rawLat: number | null = null;
  let rawLon: number | null = null;

  for (const field of def.fields) {
    if (field.fieldNum === 0 && field.size === 4) {
      rawLat = view.getInt32(cursor, def.littleEndian);
    } else if (field.fieldNum === 1 && field.size === 4) {
      rawLon = view.getInt32(cursor, def.littleEndian);
    }
    cursor += field.size;
  }

  if (
    rawLat !== null &&
    rawLon !== null &&
    rawLat !== FIT_INVALID_SINT32 &&
    rawLon !== FIT_INVALID_SINT32
  ) {
    const lat = rawLat * SEMICIRCLE_TO_DEG;
    const lon = rawLon * SEMICIRCLE_TO_DEG;
    if (isValidCoord(lat, lon)) {
      out.push({ lat, lon });
    }
  }
}

export function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * Parses GPX, TCX, or FIT route bytes (optionally gzipped) into raw GPS points.
 * Returns [] if unsupported or malformed — never throws.
 */
export function parseRouteBytes(filename: string, rawBytes: Uint8Array): RoutePoint[] {
  try {
    const lowerName = filename.toLowerCase();
    let bytes = rawBytes;
    let cleanName = lowerName;

    if (lowerName.endsWith('.gz') || isGzipBytes(rawBytes)) {
      bytes = pako.ungzip(rawBytes);
      if (cleanName.endsWith('.gz')) {
        cleanName = cleanName.slice(0, -3);
      }
    }

    if (cleanName.endsWith('.fit')) {
      return parseFitPoints(bytes);
    }

    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (cleanName.endsWith('.gpx')) {
      return parseGpxPoints(text);
    }
    if (cleanName.endsWith('.tcx')) {
      return parseTcxPoints(text);
    }

    // Content sniffing fallback if extension is missing/unusual
    if (text.includes('<trkpt') || text.includes('<rtept')) {
      return parseGpxPoints(text);
    }
    if (text.includes('<LatitudeDegrees>')) {
      return parseTcxPoints(text);
    }
    if (bytes.length >= 12 && String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === '.FIT') {
      return parseFitPoints(bytes);
    }

    return [];
  } catch {
    return [];
  }
}

/**
 * Trims the start and end of a route so home/start/end locations are not revealed.
 * Defaults to trimming 200m from each end, scaling down gracefully for short routes.
 */
export function trimRoutePrivacy(points: RoutePoint[], trimMeters = 200): RoutePoint[] {
  if (points.length < 6) return [];

  const cumDist: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    cumDist.push(cumDist[i - 1] + haversineMeters(points[i - 1], points[i]));
  }

  const totalDist = cumDist[cumDist.length - 1];
  if (totalDist <= 50) return [];

  const effectiveTrim = Math.min(trimMeters, totalDist * 0.18);

  let startIdx = 0;
  while (startIdx < points.length - 1 && cumDist[startIdx] < effectiveTrim) {
    startIdx++;
  }

  let endIdx = points.length - 1;
  while (endIdx > startIdx && totalDist - cumDist[endIdx] < effectiveTrim) {
    endIdx--;
  }

  // Ensure at least 1 point is always removed from start and end for privacy
  if (startIdx === 0) startIdx = 1;
  if (endIdx === points.length - 1) endIdx = points.length - 2;

  const trimmed = points.slice(startIdx, endIdx + 1);
  return trimmed.length >= 4 ? trimmed : [];
}

/**
 * Downsamples a polyline to at most `maxPoints` using uniform stride while keeping endpoints.
 */
export function downsamplePoints(points: RoutePoint[], maxPoints = 120): RoutePoint[] {
  if (points.length <= maxPoints) return points;
  const result: RoutePoint[] = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}

/**
 * Projects lat/lon points onto an aspect-preserving [0..1] x [0..1] box
 * (Y inverted so North is up) centered with small padding.
 */
export function normalizeRoutePoints(points: RoutePoint[], padding = 0.08): NormalizedPoint[] {
  if (points.length === 0) return [];

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.max(0.1, Math.cos(midLatRad));

  const spanX = (maxLon - minLon) * cosLat;
  const spanY = maxLat - minLat;
  const maxSpan = Math.max(spanX, spanY, 1e-6);

  const usable = 1 - padding * 2;
  const offsetX = padding + (usable - (spanX / maxSpan) * usable) / 2;
  const offsetY = padding + (usable - (spanY / maxSpan) * usable) / 2;

  return points.map((p) => ({
    x: offsetX + (((p.lon - minLon) * cosLat) / maxSpan) * usable,
    y: offsetY + ((maxLat - p.lat) / maxSpan) * usable,
  }));
}

/**
 * Filters routes to the athlete's primary geographic cluster (within ~50km of median centroid)
 * and projects all of them into a single shared [0..1] x [0..1] coordinate frame
 * so overlapping streets stack on top of each other like a Personal Heatmap.
 */
export function normalizeCombinedCityRoutes(
  routeLists: RoutePoint[][],
  padding = 0.08
): { tracks: NormalizedPoint[][]; routeCount: number } {
  const valid = routeLists.filter((pts) => pts.length >= 2);
  if (valid.length === 0) return { tracks: [], routeCount: 0 };

  const centroids = valid.map((pts) => {
    let sumLat = 0;
    let sumLon = 0;
    for (const p of pts) {
      sumLat += p.lat;
      sumLon += p.lon;
    }
    return {
      pts,
      lat: sumLat / pts.length,
      lon: sumLon / pts.length,
    };
  });

  const sortedLats = centroids.map((c) => c.lat).sort((a, b) => a - b);
  const sortedLons = centroids.map((c) => c.lon).sort((a, b) => a - b);
  const medLat = sortedLats[Math.floor(sortedLats.length / 2)];
  const medLon = sortedLons[Math.floor(sortedLons.length / 2)];

  const cityRoutes = centroids
    .filter((c) => Math.abs(c.lat - medLat) <= 0.45 && Math.abs(c.lon - medLon) <= 0.45)
    .map((c) => c.pts);

  const selected = cityRoutes.length > 0 ? cityRoutes : valid;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const pts of selected) {
    for (const p of pts) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
    }
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.max(0.1, Math.cos(midLatRad));
  const spanX = (maxLon - minLon) * cosLat;
  const spanY = maxLat - minLat;
  const maxSpan = Math.max(spanX, spanY, 1e-6);

  const usable = 1 - padding * 2;
  const offsetX = padding + (usable - (spanX / maxSpan) * usable) / 2;
  const offsetY = padding + (usable - (spanY / maxSpan) * usable) / 2;

  const tracks = selected.map((pts) =>
    pts.map((p) => ({
      x: offsetX + (((p.lon - minLon) * cosLat) / maxSpan) * usable,
      y: offsetY + ((maxLat - p.lat) / maxSpan) * usable,
    }))
  );

  return { tracks, routeCount: selected.length };
}
