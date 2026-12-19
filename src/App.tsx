import React, { useMemo, useState } from 'react';
import { LoadedArchive, MeasurementUnit } from './types/strava';
import { loadStravaZip } from './lib/zipLoader';
import { createDemoArchive } from './lib/demoData';
import { buildYearRecap } from './lib/recapEngine';
import { UploadScreen } from './components/UploadScreen';
import { StoryPlayer } from './components/StoryPlayer';

const WRAPPED_YEAR = 2026;

export const App: React.FC = () => {
  const [archive, setArchive] = useState<LoadedArchive | null>(null);
  const [athleteName, setAthleteName] = useState('');
  const [unit, setUnit] = useState<MeasurementUnit>('metric');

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
      setAthleteName(loaded.profile.fullName || loaded.profile.firstName || 'Athlete');
      setUnit(loaded.preferences.measurementPreference);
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

  const handleTryDemo = () => {
    setErrorMessage(null);
    const demo = createDemoArchive();
    setArchive(demo);
    setAthleteName(demo.profile.fullName);
    setUnit(demo.preferences.measurementPreference);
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
      <StoryPlayer
        recap={recap}
        unit={unit}
        onClose={() => {
          setArchive(null);
          setErrorMessage(null);
        }}
      />
    );
  }

  return (
    <UploadScreen
      isLoading={isLoading}
      progressText={progressText}
      progressRatio={progressRatio}
      errorMessage={errorMessage}
      onFileSelected={handleFileSelected}
      onTryDemo={handleTryDemo}
    />
  );
};

export default App;
