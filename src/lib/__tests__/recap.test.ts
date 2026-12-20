import { describe, expect, it } from 'vitest';
import { ParsedActivity, RoutePoint } from '../../types/strava';
import {
  buildYearRecap,
  computeLongestStreak,
  computeWeeklyConsistency,
  pickAthletePersonality,
} from '../recapEngine';

function makeActivity(overrides: Partial<ParsedActivity> & { localDateKey: string }): ParsedActivity {
  const [y, m, d] = overrides.localDateKey.split('-').map(Number);
  const hour = overrides.localHour ?? 7;
  const ms = Date.UTC(y, m - 1, d, hour, 0, 0);
  const dt = new Date(ms);
  return {
    id: overrides.id ?? `${overrides.localDateKey}-${hour}`,
    name: overrides.name ?? 'Morning Run',
    type: overrides.type ?? 'Run',
    timestampMs: ms,
    localYear: y,
    localMonth: m - 1,
    localDay: d,
    localWeekday: overrides.localWeekday ?? dt.getUTCDay(),
    localHour: hour,
    localDateKey: overrides.localDateKey,
    distanceMeters: overrides.distanceMeters ?? 5000,
    movingTimeSec: overrides.movingTimeSec ?? 1800,
    elapsedTimeSec: overrides.elapsedTimeSec ?? 1900,
    elevationGainMeters: overrides.elevationGainMeters ?? 25,
    commute: false,
  };
}

describe('recapEngine', () => {
  it('computes longest consecutive daily streak across month boundaries', () => {
    const activities = [
      makeActivity({ localDateKey: '2026-01-30' }),
      makeActivity({ localDateKey: '2026-01-31' }),
      makeActivity({ localDateKey: '2026-01-31', id: 'dup-day' }), // same day shouldn't double-count
      makeActivity({ localDateKey: '2026-02-01' }),
      makeActivity({ localDateKey: '2026-02-02' }),
      makeActivity({ localDateKey: '2026-02-10' }),
    ];

    const streak = computeLongestStreak(activities);
    expect(streak).toEqual({
      days: 4,
      startDateKey: '2026-01-30',
      endDateKey: '2026-02-02',
    });
  });

  it('computes weekly consistency (>= 1 activity per week) across weeks in 2026', () => {
    const activities = [
      makeActivity({ localDateKey: '2026-03-02' }), // Week 10 (Mon Mar 2)
      makeActivity({ localDateKey: '2026-03-04' }), // same week -> still 1 active week
      makeActivity({ localDateKey: '2026-03-10' }), // Week 11
      makeActivity({ localDateKey: '2026-03-22' }), // Week 12 (Sun Mar 22)
      makeActivity({ localDateKey: '2026-04-06' }), // Week 15 (gap breaks streak)
    ];

    const weekly = computeWeeklyConsistency(activities, 2026);
    expect(weekly.activeWeeksCount).toBe(4);
    expect(weekly.longestWeeklyStreak).toBe(3);
    expect(weekly.totalWeeksInYear).toBeGreaterThanOrEqual(52);
  });

  it('hides routes slide when no routes exist and never produces NaN', () => {
    const activities = [
      makeActivity({
        localDateKey: '2026-05-01',
        distanceMeters: 0,
        elevationGainMeters: 0,
        movingTimeSec: 2400,
        type: 'WeightTraining',
      }),
    ];

    const recap = buildYearRecap({
      year: 2026,
      athleteName: 'Sam',
      allActivities: activities,
      routesByActivityId: new Map<string, RoutePoint[]>(),
    });

    expect(recap.visibleSlides).not.toContain('routes');
    expect(recap.visibleSlides).not.toContain('peaks'); // no distance and no elevation
    expect(recap.longestActivity).toBeNull();
    expect(recap.biggestClimb).toBeNull();
    expect(Number.isNaN(recap.totalDistanceMeters)).toBe(false);
    expect(Number.isNaN(recap.totalElevationGainMeters)).toBe(false);
  });

  it('selects deterministic athlete personality rules', () => {
    const dawnActivities = Array.from({ length: 5 }, (_, i) =>
      makeActivity({ localDateKey: `2026-03-0${i + 1}`, localHour: 6 })
    );
    const dawn = pickAthletePersonality({
      activities: dawnActivities,
      totalDistanceMeters: 25000,
      totalElevationGainMeters: 100,
      sportsCount: 1,
      longestStreakDays: 5,
    });
    expect(dawn.id).toBe('dawn_patrol');

    const climberActivities = Array.from({ length: 4 }, (_, i) =>
      makeActivity({
        localDateKey: `2026-04-0${i + 1}`,
        localHour: 13,
        elevationGainMeters: 400,
      })
    );
    const climber = pickAthletePersonality({
      activities: climberActivities,
      totalDistanceMeters: 20000,
      totalElevationGainMeters: 1600,
      sportsCount: 1,
      longestStreakDays: 4,
    });
    expect(climber.id).toBe('mountain_goat');
  });

  it('excludes comparison and personality slides per 2026 Wrapped flow', () => {
    const activities = [
      makeActivity({ localDateKey: '2025-05-01', distanceMeters: 5000, movingTimeSec: 1800, elevationGainMeters: 50 }),
      makeActivity({ localDateKey: '2026-05-01', distanceMeters: 7500, movingTimeSec: 2400, elevationGainMeters: 100 }),
      makeActivity({ localDateKey: '2026-05-08', distanceMeters: 7500, movingTimeSec: 2400, elevationGainMeters: 100 }),
    ];

    const recap = buildYearRecap({
      year: 2026,
      athleteName: 'Sam',
      allActivities: activities,
      routesByActivityId: new Map<string, RoutePoint[]>(),
    });

    expect(recap.visibleSlides).not.toContain('comparison');
    expect(recap.visibleSlides).not.toContain('personality');
    expect(recap.visibleSlides).toContain('summary');
    expect(recap.comparisons.distanceText).toContain('5K');
    expect(recap.comparisons.elevationText).toContain('200 m');
    expect(recap.punchlines.totalsHeadline).toBeTruthy();
  });

  it('builds a shared-bounds combined city heatmap from multiple routes', () => {
    const r1 = Array.from({ length: 10 }, (_, i) => ({ lat: 13.0 + i * 0.001, lon: 80.2 }));
    const r2 = Array.from({ length: 10 }, (_, i) => ({ lat: 13.002 + i * 0.001, lon: 80.203 }));
    const distant = Array.from({ length: 10 }, (_, i) => ({ lat: 37.7 + i * 0.001, lon: -122.4 }));

    const activities = [
      makeActivity({ id: 'a1', localDateKey: '2026-04-01' }),
      makeActivity({ id: 'a2', localDateKey: '2026-04-02' }),
      makeActivity({ id: 'a3', localDateKey: '2026-04-03' }),
    ];
    const map = new Map<string, RoutePoint[]>([
      ['a1', r1],
      ['a2', r2],
      ['a3', distant],
    ]);

    const recap = buildYearRecap({
      year: 2026,
      athleteName: 'Sam',
      allActivities: activities,
      routesByActivityId: map,
    });

    expect(recap.combinedHeatmap.routeCount).toBe(2); // distant city outlier filtered out
    expect(recap.combinedHeatmap.tracks).toHaveLength(2);
    expect(recap.combinedHeatmap.tracks.flat().every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)).toBe(true);
  });
});
