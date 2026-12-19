import { LoadedArchive, ParsedActivity, RoutePoint } from '../types/strava';
import { toLocalDateParts } from './dateParser';
import { trimRoutePrivacy } from './routeParser';

function generateLoopRoute(
  centerLat: number,
  centerLon: number,
  radiusLat: number,
  radiusLon: number,
  lobes: number,
  phase: number,
  count = 64
): RoutePoint[] {
  const pts: RoutePoint[] = [];
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.PI * 2;
    const mod = 0.72 + 0.28 * Math.sin(lobes * t + phase);
    pts.push({
      lat: centerLat + Math.sin(t + phase * 0.3) * radiusLat * mod,
      lon: centerLon + Math.cos(t) * radiusLon * mod,
    });
  }
  return pts;
}

interface DemoSpec {
  dateIso: string;
  name: string;
  type: string;
  distanceMeters: number;
  movingTimeSec: number;
  elevationGainMeters: number;
  routeSeed?: [number, number, number, number, number, number];
}

const DEMO_SPECS: DemoSpec[] = [
  { dateIso: '2026-01-04T06:45:00', name: 'New Year Coast 8K', type: 'Run', distanceMeters: 8140, movingTimeSec: 2590, elevationGainMeters: 82, routeSeed: [37.808, -122.475, 0.014, 0.018, 2, 0.4] },
  { dateIso: '2026-01-11T07:10:00', name: 'Harbor Loop Ride', type: 'Ride', distanceMeters: 34200, movingTimeSec: 4680, elevationGainMeters: 410, routeSeed: [37.832, -122.495, 0.028, 0.036, 3, 1.1] },
  { dateIso: '2026-01-24T06:30:00', name: 'Bridge Tempo', type: 'Run', distanceMeters: 10200, movingTimeSec: 3060, elevationGainMeters: 120, routeSeed: [37.805, -122.465, 0.016, 0.021, 4, 0.2] },
  { dateIso: '2026-02-07T08:15:00', name: 'Ridge Trail Climb', type: 'Hike', distanceMeters: 11400, movingTimeSec: 6900, elevationGainMeters: 640, routeSeed: [37.895, -122.58, 0.02, 0.024, 3, 2.0] },
  { dateIso: '2026-02-18T06:50:00', name: 'Sunrise Track Intervals', type: 'Run', distanceMeters: 6800, movingTimeSec: 1980, elevationGainMeters: 28 },
  { dateIso: '2026-03-03T06:40:00', name: 'Weekday Shaker 5K', type: 'Run', distanceMeters: 5250, movingTimeSec: 1620, elevationGainMeters: 45 },
  { dateIso: '2026-03-14T07:05:00', name: 'Headlands Gravel Spin', type: 'Ride', distanceMeters: 42600, movingTimeSec: 6200, elevationGainMeters: 890, routeSeed: [37.84, -122.52, 0.032, 0.04, 5, 0.8] },
  { dateIso: '2026-03-29T07:20:00', name: 'Sunday Long Run', type: 'Run', distanceMeters: 16400, movingTimeSec: 5340, elevationGainMeters: 215, routeSeed: [37.77, -122.49, 0.022, 0.028, 2, 1.5] },
  { dateIso: '2026-04-06T06:35:00', name: 'Easy Recovery Jog', type: 'Run', distanceMeters: 5100, movingTimeSec: 1740, elevationGainMeters: 30 },
  { dateIso: '2026-04-07T06:45:00', name: 'Morning Strides', type: 'Run', distanceMeters: 6400, movingTimeSec: 2040, elevationGainMeters: 42 },
  { dateIso: '2026-04-08T06:30:00', name: 'Midweek Threshold', type: 'Run', distanceMeters: 9200, movingTimeSec: 2790, elevationGainMeters: 78, routeSeed: [37.79, -122.44, 0.015, 0.019, 3, 2.4] },
  { dateIso: '2026-04-09T17:45:00', name: 'Evening Shakeout Walk', type: 'Walk', distanceMeters: 4100, movingTimeSec: 2650, elevationGainMeters: 55 },
  { dateIso: '2026-04-10T06:50:00', name: 'Friday Spin', type: 'Ride', distanceMeters: 24500, movingTimeSec: 3420, elevationGainMeters: 290 },
  { dateIso: '2026-04-11T07:00:00', name: 'Park Half Marathon Effort', type: 'Run', distanceMeters: 21240, movingTimeSec: 6480, elevationGainMeters: 260, routeSeed: [37.768, -122.482, 0.025, 0.032, 4, 0.7] },
  { dateIso: '2026-04-12T08:10:00', name: 'Coffee Ride', type: 'Ride', distanceMeters: 29800, movingTimeSec: 4100, elevationGainMeters: 330 },
  { dateIso: '2026-04-22T06:40:00', name: 'Bayfront Progression', type: 'Run', distanceMeters: 11200, movingTimeSec: 3410, elevationGainMeters: 64 },
  { dateIso: '2026-05-09T06:55:00', name: 'Canyon Climb Ride', type: 'Ride', distanceMeters: 58400, movingTimeSec: 8420, elevationGainMeters: 1180, routeSeed: [37.88, -122.61, 0.038, 0.044, 3, 1.9] },
  { dateIso: '2026-05-23T07:15:00', name: 'Trail 12K', type: 'Run', distanceMeters: 12100, movingTimeSec: 4290, elevationGainMeters: 370 },
  { dateIso: '2026-06-14T06:45:00', name: 'Solstice Mile Repeats', type: 'Run', distanceMeters: 9600, movingTimeSec: 2880, elevationGainMeters: 52 },
  { dateIso: '2026-07-04T07:10:00', name: 'Firecracker 10K', type: 'Run', distanceMeters: 10050, movingTimeSec: 2940, elevationGainMeters: 95, routeSeed: [37.802, -122.43, 0.017, 0.022, 2, 2.7] },
  { dateIso: '2026-08-16T07:30:00', name: 'Alpine Ridge Trek', type: 'Hike', distanceMeters: 14800, movingTimeSec: 9100, elevationGainMeters: 920 },
  { dateIso: '2026-09-12T06:40:00', name: 'Autumn Crisp 14K', type: 'Run', distanceMeters: 14200, movingTimeSec: 4410, elevationGainMeters: 185 },
  { dateIso: '2026-10-03T06:50:00', name: 'Fog City Ride', type: 'Ride', distanceMeters: 46200, movingTimeSec: 6320, elevationGainMeters: 610 },
  { dateIso: '2026-10-18T07:05:00', name: 'City Marathon Tune-Up', type: 'Run', distanceMeters: 24400, movingTimeSec: 7620, elevationGainMeters: 310, routeSeed: [37.78, -122.45, 0.026, 0.031, 5, 1.2] },
  { dateIso: '2026-11-08T06:45:00', name: 'Crisp Morning 8K', type: 'Run', distanceMeters: 8100, movingTimeSec: 2510, elevationGainMeters: 66 },
  { dateIso: '2026-12-06T07:20:00', name: 'Winter Base Ride', type: 'Ride', distanceMeters: 38900, movingTimeSec: 5340, elevationGainMeters: 480 },
  // 2025 baseline rows for 2025 vs 2026 comparison
  { dateIso: '2025-02-09T07:00:00', name: 'Winter 5K', type: 'Run', distanceMeters: 5200, movingTimeSec: 1740, elevationGainMeters: 45 },
  { dateIso: '2025-03-16T07:15:00', name: 'Spring Loop Ride', type: 'Ride', distanceMeters: 28400, movingTimeSec: 4200, elevationGainMeters: 310 },
  { dateIso: '2025-04-20T07:00:00', name: 'City 10K', type: 'Run', distanceMeters: 10100, movingTimeSec: 3250, elevationGainMeters: 95 },
  { dateIso: '2025-05-18T08:00:00', name: 'Valley Hike', type: 'Hike', distanceMeters: 9600, movingTimeSec: 6100, elevationGainMeters: 520 },
  { dateIso: '2025-06-22T07:00:00', name: 'Summer Tempo', type: 'Run', distanceMeters: 7800, movingTimeSec: 2490, elevationGainMeters: 62 },
  { dateIso: '2025-07-19T07:30:00', name: 'Bay Trail Ride', type: 'Ride', distanceMeters: 35600, movingTimeSec: 5120, elevationGainMeters: 430 },
  { dateIso: '2025-08-10T07:10:00', name: 'Morning 8K', type: 'Run', distanceMeters: 8100, movingTimeSec: 2640, elevationGainMeters: 70 },
  { dateIso: '2025-09-14T07:00:00', name: 'Fall Kickoff 10K', type: 'Run', distanceMeters: 10100, movingTimeSec: 3120, elevationGainMeters: 110, routeSeed: [37.795, -122.46, 0.018, 0.022, 3, 0.5] },
  { dateIso: '2025-10-19T07:30:00', name: 'Coastal Century Prep', type: 'Ride', distanceMeters: 64500, movingTimeSec: 9100, elevationGainMeters: 1040, routeSeed: [37.85, -122.55, 0.035, 0.045, 4, 1.7] },
  { dateIso: '2025-11-16T07:20:00', name: 'Park Run 6K', type: 'Run', distanceMeters: 6200, movingTimeSec: 1980, elevationGainMeters: 48 },
  { dateIso: '2025-12-07T07:30:00', name: 'Year-End Ride', type: 'Ride', distanceMeters: 31200, movingTimeSec: 4650, elevationGainMeters: 390 },
];

export function createDemoArchive(): LoadedArchive {
  const routesByActivityId = new Map<string, RoutePoint[]>();
  const activities: ParsedActivity[] = DEMO_SPECS.map((spec, idx) => {
    const id = `demo-${idx + 1}`;
    // Parse spec.dateIso as local time directly so demo matches user's local hours cleanly
    const dt = new Date(spec.dateIso);
    const localParts = toLocalDateParts(dt.getTime());

    if (spec.routeSeed) {
      const [cLat, cLon, rLat, rLon, lobes, phase] = spec.routeSeed;
      const raw = generateLoopRoute(cLat, cLon, rLat, rLon, lobes, phase);
      const trimmed = trimRoutePrivacy(raw, 200);
      if (trimmed.length >= 4) {
        routesByActivityId.set(id, trimmed);
      }
    }

    return {
      id,
      name: spec.name,
      type: spec.type,
      ...localParts,
      distanceMeters: spec.distanceMeters,
      movingTimeSec: spec.movingTimeSec,
      elapsedTimeSec: Math.round(spec.movingTimeSec * 1.06),
      elevationGainMeters: spec.elevationGainMeters,
      commute: false,
    };
  });

  const yearCounts = new Map<number, number>();
  for (const a of activities) {
    yearCounts.set(a.localYear, (yearCounts.get(a.localYear) ?? 0) + 1);
  }
  const years = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);

  return {
    profile: {
      firstName: 'Jordan',
      lastName: 'Vance',
      fullName: 'Jordan Vance',
      city: 'San Francisco',
      country: 'United States',
    },
    preferences: {
      measurementPreference: 'metric',
      datePreference: 'mm/dd/YYYY',
    },
    activities,
    years,
    routesByActivityId,
    routeStats: {
      found: routesByActivityId.size,
      parsed: routesByActivityId.size,
      skipped: 0,
    },
    isDemo: true,
  };
}
