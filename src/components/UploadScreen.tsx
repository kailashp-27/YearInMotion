import React, { useRef, useState } from 'react';
import { Upload, ChevronDown, AlertCircle, Zap, User } from 'lucide-react';
import { MeasurementUnit } from '../types/strava';
import { SportGlyph, SweepingOrangeRibbon, YearInMotionLockup } from './BrandMotifs';

interface UploadScreenProps {
  isLoading: boolean;
  progressText: string;
  progressRatio: number;
  errorMessage: string | null;
  athleteName: string;
  unit: MeasurementUnit;
  onAthleteNameChange: (name: string) => void;
  onUnitChange: (unit: MeasurementUnit) => void;
  onFileSelected: (file: File) => void;
}

export const UploadScreen: React.FC<UploadScreenProps> = ({
  isLoading,
  progressText,
  progressRatio,
  errorMessage,
  athleteName,
  unit,
  onAthleteNameChange,
  onUnitChange,
  onFileSelected,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  return (
    <main className="app-shell">
      <div className="app-container">
        <section className="hero-banner">
          <svg
            viewBox="0 0 320 220"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: -40,
              bottom: -55,
              width: 240,
              height: 180,
              opacity: 0.14,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          >
            {[46, 68, 90, 112, 134].map((rx, idx) => (
              <ellipse
                key={rx}
                cx="150"
                cy="115"
                rx={rx}
                ry={rx * 0.56}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1"
                transform={`rotate(${-18 + idx * 4} 150 115)`}
              />
            ))}
          </svg>
          <SweepingOrangeRibbon variant="scurve" strokeWidth={42} opacity={0.9} />
          <div className="hero-banner-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <YearInMotionLockup inverted subtitle="2026 Wrapped" />
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: '#FFD200',
                  color: '#0B0B0D',
                  fontWeight: 800,
                  fontSize: 11,
                  padding: '5px 10px',
                  borderRadius: 999,
                  letterSpacing: '0.04em',
                }}
              >
                <Zap size={12} fill="currentColor" />
                2026
              </span>
            </div>

            <h1
              className="font-display"
              style={{
                margin: '20px 0 10px',
                fontSize: 'clamp(36px, 8.5vw, 46px)',
                fontWeight: 800,
                lineHeight: 0.96,
              }}
            >
              Your 2026 Year
              <br />
              in Motion.
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.45,
                color: 'rgba(255,255,255,0.88)',
                maxWidth: 380,
              }}
            >
              Drop your Strava export ZIP to watch an animated 2026 recap with weekly
              consistency, interactive GPS traces, and a 1080×1920 poster.
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}>
              {['Run', 'Ride', 'Hike', 'Swim', 'WeightTraining'].map((sp) => (
                <span
                  key={sp}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SportGlyph sport={sp} size={15} color="#FFFFFF" />
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="card-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Quick-Edit Name & Units before dropping ZIP */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end' }}>
            <div>
              <label
                htmlFor="upload-name-input"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: 'var(--text-muted)',
                  marginBottom: 6,
                }}
              >
                <User size={12} /> Display Name
              </label>
              <input
                id="upload-name-input"
                type="text"
                value={athleteName}
                placeholder="Auto-read from profile.csv"
                maxLength={32}
                disabled={isLoading}
                onChange={(e) => onAthleteNameChange(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 600,
                  outline: 'none',
                }}
              />
            </div>

            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: 'var(--text-muted)',
                  marginBottom: 6,
                }}
              >
                Units
              </div>
              <div
                style={{
                  display: 'flex',
                  background: 'var(--surface-2)',
                  borderRadius: 12,
                  padding: 3,
                  border: '1px solid var(--border)',
                }}
              >
                {(['metric', 'imperial'] as MeasurementUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    disabled={isLoading}
                    onClick={() => onUnitChange(u)}
                    style={{
                      border: 'none',
                      borderRadius: 9,
                      padding: '7px 12px',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: unit === u ? '#FC4C02' : 'transparent',
                      color: unit === u ? '#FFFFFF' : 'var(--text-muted)',
                    }}
                  >
                    {u === 'metric' ? 'KM' : 'MI'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            style={{ display: 'none' }}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            role="button"
            tabIndex={0}
            aria-label="Upload your Strava export ZIP file"
            className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
            onClick={() => !isLoading && inputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (!isLoading) handleFiles(e.dataTransfer.files);
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 999,
                background: 'rgba(252, 76, 2, 0.16)',
                color: '#FC4C02',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Upload size={22} />
            </div>

            {isLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{progressText || 'Parsing ZIP…'}</div>
                <div
                  style={{
                    height: 6,
                    width: '100%',
                    borderRadius: 99,
                    background: 'rgba(255,255,255,0.1)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.max(8, Math.round(progressRatio * 100))}%`,
                      background: '#FC4C02',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                  Drop your Strava export <span style={{ color: '#FC4C02' }}>.zip</span> here
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  or click to choose a file — reads <code>activities.csv</code> &amp; GPX / TCX / FIT
                  routes
                </div>
              </>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#FCA5A5',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 13,
                lineHeight: 1.4,
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={isLoading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={16} />
            Choose ZIP
          </button>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '2px 2px',
              cursor: 'pointer',
            }}
          >
            <span>How do I get my Strava export ZIP?</span>
            <ChevronDown
              size={16}
              style={{
                transform: showGuide ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease',
              }}
            />
          </button>

          {showGuide && (
            <ol
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: 12.5,
                lineHeight: 1.55,
                color: 'rgba(255,255,255,0.75)',
              }}
            >
              <li>
                Open Strava on the web → <strong>Settings → My Account</strong>.
              </li>
              <li>
                Under <strong>Download or Delete Your Account</strong>, click{' '}
                <strong>Get Started</strong> and request your archive.
              </li>
              <li>
                Download the ZIP link Strava emails you and drop that ZIP file right here.
              </li>
            </ol>
          )}
        </section>
      </div>

      <footer className="app-footer">Not affiliated with Strava.</footer>
    </main>
  );
};
