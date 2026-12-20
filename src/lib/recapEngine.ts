import {
  MonthBucket,
  ParsedActivity,
  ParsedRoute,
  PersonalityResult,
  RoutePoint,
  SlideId,
  SportBreakdownItem,
  StreakResult,
  TimeOfDayBucketId,
  TimeOfDayStat,
  WeekdayStat,
  WeeklyConsistencyResult,
  YearComparison,
  YearRecap,
} from '../types/strava';
import {
  downsamplePoints,
  normalizeCombinedCityRoutes,
  normalizeRoutePoints,
} from './routeParser';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const TIME_BUCKETS: { id: TimeOfDayBucketId; label: string; windowLabel: string }[] = [
  { id: 'early_bird', label: 'Early Bird', windowLabel: '4 AM – 8 AM' },
  { id: 'morning', label: 'Morning', windowLabel: '8 AM – 12 PM' },
  { id: 'afternoon', label: 'Afternoon', windowLabel: '12 PM – 5 PM' },
  { id: 'evening', label: 'Evening', windowLabel: '5 PM – 9 PM' },
  { id: 'night_owl', label: 'Night Owl', windowLabel: '9 PM – 4 AM' },
];

export function classifyTimeOfDay(hour: number): TimeOfDayBucketId {
  if (hour >= 4 && hour < 8) return 'early_bird';
  if (hour >= 8 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night_owl';
}

function dateKeyToUtcDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function computeLongestStreak(activities: ParsedActivity[]): StreakResult | null {
  if (activities.length === 0) return null;

  const uniqueKeys = Array.from(new Set(activities.map((a) => a.localDateKey))).sort();
  if (uniqueKeys.length === 0) return null;

  let bestLen = 1;
  let bestStart = uniqueKeys[0];
  let bestEnd = uniqueKeys[0];

  let curLen = 1;
  let curStart = uniqueKeys[0];
  let prevDayNum = dateKeyToUtcDayNumber(uniqueKeys[0]);

  for (let i = 1; i < uniqueKeys.length; i++) {
    const dayNum = dateKeyToUtcDayNumber(uniqueKeys[i]);
    if (dayNum === prevDayNum + 1) {
      curLen++;
    } else {
      curLen = 1;
      curStart = uniqueKeys[i];
    }
    if (curLen > bestLen) {
      bestLen = curLen;
      bestStart = curStart;
      bestEnd = uniqueKeys[i];
    }
    prevDayNum = dayNum;
  }

  return {
    days: bestLen,
    startDateKey: bestStart,
    endDateKey: bestEnd,
  };
}

/**
 * Computes Monday-start weekly consistency across the target year:
 * a week counts as active if it has >= 1 activity.
 */
export function computeWeeklyConsistency(
  activities: ParsedActivity[],
  year: number
): WeeklyConsistencyResult {
  const jan1DayNum = Math.floor(Date.UTC(year, 0, 1) / 86_400_000);
  const jan1MonOffset = (new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const week0MondayDayNum = jan1DayNum - jan1MonOffset;
  const totalWeeksInYear = 52;
  const weeklyActivityCounts = new Array<number>(totalWeeksInYear).fill(0);

  for (const act of activities) {
    if (act.localYear !== year) continue;
    const dayNum = dateKeyToUtcDayNumber(act.localDateKey);
    const weekIdx = Math.max(
      0,
      Math.min(totalWeeksInYear - 1, Math.floor((dayNum - week0MondayDayNum) / 7))
    );
    weeklyActivityCounts[weekIdx]++;
  }

  let activeWeeksCount = 0;
  let longestWeeklyStreak = 0;
  let curStreak = 0;
  let curStart = 0;
  let streakStartWeek = 0;
  let streakEndWeek = 0;

  for (let w = 0; w < totalWeeksInYear; w++) {
    if (weeklyActivityCounts[w] > 0) {
      activeWeeksCount++;
      if (curStreak === 0) curStart = w + 1;
      curStreak++;
      if (curStreak > longestWeeklyStreak) {
        longestWeeklyStreak = curStreak;
        streakStartWeek = curStart;
        streakEndWeek = w + 1;
      }
    } else {
      curStreak = 0;
    }
  }

  return {
    longestWeeklyStreak,
    activeWeeksCount,
    totalWeeksInYear,
    weeklyActivityCounts,
    streakStartWeek,
    streakEndWeek,
  };
}

export function pickAthletePersonality(params: {
  activities: ParsedActivity[];
  totalDistanceMeters: number;
  totalElevationGainMeters: number;
  sportsCount: number;
  longestStreakDays: number;
  longestWeeklyStreak?: number;
}): PersonalityResult {
  const {
    activities,
    totalDistanceMeters,
    totalElevationGainMeters,
    sportsCount,
    longestStreakDays,
    longestWeeklyStreak = 0,
  } = params;
  const total = activities.length;
  if (total === 0) {
    return {
      id: 'steady_mover',
      title: 'Steady Mover',
      subtitle: 'Showing up whenever the road calls.',
      reason: 'Every session counts.',
      icon: 'award',
    };
  }

  let dawnCount = 0;
  let nightCount = 0;
  let weekendCount = 0;
  const activeMonths = new Set<number>();

  for (const act of activities) {
    if (act.localHour >= 4 && act.localHour < 9) dawnCount++;
    if (act.localHour >= 20 || act.localHour < 4) nightCount++;
    if (act.localWeekday === 0 || act.localWeekday === 6) weekendCount++;
    activeMonths.add(act.localMonth);
  }

  const dawnPct = Math.round((dawnCount / total) * 100);
  const nightPct = Math.round((nightCount / total) * 100);
  const weekendPct = Math.round((weekendCount / total) * 100);
  const avgElev = totalElevationGainMeters / total;
  const avgDistKm = totalDistanceMeters / 1000 / total;
  const totalDistKm = totalDistanceMeters / 1000;

  if (dawnCount / total >= 0.45) {
    return {
      id: 'dawn_patrol',
      title: 'Dawn Patrol',
      subtitle: 'You own the quiet hours before the city wakes up.',
      reason: `${dawnPct}% of your workouts started between 4 AM and 9 AM.`,
      icon: 'sunrise',
    };
  }

  if (nightCount / total >= 0.35) {
    return {
      id: 'night_runner',
      title: 'Night Chaser',
      subtitle: 'Headlamps, streetlights, and late-evening momentum.',
      reason: `${nightPct}% of your sessions started after 8 PM or before 4 AM.`,
      icon: 'moon',
    };
  }

  if (avgElev >= 250 || totalElevationGainMeters >= 5000) {
    return {
      id: 'mountain_goat',
      title: 'Summit Seeker',
      subtitle: 'Flat routes are optional. Gravity is your sparring partner.',
      reason: `You climbed ${Math.round(totalElevationGainMeters).toLocaleString()} m total (${Math.round(avgElev)} m avg per session).`,
      icon: 'mountain',
    };
  }

  if (longestStreakDays >= 7 || longestWeeklyStreak >= 8 || (longestStreakDays >= 5 && total >= 20)) {
    return {
      id: 'streak_machine',
      title: 'Streak Machine',
      subtitle: 'Momentum is your superpower — you just kept showing up.',
      reason:
        longestWeeklyStreak >= 8
          ? `You stayed active ${longestWeeklyStreak} consecutive weeks in a row.`
          : `You strung together a ${longestStreakDays}-day consecutive streak.`,
      icon: 'flame',
    };
  }

  if (weekendCount / total >= 0.55) {
    return {
      id: 'weekend_warrior',
      title: 'Weekend Warrior',
      subtitle: 'Saving the biggest efforts for Saturday and Sunday.',
      reason: `${weekendPct}% of your activities happened on weekends.`,
      icon: 'zap',
    };
  }

  if (sportsCount >= 3) {
    return {
      id: 'multi_sport',
      title: 'All-Terrain Explorer',
      subtitle: 'One discipline is never enough for your calendar.',
      reason: `You logged ${sportsCount} different sport types this year.`,
      icon: 'compass',
    };
  }

  if (avgDistKm >= 8 || totalDistKm >= 1000) {
    return {
      id: 'distance_chaser',
      title: 'Long-Haul Cruiser',
      subtitle: 'Settling into a rhythm and eating up the kilometers.',
      reason: `You averaged ${avgDistKm.toFixed(1)} km across ${total} sessions.`,
      icon: 'award',
    };
  }

  return {
    id: 'steady_mover',
    title: 'Steady Mover',
    subtitle: 'Built on consistency, one honest session at a time.',
    reason: `You stayed active across ${activeMonths.size} ${activeMonths.size === 1 ? 'month' : 'months'} of the year.`,
    icon: 'award',
  };
}

function formatHourLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return '12am';
  if (h < 12) return `${h}am`;
  if (h === 12) return '12pm';
  return `${h - 12}pm`;
}

function pctDelta(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function computeYearComparison(
  allActivities: ParsedActivity[],
  year: number,
  currentTotals: {
    activities: number;
    distanceMeters: number;
    movingTimeSec: number;
    elevationGainMeters: number;
  }
): YearComparison | null {
  const prevYear = year - 1;
  const prevList = allActivities.filter((a) => a.localYear === prevYear);
  if (prevList.length === 0) return null;

  let prevDistanceMeters = 0;
  let prevMovingTimeSec = 0;
  let prevElevationGainMeters = 0;
  for (const a of prevList) {
    prevDistanceMeters += a.distanceMeters;
    prevMovingTimeSec += a.movingTimeSec;
    prevElevationGainMeters += a.elevationGainMeters;
  }

  const activitiesDeltaPct = pctDelta(currentTotals.activities, prevList.length);
  const distanceDeltaPct = pctDelta(currentTotals.distanceMeters, prevDistanceMeters);
  const timeDeltaPct = pctDelta(currentTotals.movingTimeSec, prevMovingTimeSec);
  const elevationDeltaPct = pctDelta(currentTotals.elevationGainMeters, prevElevationGainMeters);

  let headline = `Back for more in ${year}.`;
  let subline = `You logged ${currentTotals.activities} sessions vs ${prevList.length} in ${prevYear}.`;

  if (distanceDeltaPct !== null && distanceDeltaPct >= 20) {
    headline = `+${distanceDeltaPct}% more distance than ${prevYear}.`;
    subline = `You turned up the volume this year — pure forward momentum.`;
  } else if (activitiesDeltaPct !== null && activitiesDeltaPct >= 15) {
    headline = `${activitiesDeltaPct}% more sessions than ${prevYear}.`;
    subline = `Showing up more often built a stronger ${year}.`;
  } else if (distanceDeltaPct !== null && distanceDeltaPct >= 0) {
    headline = `Steady growth over ${prevYear}.`;
    subline = `Consistent mileage year after year.`;
  } else if (activitiesDeltaPct !== null && activitiesDeltaPct < 0) {
    headline = `Every ${year} mile still counted.`;
    subline = `A lighter calendar than ${prevYear}, with every effort tracked.`;
  }

  return {
    prevYear,
    prevActivities: prevList.length,
    prevDistanceMeters,
    prevMovingTimeSec,
    prevElevationGainMeters,
    activitiesDeltaPct,
    distanceDeltaPct,
    timeDeltaPct,
    elevationDeltaPct,
    headline,
    subline,
  };
}

export function buildYearRecap(params: {
  year: number;
  athleteName: string;
  avatarDataUrl?: string;
  allActivities: ParsedActivity[];
  routesByActivityId: Map<string, RoutePoint[]>;
  isDemo?: boolean;
}): YearRecap {
  const {
    year,
    athleteName,
    avatarDataUrl,
    allActivities,
    routesByActivityId,
    isDemo = false,
  } = params;
  const activities = allActivities
    .filter((a) => a.localYear === year)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  const totalActivities = activities.length;
  let totalDistanceMeters = 0;
  let totalMovingTimeSec = 0;
  let totalElevationGainMeters = 0;

  const sportMap = new Map<string, { count: number; distanceMeters: number; movingTimeSec: number }>();
  const months: MonthBucket[] = MONTH_NAMES.map((label, monthIndex) => ({
    monthIndex,
    label,
    shortLabel: MONTH_SHORT[monthIndex],
    count: 0,
    distanceMeters: 0,
    movingTimeSec: 0,
  }));
  const weekdays: WeekdayStat[] = WEEKDAY_NAMES.map((label, weekdayIndex) => ({
    weekdayIndex,
    label,
    shortLabel: WEEKDAY_SHORT[weekdayIndex],
    count: 0,
    distanceMeters: 0,
  }));
  const todMap = new Map<TimeOfDayBucketId, number>(TIME_BUCKETS.map((b) => [b.id, 0]));
  const hourCounts = new Array<number>(24).fill(0);

  let longestActivity: ParsedActivity | null = null;
  let biggestClimb: ParsedActivity | null = null;

  for (const act of activities) {
    totalDistanceMeters += act.distanceMeters;
    totalMovingTimeSec += act.movingTimeSec;
    totalElevationGainMeters += act.elevationGainMeters;
    if (act.localHour >= 0 && act.localHour < 24) {
      hourCounts[act.localHour]++;
    }

    const existingSport = sportMap.get(act.type) ?? {
      count: 0,
      distanceMeters: 0,
      movingTimeSec: 0,
    };
    existingSport.count++;
    existingSport.distanceMeters += act.distanceMeters;
    existingSport.movingTimeSec += act.movingTimeSec;
    sportMap.set(act.type, existingSport);

    const mBucket = months[act.localMonth];
    if (mBucket) {
      mBucket.count++;
      mBucket.distanceMeters += act.distanceMeters;
      mBucket.movingTimeSec += act.movingTimeSec;
    }

    const wBucket = weekdays[act.localWeekday];
    if (wBucket) {
      wBucket.count++;
      wBucket.distanceMeters += act.distanceMeters;
    }

    const todId = classifyTimeOfDay(act.localHour);
    todMap.set(todId, (todMap.get(todId) ?? 0) + 1);

    if (
      act.distanceMeters > 0 &&
      (!longestActivity || act.distanceMeters > longestActivity.distanceMeters)
    ) {
      longestActivity = act;
    }

    if (
      act.elevationGainMeters > 0 &&
      (!biggestClimb || act.elevationGainMeters > biggestClimb.elevationGainMeters)
    ) {
      biggestClimb = act;
    }
  }

  const sports: SportBreakdownItem[] = Array.from(sportMap.entries())
    .map(([type, data]) => ({
      type,
      count: data.count,
      distanceMeters: data.distanceMeters,
      movingTimeSec: data.movingTimeSec,
      percentage: totalActivities > 0 ? Math.round((data.count / totalActivities) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || b.distanceMeters - a.distanceMeters);

  const topMonth =
    totalActivities > 0
      ? [...months].sort((a, b) => b.count - a.count || b.distanceMeters - a.distanceMeters)[0]
      : null;

  const favouriteWeekday =
    totalActivities > 0
      ? [...weekdays].sort((a, b) => b.count - a.count || b.distanceMeters - a.distanceMeters)[0]
      : null;

  const timeOfDayBuckets: TimeOfDayStat[] = TIME_BUCKETS.map((b) => ({
    ...b,
    count: todMap.get(b.id) ?? 0,
  }));

  const favouriteTimeOfDay =
    totalActivities > 0
      ? [...timeOfDayBuckets].sort((a, b) => b.count - a.count)[0]
      : null;

  const longestStreak = computeLongestStreak(activities);
  const weeklyConsistency = computeWeeklyConsistency(activities, year);
  const avgMovingTimeSec =
    totalActivities > 0 ? Math.round(totalMovingTimeSec / totalActivities) : 0;

  let peakHour = 7;
  let peakHourCount = -1;
  hourCounts.forEach((cnt, h) => {
    if (cnt > peakHourCount) {
      peakHourCount = cnt;
      peakHour = h;
    }
  });
  const peakHourWindow =
    totalActivities > 0
      ? `${formatHourLabel(peakHour)}–${formatHourLabel(peakHour + 1)}`
      : '—';

  const prevYearComparison = computeYearComparison(allActivities, year, {
    activities: totalActivities,
    distanceMeters: totalDistanceMeters,
    movingTimeSec: totalMovingTimeSec,
    elevationGainMeters: totalElevationGainMeters,
  });

  // Build route art collage (sorted by distance descending so flagship routes appear first, up to 12)
  const routes: ParsedRoute[] = [];
  const activitiesWithRoutes = activities
    .filter((a) => {
      const pts = routesByActivityId.get(a.id);
      return Boolean(pts && pts.length >= 4);
    })
    .sort((a, b) => b.distanceMeters - a.distanceMeters)
    .slice(0, 12);

  for (const act of activitiesWithRoutes) {
    const rawPts = routesByActivityId.get(act.id);
    if (!rawPts) continue;
    const sampled = downsamplePoints(rawPts, 120);
    routes.push({
      activityId: act.id,
      activityName: act.name,
      activityType: act.type,
      timestampMs: act.timestampMs,
      distanceMeters: act.distanceMeters,
      movingTimeSec: act.movingTimeSec,
      elevationGainMeters: act.elevationGainMeters,
      points: sampled,
      normalized: normalizeRoutePoints(sampled),
    });
  }

  // Combined true city heatmap across all 2026 routes (up to 60 routes)
  const allYearRoutes = activities
    .map((a) => routesByActivityId.get(a.id))
    .filter((pts): pts is RoutePoint[] => Boolean(pts && pts.length >= 4))
    .slice(0, 60)
    .map((pts) => downsamplePoints(pts, 90));
  const combinedHeatmap = normalizeCombinedCityRoutes(allYearRoutes);

  // Deterministic relatable comparisons (no NaN)
  const marathons = totalDistanceMeters / 42_195;
  const fiveKs = totalDistanceMeters / 5_000;
  const distanceText =
    totalDistanceMeters <= 0
      ? null
      : marathons >= 1
      ? `That's ${marathons.toFixed(1)} marathons`
      : fiveKs >= 1
      ? `That's ${fiveKs.toFixed(1)} 5K runs end-to-end`
      : `${Math.round(totalDistanceMeters).toLocaleString()} meters of pure effort`;

  const everestPct = Math.round((totalElevationGainMeters / 8_848.86) * 100);
  const elevationText =
    totalElevationGainMeters <= 0
      ? null
      : everestPct >= 5
      ? `You climbed ${everestPct}% of Mount Everest`
      : `${Math.round(totalElevationGainMeters).toLocaleString()} m straight upward`;

  const hours = totalMovingTimeSec / 3_600;
  const flights = hours / 10.5;
  const movies = totalMovingTimeSec / (2 * 3_600);
  const timeText =
    totalMovingTimeSec <= 0
      ? null
      : flights >= 1
      ? `Enough hours to fly Chennai → London ${flights.toFixed(1)}×`
      : movies >= 1.5
      ? `Equal to ${Math.round(movies)} feature films in motion`
      : `${Math.round(totalMovingTimeSec / 60)} pure minutes moving`;

  // Dynamic data-driven punchlines
  let weekendCount = 0;
  for (const act of activities) {
    if (act.localWeekday === 0 || act.localWeekday === 6) weekendCount++;
  }
  const avgDistKm = totalActivities > 0 ? totalDistanceMeters / 1000 / totalActivities : 0;
  let totalsHeadline = 'Every session stacked up.';
  if (totalActivities > 0 && weekendCount / totalActivities >= 0.55) {
    totalsHeadline = 'Weekend warrior energy.';
  } else if (avgDistKm >= 4.0 && avgDistKm <= 6.2) {
    totalsHeadline = '5K specialist.';
  } else if (avgDistKm >= 12) {
    totalsHeadline = 'Built for the long haul.';
  } else if (totalActivities >= 40) {
    totalsHeadline = 'Relentless consistency.';
  }

  let peaksHeadline = 'Your standout efforts.';
  if (biggestClimb && biggestClimb.elevationGainMeters >= 500) {
    peaksHeadline = 'Built for big climbs.';
  } else if (longestActivity && longestActivity.distanceMeters >= 15_000) {
    peaksHeadline = 'Chasing the horizon.';
  } else if (longestActivity && longestActivity.distanceMeters >= 8_000) {
    peaksHeadline = 'Going the extra mile.';
  }

  const activeMonthsCount = months.filter((m) => m.count > 0).length;
  const avgPerActiveMonth = activeMonthsCount > 0 ? totalActivities / activeMonthsCount : 0;
  const ratio = topMonth && avgPerActiveMonth > 0 ? topMonth.count / avgPerActiveMonth : 1;
  const monthsHeadline = !topMonth
    ? 'Your monthly rhythm.'
    : ratio >= 1.45
    ? `${topMonth.label} was your peak — ${ratio.toFixed(1)}× your average month.`
    : `${topMonth.label} led the calendar.`;

  const personality = pickAthletePersonality({
    activities,
    totalDistanceMeters,
    totalElevationGainMeters,
    sportsCount: sports.length,
    longestStreakDays: longestStreak?.days ?? 0,
    longestWeeklyStreak: weeklyConsistency.longestWeeklyStreak,
  });

  const visibleSlides: SlideId[] = [];
  if (totalActivities > 0) {
    visibleSlides.push('intro', 'totals');
    if (sports.length > 0) visibleSlides.push('sports');
    if (longestActivity || biggestClimb) visibleSlides.push('peaks');
    visibleSlides.push('months');
    if (weeklyConsistency.activeWeeksCount >= 1) visibleSlides.push('streak');
    visibleSlides.push('habits');
    if (routes.length > 0) visibleSlides.push('routes');
    visibleSlides.push('summary');
  }

  return {
    year,
    athleteName: athleteName.trim() || 'Athlete',
    avatarDataUrl,
    totalActivities,
    totalDistanceMeters,
    totalMovingTimeSec,
    avgMovingTimeSec,
    totalElevationGainMeters,
    sports,
    longestActivity,
    biggestClimb,
    months,
    topMonth,
    weekdays,
    favouriteWeekday,
    timeOfDayBuckets,
    favouriteTimeOfDay,
    peakHourWindow,
    longestStreak,
    weeklyConsistency,
    prevYearComparison,
    comparisons: {
      distanceText,
      elevationText,
      timeText,
    },
    punchlines: {
      totalsHeadline,
      peaksHeadline,
      monthsHeadline,
    },
    routes,
    combinedHeatmap,
    personality,
    visibleSlides,
    isDemo,
  };
}
