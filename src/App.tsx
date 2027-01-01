import React, { lazy, Suspense, useMemo, useState } from 'react';
import { LoadedArchive, MeasurementUnit } from './types/strava';
import { buildYearRecap } from './lib/recapEngine';
import { UploadScreen } from './components/UploadScreen';

const StoryPlayer = lazy(() =>
  import('./components/StoryPlayer').then((m) => ({ default: m.StoryPlayer }))
);

const WRAPPED_YEAR = 2026;

export const App: React.FC = () => {
  const [archive, setArchive] = useState<LoadedArchive | null>(null);
  const [athleteName, setAthleteName] = useState('');
  const [unit, setUnit] = useState<MeasurementUnit>('metric');
  const [unitTouched, setUnitTouched] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressRatio, setProgressRatio] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setIsLoading(true);
    setProgressText('Reading ZIP file…');
    setProgressRatio(0.08);

    try {
      const { loadStravaZip } = await import('./lib/zipLoader');
      const loaded = await loadStravaZip(file, (msg, ratio) => {
        setProgressText(msg);
        setProgressRatio(ratio);
      });
      const count2026 = loaded.activities.filter((a) => a.localYear === WRAPPED_YEAR).length;
      if (count2026 === 0) {
        setErrorMessage(
          `No activities from ${WRAPPED_YEAR} were found in activities.csv. This app is built exclusively for ${WRAPPED_YEAR} Wrapped.`
        );
        return;
      }

      setArchive(loaded);
      if (!athleteName.trim()) {
        setAthleteName(loaded.profile.fullName || loaded.profile.firstName || 'Athlete');
      }
      if (!unitTouched) {
        setUnit(loaded.preferences.measurementPreference);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not read that ZIP file. Make sure it is a valid Strava export archive.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const recap = useMemo(() => {
    if (!archive) return null;
    return buildYearRecap({
      year: WRAPPED_YEAR,
      athleteName,
      avatarDataUrl: archive.profile.avatarDataUrl,
      allActivities: archive.activities,
      routesByActivityId: archive.routesByActivityId,
      isDemo: archive.isDemo,
    });
  }, [archive, athleteName]);

  if (archive && recap && recap.visibleSlides.length > 0) {
    return (
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '100dvh',
              background: '#060607',
              color: 'rgba(255,255,255,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: '0.02em',
            }}
          >
            Loading your 2026 story…
          </div>
        }
      >
        <StoryPlayer
          recap={recap}
          unit={unit}
          onUnitChange={(u) => {
            setUnit(u);
            setUnitTouched(true);
          }}
          onClose={() => {
            setArchive(null);
            setErrorMessage(null);
          }}
        />
      </Suspense>
    );
  }

  return (
    <UploadScreen
      isLoading={isLoading}
      progressText={progressText}
      progressRatio={progressRatio}
      errorMessage={errorMessage}
      athleteName={athleteName}
      unit={unit}
      onAthleteNameChange={setAthleteName}
      onUnitChange={(u) => {
        setUnit(u);
        setUnitTouched(true);
      }}
      onFileSelected={handleFileSelected}
    />
  );
};

export default App;
