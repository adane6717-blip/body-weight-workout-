import { useCallback, useEffect, useState } from 'react';
import { Calendar, LineChart, Maximize2, Minimize2, Settings, WifiOff, X } from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { WorkoutMode } from './components/WorkoutMode';
import { DAY_PLAN_MAP } from './data/schedule';
import { useFullscreen } from './hooks/useFullscreen';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  AppSettings,
  AppStateData,
  CompletionRecord,
  MainTab,
  MonthlyMeasurement,
  OptionalDocumentation,
  ProgressPhoto,
  WorkoutCode,
  WorkoutSession,
} from './types';
import { playSound } from './utils/audio';
import {
  clearAllData,
  createDefaultAppState,
  deleteDocumentation,
  deleteMeasurement,
  deletePhoto,
  formatStorageError,
  loadAppState,
  replaceAllData,
  saveCompletion,
  saveDocumentation,
  saveMeasurement,
  savePhoto,
  saveSettings,
  saveWorkoutSession,
} from './utils/storage';

interface ToastState {
  message: string;
  kind: 'info' | 'error';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('calendar');
  // Exercise details remain hidden until the user explicitly selects a calendar date
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [activeWorkout, setActiveWorkout] = useState<{
    dateKey: string;
    workoutCode: WorkoutCode;
  } | null>(null);
  const [state, setState] = useState<AppStateData>(() => createDefaultAppState());
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const isOnline = useOnlineStatus();
  const { isFullscreen, supported: fullscreenSupported, toggleFullscreen } = useFullscreen();

  const notify = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.kind === 'error' ? 6000 : 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let mounted = true;
    loadAppState().then(({ state: loaded, warning }) => {
      if (!mounted) return;
      setState(loaded);
      if (warning) setStorageWarning(warning);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Sync reduced motion and accent theme attributes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', state.settings.accentTheme);
    if (state.settings.reducedMotion === 'on') {
      root.setAttribute('data-reduced-motion', 'on');
    } else if (state.settings.reducedMotion === 'off') {
      root.setAttribute('data-reduced-motion', 'off');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [state.settings.accentTheme, state.settings.reducedMotion]);

  const handleUiClick = useCallback(() => {
    playSound('uiClick', state.settings.sound);
  }, [state.settings.sound]);

  const handleUpdateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setState((prev) => {
      const nextSettings = updater(prev.settings);
      saveSettings(nextSettings).catch((err) => {
        setStorageWarning(formatStorageError(err));
      });
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const handleToggleManualCompletion = useCallback((dateKey: string) => {
    setState((prev) => {
      const currentlyDone = Boolean(prev.completions[dateKey]?.completed);
      const plan = DAY_PLAN_MAP[dateKey];
      const record: CompletionRecord = {
        dateKey,
        completed: !currentlyDone,
        updatedAt: new Date().toISOString(),
        source: 'manual',
        workoutCode: plan?.workoutCode,
      };
      saveCompletion(record).catch((err) => setStorageWarning(formatStorageError(err)));
      return {
        ...prev,
        completions: { ...prev.completions, [dateKey]: record },
      };
    });
  }, []);

  const handleStartWorkout = useCallback((dateKey: string) => {
    const plan = DAY_PLAN_MAP[dateKey];
    if (!plan || !plan.workoutCode) return;
    setSelectedDateKey(null);
    setActiveWorkout({ dateKey, workoutCode: plan.workoutCode });
  }, []);

  const handleAutoCompleteSession = useCallback(
    (session: WorkoutSession) => {
      const record: CompletionRecord = {
        dateKey: session.dateKey,
        completed: true,
        updatedAt: session.finishedAt,
        source: 'auto',
        workoutCode: session.workoutCode,
      };

      setState((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
        completions: { ...prev.completions, [session.dateKey]: record },
      }));

      Promise.all([saveWorkoutSession(session), saveCompletion(record)])
        .then(() => notify(`Workout ${session.workoutCode} saved automatically.`))
        .catch((err) => {
          setStorageWarning(formatStorageError(err));
          notify('Could not save completed session locally.', 'error');
        });
    },
    [notify]
  );

  const handleSaveMeasurement = useCallback(
    (record: MonthlyMeasurement) => {
      setState((prev) => ({
        ...prev,
        measurements: { ...prev.measurements, [record.monthKey]: record },
      }));
      saveMeasurement(record).catch((err) => {
        setStorageWarning(formatStorageError(err));
        notify('Could not save measurement.', 'error');
      });
    },
    [notify]
  );

  const handleDeleteMeasurement = useCallback(
    (monthKey: string) => {
      setState((prev) => {
        const next = { ...prev.measurements };
        delete next[monthKey];
        return { ...prev, measurements: next };
      });
      deleteMeasurement(monthKey).catch((err) => setStorageWarning(formatStorageError(err)));
    },
    []
  );

  const handleSavePhoto = useCallback(
    (photo: ProgressPhoto) => {
      setState((prev) => ({ ...prev, photos: [photo, ...prev.photos] }));
      savePhoto(photo)
        .then(() => notify('Photo saved locally.'))
        .catch((err) => {
          setStorageWarning(formatStorageError(err));
          notify('Could not save photo.', 'error');
        });
    },
    [notify]
  );

  const handleDeletePhoto = useCallback((photoId: string) => {
    setState((prev) => ({ ...prev, photos: prev.photos.filter((p) => p.id !== photoId) }));
    deletePhoto(photoId).catch((err) => setStorageWarning(formatStorageError(err)));
  }, []);

  const handleSaveDocumentation = useCallback((doc: OptionalDocumentation) => {
    setState((prev) => ({
      ...prev,
      documentation: { ...prev.documentation, [doc.docKey]: doc },
    }));
    saveDocumentation(doc).catch((err) => setStorageWarning(formatStorageError(err)));
  }, []);

  const handleDeleteDocumentation = useCallback((docKey: string) => {
    setState((prev) => {
      const next = { ...prev.documentation };
      delete next[docKey];
      return { ...prev, documentation: next };
    });
    deleteDocumentation(docKey).catch((err) => setStorageWarning(formatStorageError(err)));
  }, []);

  const handleImportBackup = useCallback(async (data: AppStateData) => {
    try {
      await replaceAllData(data);
      setState(data);
      setStorageWarning(null);
    } catch (err) {
      setStorageWarning(formatStorageError(err));
      throw err;
    }
  }, []);

  const handleResetAllData = useCallback(async () => {
    try {
      await clearAllData();
      setState(createDefaultAppState());
      setStorageWarning(null);
    } catch (err) {
      setStorageWarning(formatStorageError(err));
      throw err;
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#090d13] text-slate-100 flex flex-col">
      {/* Clean Three-Zone Commercial Top Bar — Zero app name or personal branding */}
      <header className="sticky top-0 z-20 border-b border-[#1b2332] bg-[#0b0f17]/95">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-4 py-2.5 sm:gap-8 sm:px-6">
          {/* Zone 1: Minimal geometric mark + neutral year */}
          <div className="flex items-center gap-2.5 shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="13" width="5" height="9" rx="1.5" fill="#475569" />
              <rect x="9.5" y="8" width="5" height="14" rx="1.5" style={{ fill: 'var(--accent)' }} />
              <rect x="17" y="2" width="5" height="20" rx="1.5" style={{ fill: 'var(--accent)' }} />
            </svg>
            <span className="font-mono text-sm font-semibold text-slate-200 tabular-nums whitespace-nowrap shrink-0">
              2027
            </span>
          </div>

          {/* Zone 2: Exactly three primary navigation tabs */}
          <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
            {(
              [
                { id: 'calendar', label: 'Calendar', icon: Calendar },
                { id: 'progress', label: 'Progress', icon: LineChart },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    handleUiClick();
                    setActiveTab(id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap shrink-0 motion-safe-transition sm:px-4 ${
                    active
                      ? 'bg-[#171f2e] accent-text'
                      : 'text-slate-400 hover:bg-[#121824] hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Window controls (Fullscreen + optional Install) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => {
                  handleUiClick();
                  toggleFullscreen();
                }}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen (F11 / Esc)' : 'Fullscreen (F11 / Alt+Enter / Ctrl+Shift+F)'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#232d40] bg-[#121824] text-slate-300 hover:border-slate-400 hover:text-white motion-safe-transition"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-200">
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Offline — all workouts, sounds, and records operate locally.
          </span>
        </div>
      )}

      {storageWarning && (
        <div className="border-b border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-200">
          <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4">
            <span>{storageWarning}</span>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label="Dismiss warning"
              className="rounded p-1 hover:bg-red-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6">
        {!hydrated ? (
          <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-8 text-sm text-slate-400">
            Loading local data…
          </div>
        ) : activeTab === 'calendar' ? (
          <CalendarView
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            completions={state.completions}
            sessions={state.sessions}
            onStartWorkout={handleStartWorkout}
            onToggleManualCompletion={handleToggleManualCompletion}
            onUiClick={handleUiClick}
          />
        ) : activeTab === 'progress' ? (
          <ProgressView
            completions={state.completions}
            sessions={state.sessions}
            measurements={state.measurements}
            photos={state.photos}
            documentation={state.documentation}
            unitSystem={state.settings.measurementUnits}
            onSaveMeasurement={handleSaveMeasurement}
            onDeleteMeasurement={handleDeleteMeasurement}
            onSavePhoto={handleSavePhoto}
            onDeletePhoto={handleDeletePhoto}
            onSaveDocumentation={handleSaveDocumentation}
            onDeleteDocumentation={handleDeleteDocumentation}
            onUiClick={handleUiClick}
          />
        ) : (
          <SettingsView
            state={state}
            isFullscreen={isFullscreen}
            fullscreenSupported={fullscreenSupported}
            onToggleFullscreen={toggleFullscreen}
            onUpdateSettings={handleUpdateSettings}
            onImportBackup={handleImportBackup}
            onResetAllData={handleResetAllData}
            onNotify={notify}
          />
        )}
      </main>

      {activeWorkout && (
        <WorkoutMode
          dateKey={activeWorkout.dateKey}
          workoutCode={activeWorkout.workoutCode}
          settings={state.settings}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          onToggleFullscreen={toggleFullscreen}
          onToggleMute={() =>
            handleUpdateSettings((prev) => ({
              ...prev,
              sound: { ...prev.sound, muted: !prev.sound.muted },
            }))
          }
          onAutoCompleteSession={handleAutoCompleteSession}
          onClose={() => setActiveWorkout(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-lg ${
            toast.kind === 'error'
              ? 'border-red-500/50 bg-[#2a1318] text-red-200'
              : 'accent-border bg-[#111924] text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
