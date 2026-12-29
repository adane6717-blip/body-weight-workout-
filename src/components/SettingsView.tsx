import React, { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Play,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AccentTheme,
  AppSettings,
  AppStateData,
  MeasurementUnitSystem,
  ReducedMotionPreference,
  SoundEffectId,
} from '../types';
import { playSound, SOUND_EFFECT_CATALOG } from '../utils/audio';
import {
  buildBackupPayload,
  generateSessionsCsv,
  triggerDownload,
  validateBackupPayload,
  ValidationResult,
} from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  state: AppStateData;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onImportBackup: (data: AppStateData) => Promise<void>;
  onResetAllData: () => Promise<void>;
  onNotify: (message: string, kind?: 'info' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onUpdateSettings,
  onImportBackup,
  onResetAllData,
  onNotify,
}) => {
  const { settings } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingImport, setPendingImport] = useState<Extract<ValidationResult, { ok: true }> | null>(
    null
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetConfirmText, setResetConfirmText] = useState('');

  const handleTestSound = (id: SoundEffectId) => {
    playSound(id, settings.sound, {
      forceUnmuted: true,
      previewSequence: id === 'countdownTick',
    });
  };

  const handleDownloadSourceZip = async () => {
    playSound('uiClick', settings.sound);
    setImportError(null);
    setZipBusy(true);
    try {
      const response = await fetch('/downloads/project-365-workout.zip', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!response.ok) {
        throw new Error(`Download failed (HTTP ${response.status}).`);
      }
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Verify real ZIP magic bytes ('PK' = 0x50 0x4B) so we never save an empty/HTML file
      if (bytes.length < 10000 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error('Server returned an invalid or empty archive. Refresh the page and try again.');
      }
      const blob = new Blob([buffer], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'project-365-workout.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      onNotify(`Downloaded source ZIP (${Math.round(bytes.length / 1024)} KB).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not download source ZIP.';
      setImportError(msg);
      onNotify(msg, 'error');
    } finally {
      setZipBusy(false);
    }
  };

  const handleExportJson = () => {
    playSound('uiClick', settings.sound);
    const payload = buildBackupPayload(state);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `training-2027-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onNotify('Backup file exported.');
  };

  const handleExportCsv = () => {
    playSound('uiClick', settings.sound);
    const csv = generateSessionsCsv(state.sessions);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`training-2027-history-${stamp}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotify('Session history CSV exported.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.ok) {
        setImportError(validation.error);
        return;
      }
      setPendingImport(validation);
    } catch {
      setImportError('Selected file is not valid JSON.');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    await onImportBackup({
      settings: pendingImport.payload.settings,
      completions: pendingImport.payload.completions,
      sessions: pendingImport.payload.sessions,
      measurements: pendingImport.payload.measurements,
      photos: pendingImport.payload.photos,
      documentation: pendingImport.payload.documentation,
    });
    setPendingImport(null);
    onNotify('Backup restored.');
  };

  const handleCloseReset = () => {
    setResetStep(0);
    setResetConfirmText('');
  };

  const handleCompleteReset = async () => {
    await onResetAllData();
    handleCloseReset();
    onNotify('All local data cleared.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Sound Controls */}
      <section className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-100">Sound controls</h1>
            <p className="mt-0.5 text-xs text-slate-400">
              All seven audio cues are synthesized locally and work offline.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({
                ...prev,
                sound: { ...prev.sound, muted: !prev.sound.muted },
              }))
            }
            aria-pressed={settings.sound.muted}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold whitespace-nowrap motion-safe-transition ${
              settings.sound.muted
                ? 'border-[#273349] bg-[#141b27] text-slate-300 hover:border-slate-400'
                : 'accent-border accent-soft-bg'
            }`}
          >
            {settings.sound.muted ? (
              <>
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Sound enabled
              </>
            )}
          </button>
        </div>

        {/* Master Volume Slider */}
        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-[#1a2232] pt-5">
          <label htmlFor="master-volume" className="text-xs font-medium text-slate-300 whitespace-nowrap">
            Master volume
          </label>
          <input
            id="master-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(settings.sound.volume * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              onUpdateSettings((prev) => ({
                ...prev,
                sound: { ...prev.sound, volume: v },
              }));
            }}
            className="flex-1 min-w-[160px] accent-[var(--accent)]"
          />
          <span className="w-10 text-right font-mono text-xs text-slate-200 tabular-nums">
            {Math.round(settings.sound.volume * 100)}%
          </span>
        </div>

        {/* Seven Test Sound Buttons */}
        <div className="mt-5 divide-y divide-[#18202e] border-t border-[#1a2232]">
          {SOUND_EFFECT_CATALOG.map((fx) => (
            <div key={fx.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-100">{fx.label}</p>
                <p className="text-xs text-slate-400">{fx.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleTestSound(fx.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#253145] bg-[#141b27] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-400 hover:text-white whitespace-nowrap motion-safe-transition"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                Test
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-100">Appearance</h2>

        <div className="mt-4 divide-y divide-[#1a2232]">
          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-100">Accent color</p>
              <p className="text-xs text-slate-400">Applies subtly across primary actions and active states.</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#0b0f17] p-1">
              {(
                [
                  { id: 'emerald', label: 'Emerald' },
                  { id: 'lime', label: 'Lime' },
                  { id: 'slate', label: 'Blue Slate' },
                ] as Array<{ id: AccentTheme; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playSound('uiClick', settings.sound);
                    onUpdateSettings((prev) => ({ ...prev, accentTheme: opt.id }));
                  }}
                  aria-pressed={settings.accentTheme === opt.id}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap motion-safe-transition ${
                    settings.accentTheme === opt.id
                      ? 'bg-[#1a2333] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-100">Reduced motion</p>
              <p className="text-xs text-slate-400">Minimize interface transitions for comfort or older hardware.</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#0b0f17] p-1">
              {(
                [
                  { value: 'system', label: 'System' },
                  { value: 'on', label: 'On' },
                  { value: 'off', label: 'Off' },
                ] as Array<{ value: ReducedMotionPreference; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    playSound('uiClick', settings.sound);
                    onUpdateSettings((prev) => ({ ...prev, reducedMotion: opt.value }));
                  }}
                  aria-pressed={settings.reducedMotion === opt.value}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap motion-safe-transition ${
                    settings.reducedMotion === opt.value
                      ? 'bg-[#1a2333] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-slate-100">Measurement units</p>
              <p className="text-xs text-slate-400">Default unit for new optional body measurements.</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#0b0f17] p-1">
              {(
                [
                  { value: 'metric', label: 'Centimeters (cm)' },
                  { value: 'imperial', label: 'Inches (in)' },
                ] as Array<{ value: MeasurementUnitSystem; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    playSound('uiClick', settings.sound);
                    onUpdateSettings((prev) => ({ ...prev, measurementUnits: opt.value }));
                  }}
                  aria-pressed={settings.measurementUnits === opt.value}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap motion-safe-transition ${
                    settings.measurementUnits === opt.value
                      ? 'bg-[#1a2333] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Fullscreen Preferences */}
      <section className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Fullscreen &amp; window controls</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Fullscreen is never forced automatically. Toggle anytime using F11, Alt+Enter, or
              Ctrl+Shift+F. Exiting fullscreen restores the Windows taskbar immediately.
            </p>
          </div>
          {fullscreenSupported && (
            <button
              type="button"
              onClick={() => {
                playSound('uiClick', settings.sound);
                onToggleFullscreen();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#273349] bg-[#141b27] px-4 py-2 text-xs font-medium text-slate-100 hover:border-slate-400 whitespace-nowrap motion-safe-transition"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              {isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            </button>
          )}
        </div>

        <div className="mt-4 divide-y divide-[#1a2232]">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <span className="text-sm text-slate-200">Show fullscreen toggle inside workout player</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  fullscreen: {
                    ...prev.fullscreen,
                    showWorkoutToggle: !prev.fullscreen.showWorkoutToggle,
                  },
                }))
              }
              aria-pressed={settings.fullscreen.showWorkoutToggle}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium motion-safe-transition ${
                settings.fullscreen.showWorkoutToggle
                  ? 'accent-border accent-soft-bg'
                  : 'border-[#253145] bg-[#141b27] text-slate-400'
              }`}
            >
              {settings.fullscreen.showWorkoutToggle ? 'Shown' : 'Hidden'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-4 py-3.5">
            <span className="text-sm text-slate-200">Show keyboard shortcut hint during sessions</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  fullscreen: {
                    ...prev.fullscreen,
                    showShortcutHints: !prev.fullscreen.showShortcutHints,
                  },
                }))
              }
              aria-pressed={settings.fullscreen.showShortcutHints}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium motion-safe-transition ${
                settings.fullscreen.showShortcutHints
                  ? 'accent-border accent-soft-bg'
                  : 'border-[#253145] bg-[#141b27] text-slate-400'
              }`}
            >
              {settings.fullscreen.showShortcutHints ? 'Shown' : 'Hidden'}
            </button>
          </div>
        </div>
      </section>

      {/* Backup & Restoration */}
      <section className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-100">Backup and restoration</h2>
        <p className="mt-1 text-xs text-slate-400 tabular-nums">
          Local storage summary: {Object.values(state.completions).filter((c) => c.completed).length}{' '}
          completed dates · {state.sessions.length} sessions · {Object.keys(state.measurements).length}{' '}
          measurements · {state.photos.length} photos · {Object.keys(state.documentation).length}{' '}
          notes.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="accent-bg inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap motion-safe-transition"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#273349] bg-[#141b27] px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-slate-400 whitespace-nowrap motion-safe-transition"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Restore backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-[#273349] bg-[#141b27] px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-slate-400 whitespace-nowrap motion-safe-transition"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            disabled={zipBusy}
            onClick={handleDownloadSourceZip}
            className="inline-flex items-center gap-2 rounded-xl border border-[#273349] bg-[#141b27] px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-slate-400 disabled:opacity-50 whitespace-nowrap motion-safe-transition"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {zipBusy ? 'Preparing ZIP…' : 'Download source (.zip)'}
          </button>
        </div>

        {importError && (
          <p className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {importError}
          </p>
        )}
      </section>

      {/* Install & Data Management */}
      <section className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Offline desktop app</h2>
            <p className="mt-1 text-xs text-slate-400 max-w-xl">
              After loading once, all workouts, timers, audio cues, and records operate offline in
              Chrome or Edge.
            </p>
          </div>
          <PWAInstallButton />
        </div>
      </section>

      <section className="rounded-xl border border-red-500/25 bg-[#10151f] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Data management</h2>
            <p className="mt-1 text-xs text-slate-400">
              Permanently remove all locally stored records, photos, notes, and settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetStep(1)}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-200 hover:bg-red-500/20 whitespace-nowrap motion-safe-transition"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear all data
          </button>
        </div>
      </section>

      {/* Confirm Restore Modal */}
      <ConfirmModal
        open={pendingImport !== null}
        title="Restore backup?"
        description={
          pendingImport ? (
            <ul className="space-y-1 rounded-xl bg-[#0b0f17] p-3 text-xs text-slate-200 tabular-nums">
              <li>Completed dates: {pendingImport.summary.completionsCount}</li>
              <li>Workout sessions: {pendingImport.summary.sessionsCount}</li>
              <li>Measurements: {pendingImport.summary.measurementsCount}</li>
              <li>Photos: {pendingImport.summary.photosCount}</li>
              <li>Documentation entries: {pendingImport.summary.docsCount}</li>
              <li>Exported: {new Date(pendingImport.summary.exportedAt).toLocaleString()}</li>
            </ul>
          ) : null
        }
        confirmLabel="Replace & restore"
        onConfirm={handleConfirmImport}
        onCancel={() => setPendingImport(null)}
      />

      <ConfirmModal
        open={resetStep === 1}
        title="Step 1 of 2: Clear local data"
        description="Export a JSON backup first if you want to keep your records. Continuing will open the final confirmation."
        confirmLabel="Continue"
        destructive
        onConfirm={() => setResetStep(2)}
        onCancel={handleCloseReset}
      />

      <ConfirmModal
        open={resetStep === 2}
        title="Step 2 of 2: Final confirmation"
        description="Type RESET to erase all local workouts, measurements, photos, notes, and settings."
        confirmLabel="Erase everything"
        destructive
        confirmDisabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
        onConfirm={handleCompleteReset}
        onCancel={handleCloseReset}
      >
        <input
          type="text"
          value={resetConfirmText}
          onChange={(e) => setResetConfirmText(e.target.value)}
          placeholder="Type RESET"
          aria-label="Type RESET to confirm"
          className="w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-400 focus:outline-none"
        />
      </ConfirmModal>
    </div>
  );
};
