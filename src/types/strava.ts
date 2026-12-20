export type MeasurementUnit = 'metric' | 'imperial';

export interface ParsedProfile {
  firstName: string;
  lastName: string;
  fullName: string;
  city?: string;
  country?: string;
  avatarDataUrl?: string;
}

export interface GeneralPreferences {
  measurementPreference: MeasurementUnit;
  datePreference?: string;
}

export interface ParsedActivity {
  id: string;
  name: string;
  type: string;
  /** UTC epoch milliseconds */
  timestampMs: number;
  /** Local calendar components converted from UTC */
  localYear: number;
  /** 0-11 */
  localMonth: number;
  /** 1-31 */
  localDay: number;
  /** 0 (Sun) - 6 (Sat) */
  localWeekday: number;
  /** 0-23 */
  localHour: number;
  /** YYYY-MM-DD in local time */
  localDateKey: string;
  /** Distance in meters (>= 0) */
  distanceMeters: number;
  /** Moving time in seconds (>= 0) */
  movingTimeSec: number;
  /** Elapsed time in seconds (>= 0) */
  elapsedTimeSec: number;
  /** Elevation gain in meters (>= 0) */
  elevationGainMeters: number;
  /** Relative path inside the ZIP, e.g. "activities/21326588648.gpx" */
  filename?: string;
  commute: boolean;
}

export interface RoutePoint {
  lat: number;
  lon: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export type PosterThemeId = 'orange' | 'volt' | 'ice' | 'mono';

export interface ParsedRoute {
  activityId: string;
  activityName: string;
  activityType: string;
  timestampMs: number;
  distanceMeters: number;
  movingTimeSec: number;
  elevationGainMeters: number;
  /** Privacy-trimmed GPS points */
  points: RoutePoint[];
  /** Aspect-preserved [0..1] normalized points for rendering */
  normalized: NormalizedPoint[];
}

export interface SportBreakdownItem {
  type: string;
  count: number;
  distanceMeters: number;
  movingTimeSec: number;
  percentage: number;
}

export interface MonthBucket {
  monthIndex: number;
  label: string;
  shortLabel: string;
  count: number;
  distanceMeters: number;
  movingTimeSec: number;
}

export interface WeekdayStat {
  weekdayIndex: number;
  label: string;
  shortLabel: string;
  count: number;
  distanceMeters: number;
}

export type TimeOfDayBucketId = 'early_bird' | 'morning' | 'afternoon' | 'evening' | 'night_owl';

export interface TimeOfDayStat {
  id: TimeOfDayBucketId;
  label: string;
  windowLabel: string;
  count: number;
}

export interface StreakResult {
  days: number;
  startDateKey: string;
  endDateKey: string;
}

export interface WeeklyConsistencyResult {
  longestWeeklyStreak: number;
  activeWeeksCount: number;
  totalWeeksInYear: number;
  /** Activity count per week index (0..52) within the year */
  weeklyActivityCounts: number[];
  streakStartWeek: number;
  streakEndWeek: number;
}

export interface PersonalityResult {
  id: string;
  title: string;
  subtitle: string;
  reason: string;
  icon: 'sunrise' | 'mountain' | 'flame' | 'compass' | 'zap' | 'moon' | 'award';
}

export type SlideId =
  | 'intro'
  | 'totals'
  | 'sports'
  | 'peaks'
  | 'months'
  | 'streak'
  | 'habits'
  | 'routes'
  | 'summary';

export interface YearComparison {
  prevYear: number;
  prevActivities: number;
  prevDistanceMeters: number;
  prevMovingTimeSec: number;
  prevElevationGainMeters: number;
  activitiesDeltaPct: number | null;
  distanceDeltaPct: number | null;
  timeDeltaPct: number | null;
  elevationDeltaPct: number | null;
  headline: string;
  subline: string;
}

export interface YearRecap {
  year: number;
  athleteName: string;
  avatarDataUrl?: string;
  totalActivities: number;
  totalDistanceMeters: number;
  totalMovingTimeSec: number;
  avgMovingTimeSec: number;
  totalElevationGainMeters: number;
  sports: SportBreakdownItem[];
  longestActivity: ParsedActivity | null;
  biggestClimb: ParsedActivity | null;
  months: MonthBucket[];
  topMonth: MonthBucket | null;
  weekdays: WeekdayStat[];
  favouriteWeekday: WeekdayStat | null;
  timeOfDayBuckets: TimeOfDayStat[];
  favouriteTimeOfDay: TimeOfDayStat | null;
  peakHourWindow: string;
  longestStreak: StreakResult | null;
  weeklyConsistency: WeeklyConsistencyResult;
  prevYearComparison: YearComparison | null;
  comparisons: {
    distanceText: string | null;
    elevationText: string | null;
    timeText: string | null;
  };
  punchlines: {
    totalsHeadline: string;
    peaksHeadline: string;
    monthsHeadline: string;
  };
  routes: ParsedRoute[];
  combinedHeatmap: {
    tracks: NormalizedPoint[][];
    routeCount: number;
  };
  personality: PersonalityResult;
  visibleSlides: SlideId[];
  isDemo: boolean;
}

export interface LoadedArchive {
  profile: ParsedProfile;
  preferences: GeneralPreferences;
  activities: ParsedActivity[];
  years: { year: number; count: number }[];
  routesByActivityId: Map<string, RoutePoint[]>;
  routeStats: {
    found: number;
    parsed: number;
    skipped: number;
  };
  isDemo: boolean;
}
