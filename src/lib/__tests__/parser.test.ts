import { describe, expect, it } from 'vitest';
import pako from 'pako';
import JSZip from 'jszip';
import { parseStravaDateToLocal, parseStravaDateUtcMs } from '../dateParser';
import { parseActivitiesCsv, parsePreferencesCsv, parseProfileCsv } from '../csvParser';
import {
  haversineMeters,
  normalizeRoutePoints,
  parseRouteBytes,
  trimRoutePrivacy,
} from '../routeParser';
import { loadStravaZip } from '../zipLoader';

describe('dateParser', () => {
  it('parses Strava English UTC timestamp and converts to local timezone (+05:30)', () => {
    // 2:01:05 AM UTC -> 7:31:05 AM IST (+05:30)
    const local = parseStravaDateToLocal('Dec 13, 2026, 2:01:05 AM', { offsetMinutes: 330 });
    expect(local).not.toBeNull();
    expect(local!.localYear).toBe(2026);
    expect(local!.localMonth).toBe(11); // December
    expect(local!.localDay).toBe(13);
    expect(local!.localHour).toBe(7);
    expect(local!.localDateKey).toBe('2026-12-13');
  });

  it('handles UTC midnight & year-boundary shift to local time', () => {
    // Dec 31, 2025, 11:30:00 PM UTC -> Jan 1, 2026, 5:00:00 AM IST (+05:30)
    const local = parseStravaDateToLocal('Dec 31, 2025, 11:30:00 PM', { offsetMinutes: 330 });
    expect(local).not.toBeNull();
    expect(local!.localYear).toBe(2026);
    expect(local!.localMonth).toBe(0);
    expect(local!.localDay).toBe(1);
    expect(local!.localHour).toBe(5);
    expect(local!.localDateKey).toBe('2026-01-01');
  });

  it('supports numeric dd/mm/YYYY vs mm/dd/YYYY preferences and ISO dates', () => {
    const dmy = parseStravaDateUtcMs('05/03/2026, 14:30:00', 'dd/mm/YYYY');
    const iso = parseStravaDateUtcMs('2026-03-05T14:30:00Z');
    expect(dmy).toBe(iso);

    const mdy = parseStravaDateUtcMs('03/05/2026, 2:30:00 PM', 'mm/dd/YYYY');
    expect(mdy).toBe(iso);
  });

  it('returns null for empty or invalid date strings', () => {
    expect(parseStravaDateToLocal('')).toBeNull();
    expect(parseStravaDateToLocal('not a date')).toBeNull();
  });
});

describe('csvParser', () => {
  it('resolves duplicate Distance & Elapsed Time columns using meters for Distance', () => {
    const csv = [
      'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Commute,Filename,Elapsed Time,Moving Time,Distance,Elevation Gain,Commute',
      '1001,"Dec 13, 2026, 2:01:05 AM",Morning 5K,Run,2924,4.40,false,activities/1001.gpx,2924.0,2754.0,4399.4,3.5,0.0',
      '1002,"Dec 14, 2026, 1:00:00 PM",Evening Spin,Ride,3600,20.50,true,,3600.0,3400.0,20512.8,145.0,1.0',
    ].join('\n');

    const rows = parseActivitiesCsv(csv, { offsetMinutes: 330 });
    expect(rows).toHaveLength(2);
    expect(rows[0].distanceMeters).toBeCloseTo(4399.4, 1);
    expect(rows[0].movingTimeSec).toBe(2754);
    expect(rows[0].elapsedTimeSec).toBe(2924);
    expect(rows[0].elevationGainMeters).toBeCloseTo(3.5, 1);
    expect(rows[0].localHour).toBe(7);
    expect(rows[0].commute).toBe(false);

    expect(rows[1].distanceMeters).toBeCloseTo(20512.8, 1);
    expect(rows[1].commute).toBe(true);
  });

  it('falls back to single Distance column with Imperial miles preference', () => {
    const csv = [
      'Activity ID,Activity Date,Activity Name,Activity Type,Moving Time,Distance,Elevation Gain',
      '2001,"Jun 10, 2026, 12:00:00 PM",Park Loop,Run,1800,3.10,',
    ].join('\n');

    const rows = parseActivitiesCsv(csv, {
      measurementPreference: 'imperial',
      offsetMinutes: 0,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].distanceMeters).toBeCloseTo(3.1 * 1609.344, 1);
    expect(rows[0].elevationGainMeters).toBe(0);
    expect(Number.isNaN(rows[0].elevationGainMeters)).toBe(false);
  });

  it('parses profile.csv and general_preferences.csv', () => {
    const profile = parseProfileCsv(
      'Athlete ID,First Name,Last Name,City,Country\n123,Maya,Rao,Bengaluru,India\n'
    );
    expect(profile.fullName).toBe('Maya Rao');
    expect(profile.city).toBe('Bengaluru');

    const prefs = parsePreferencesCsv(
      'Measurement Preference,Date Preference\nImperial,dd/mm/YYYY\n'
    );
    expect(prefs.measurementPreference).toBe('imperial');
    expect(prefs.datePreference).toBe('dd/mm/YYYY');
  });
});

describe('routeParser', () => {
  it('parses GPX and gzipped GPX files', () => {
    const gpx = `<?xml version="1.0"?>
      <gpx version="1.1"><trk><trkseg>
        <trkpt lat="13.000" lon="80.000"></trkpt>
        <trkpt lon="80.002" lat="13.002"></trkpt>
        <trkpt lat="13.004" lon="80.004"></trkpt>
      </trkseg></trk></gpx>`;

    const plain = parseRouteBytes('activities/test.gpx', new TextEncoder().encode(gpx));
    expect(plain).toHaveLength(3);
    expect(plain[1]).toEqual({ lat: 13.002, lon: 80.002 });

    const gz = pako.gzip(gpx);
    const unzipped = parseRouteBytes('activities/test.gpx.gz', gz);
    expect(unzipped).toHaveLength(3);
  });

  it('parses TCX files', () => {
    const tcx = `<TrainingCenterDatabase><Activities><Activity><Lap><Track>
      <Trackpoint><Position><LatitudeDegrees>12.9716</LatitudeDegrees><LongitudeDegrees>77.5946</LongitudeDegrees></Position></Trackpoint>
      <Trackpoint><Position><LatitudeDegrees>12.9750</LatitudeDegrees><LongitudeDegrees>77.5990</LongitudeDegrees></Position></Trackpoint>
    </Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

    const pts = parseRouteBytes('activities/run.tcx', new TextEncoder().encode(tcx));
    expect(pts).toHaveLength(2);
    expect(pts[0].lat).toBeCloseTo(12.9716, 4);
  });

  it('parses minimal binary FIT record messages in semicircles', () => {
    // Build a valid minimal FIT file with 1 definition msg (global 20: lat, lon) and 2 data records
    const toSemicircle = (deg: number) => Math.round((deg * 2147483648) / 180);
    // Definition message: header(0x40), reserved(0), arch(0=LE), global(20,0), numFields(2),
    // field0(num=0,size=4,type=0x85), field1(num=1,size=4,type=0x85) => 12 bytes
    // Data record x2: header(0x00) + 4B lat + 4B lon = 9 bytes each => 18 bytes
    const dataSize = 12 + 18;
    const buf = new Uint8Array(14 + dataSize);
    const view = new DataView(buf.buffer);
    view.setUint8(0, 14); // header size
    view.setUint8(1, 0x10); // protocol version
    view.setUint16(2, 2100, true); // profile version
    view.setUint32(4, dataSize, true);
    buf.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"

    let o = 14;
    buf[o++] = 0x40; // definition local 0
    buf[o++] = 0; // reserved
    buf[o++] = 0; // little endian
    view.setUint16(o, 20, true); // global msg 20 = record
    o += 2;
    buf[o++] = 2; // 2 fields
    buf[o++] = 0; buf[o++] = 4; buf[o++] = 0x85; // position_lat
    buf[o++] = 1; buf[o++] = 4; buf[o++] = 0x85; // position_long

    buf[o++] = 0x00;
    view.setInt32(o, toSemicircle(13.0678), true); o += 4;
    view.setInt32(o, toSemicircle(80.2817), true); o += 4;

    buf[o++] = 0x00;
    view.setInt32(o, toSemicircle(13.0710), true); o += 4;
    view.setInt32(o, toSemicircle(80.2850), true); o += 4;

    const pts = parseRouteBytes('activities/sample.fit', buf);
    expect(pts).toHaveLength(2);
    expect(pts[0].lat).toBeCloseTo(13.0678, 4);
    expect(pts[1].lon).toBeCloseTo(80.2850, 4);
  });

  it('skips corrupt/unreadable route files gracefully without throwing', () => {
    expect(parseRouteBytes('activities/broken.fit', new Uint8Array([1, 2, 3]))).toEqual([]);
    expect(parseRouteBytes('activities/broken.gpx.gz', new Uint8Array([0x1f, 0x8b, 0xff]))).toEqual([]);
  });

  it('trims start and end of routes to hide home locations and normalizes to [0..1]', () => {
    // Straight north line ~1.1km (0.01 deg lat ≈ 1112m across 21 points -> ~55m per step)
    const pts = Array.from({ length: 21 }, (_, i) => ({
      lat: 13.0 + i * 0.0005,
      lon: 80.2,
    }));

    const trimmed = trimRoutePrivacy(pts, 200);
    expect(trimmed.length).toBeLessThan(pts.length);
    expect(trimmed[0].lat).toBeGreaterThan(pts[0].lat);
    expect(trimmed[trimmed.length - 1].lat).toBeLessThan(pts[pts.length - 1].lat);

    const startTrimmedDist = haversineMeters(pts[0], trimmed[0]);
    const endTrimmedDist = haversineMeters(trimmed[trimmed.length - 1], pts[pts.length - 1]);
    expect(startTrimmedDist).toBeGreaterThanOrEqual(180);
    expect(endTrimmedDist).toBeGreaterThanOrEqual(180);

    const norm = normalizeRoutePoints(trimmed);
    expect(norm.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)).toBe(true);
  });
});

describe('zipLoader', () => {
  it('loads a nested Strava export ZIP in memory and skips corrupt route files', async () => {
    const zip = new JSZip();
    const root = zip.folder('export_999')!;
    root.file('profile.csv', 'First Name,Last Name\nAlex,Rivera\n');
    root.file('general_preferences.csv', 'Measurement Preference,Date Preference\nMetric,mm/dd/YYYY\n');
    root.file(
      'activities.csv',
      [
        'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Filename,Moving Time,Distance,Elevation Gain',
        '1,"May 1, 2026, 1:30:00 AM",Morning Run,Run,1800,5.00,activities/1.gpx,1750,5012.0,42.0',
        '2,"May 2, 2026, 2:00:00 AM",Corrupt Route Run,Run,1500,3.20,activities/2.fit,1480,3200.0,10.0',
      ].join('\n')
    );

    const pts = Array.from({ length: 20 }, (_, i) => `<trkpt lat="${13 + i * 0.001}" lon="80.2"></trkpt>`).join('');
    root.file('activities/1.gpx', `<gpx><trk><trkseg>${pts}</trkseg></trk></gpx>`);
    root.file('activities/2.fit', new Uint8Array([0, 1, 2, 3, 4])); // malformed FIT

    const buffer = await zip.generateAsync({ type: 'uint8array' });
    const loaded = await loadStravaZip(buffer);

    expect(loaded.profile.fullName).toBe('Alex Rivera');
    expect(loaded.activities).toHaveLength(2);
    expect(loaded.routeStats.found).toBe(2);
    expect(loaded.routeStats.parsed).toBe(1);
    expect(loaded.routeStats.skipped).toBe(1);
    expect(loaded.routesByActivityId.has('1')).toBe(true);
    expect(loaded.routesByActivityId.has('2')).toBe(false);
  });
});
