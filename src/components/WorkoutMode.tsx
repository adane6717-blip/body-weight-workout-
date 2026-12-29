import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import {
  buildWorkoutTimeline,
  formatDurationMMSS,
  getHumanDateLabel,
  WORKOUT_TEMPLATES,
} from '../data/schedule';
import { AppSettings, WorkoutCode, WorkoutSegment, WorkoutSession } from '../types';
import { playSound } from '../utils/audio';
import { ConfirmModal } from './ConfirmModal';

interface WorkoutModeProps {
  dateKey: string;
  workoutCode: WorkoutCode;
  settings: AppSettings;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onAutoCompleteSession: (session: WorkoutSession) => void;
  onClose: () => void;
}

function resolveSegmentAt(
  segments: WorkoutSegment[],
  totalSeconds: number,
  elapsedSec: number
): { segment: WorkoutSegment; segmentElapsedSec: number; segmentRemainingSec: number; finished: boolean } {
  if (elapsedSec >= totalSeconds) {
    const last = segments[segments.length - 1];
    return {
      segment: last,
      segmentElapsedSec: last.durationSeconds,
      segmentRemainingSec: 0,
      finished: true,
    };
  }
  const clamped = Math.max(0, elapsedSec);
  for (const seg of segments) {
    if (clamped >= seg.startOffsetSeconds && clamped < seg.endOffsetSeconds) {
      const segElapsed = clamped - seg.startOffsetSeconds;
      return {
        segment: seg,
        segmentElapsedSec: segElapsed,
        segmentRemainingSec: Math.max(0, seg.endOffsetSeconds - clamped),
        finished: false,
      };
    }
  }
  const first = segments[0];
  return {
    segment: first,
    segmentElapsedSec: 0,
    segmentRemainingSec: first.durationSeconds,
    finished: false,
  };
}

export const WorkoutMode: React.FC<WorkoutModeProps> = ({
  dateKey,
  workoutCode,
  settings,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onToggleMute,
  onAutoCompleteSession,
  onClose,
}) => {
  const template = WORKOUT_TEMPLATES[workoutCode];
  const { segments, totalSeconds } = useMemo(
    () => buildWorkoutTimeline(workoutCode),
    [workoutCode]
  );

  const [startedAtIso] = useState(() => new Date().toISOString());
  const [paused, setPaused] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);

  // Wall-clock anchors guarantee exact timing even if browser tab is minimized or throttled
  const accumulatedMsRef = useRef(0);
  const runStartMsRef = useRef<number>(Date.now());
  const pausedRef = useRef(false);
  const savedRef = useRef(false);

  // Sound trigger trackers prevent duplicate or backlog sound storms after minimize/restore
  const prevSegmentIdRef = useRef<string | null>(null);
  const halfwayFiredRef = useRef<Set<string>>(new Set());
  const countdownFiredRef = useRef<Set<string>>(new Set());

  const soundSettingsRef = useRef(settings.sound);
  soundSettingsRef.current = settings.sound;

  const finalizeSession = useCallback(() => {
    if (savedRef.current) return;
    savedRef.current = true;
    setCompleted(true);
    playSound('workoutComplete', soundSettingsRef.current);

    const session: WorkoutSession = {
      id: `auto_${dateKey}_${workoutCode}_${Date.now()}`,
      dateKey,
      workoutCode,
      workoutTitle: template.title,
      startedAt: startedAtIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: totalSeconds,
      warmupSeconds: template.warmupSeconds,
      cooldownSeconds: template.cooldownSeconds,
      exercises: template.exercises.map((slot) => {
        const def = EXERCISE_MAP[slot.exerciseId];
        return {
          exerciseId: def.id,
          name: def.name,
          category: def.category,
          durationSeconds: slot.durationSeconds,
        };
      }),
      notes: '',
    };

    onAutoCompleteSession(session);
  }, [dateKey, workoutCode, template, startedAtIso, totalSeconds, onAutoCompleteSession]);

  const evaluateClock = useCallback(
    (isRestoreCatchup = false) => {
      if (savedRef.current) return;
      const now = Date.now();
      const currentMs = pausedRef.current
        ? accumulatedMsRef.current
        : accumulatedMsRef.current + Math.max(0, now - runStartMsRef.current);

      const clampedMs = Math.min(totalSeconds * 1000, currentMs);
      setElapsedMs(clampedMs);

      const currentSec = clampedMs / 1000;
      const state = resolveSegmentAt(segments, totalSeconds, currentSec);

      // Handle segment transitions cleanly
      if (prevSegmentIdRef.current !== state.segment.id) {
        const previousId = prevSegmentIdRef.current;
        prevSegmentIdRef.current = state.segment.id;

        if (!isRestoreCatchup) {
          if (previousId) {
            const prevSeg = segments.find((s) => s.id === previousId);
            if (prevSeg?.kind === 'exercise') {
              playSound('exerciseFinish', soundSettingsRef.current);
            }
          }
          if (state.segment.kind === 'transition') {
            playSound('transitionWhoosh', soundSettingsRef.current);
          } else {
            playSound('exerciseStart', soundSettingsRef.current);
          }
        }
      }

      // Halfway milestone ding at 50% of exercise duration
      if (state.segment.kind === 'exercise') {
        const halfPoint = state.segment.durationSeconds / 2;
        if (state.segmentElapsedSec >= halfPoint && !halfwayFiredRef.current.has(state.segment.id)) {
          halfwayFiredRef.current.add(state.segment.id);
          if (!isRestoreCatchup && state.segmentElapsedSec - halfPoint < 2.5) {
            playSound('halfwayDing', soundSettingsRef.current);
          }
        }
      }

      // Soft wooden ticks at 3, 2, 1 seconds remaining of segment
      const ceilRem = Math.ceil(state.segmentRemainingSec);
      if (!isRestoreCatchup && ceilRem >= 1 && ceilRem <= 3) {
        const tickKey = `${state.segment.id}-${ceilRem}`;
        if (!countdownFiredRef.current.has(tickKey)) {
          countdownFiredRef.current.add(tickKey);
          playSound('countdownTick', soundSettingsRef.current, { step: ceilRem as 1 | 2 | 3 });
        }
      }

      if (state.finished) {
        finalizeSession();
      }
    },
    [segments, totalSeconds, finalizeSession]
  );

  // Initial segment start sound
  useEffect(() => {
    prevSegmentIdRef.current = segments[0]?.id ?? null;
    playSound('exerciseStart', soundSettingsRef.current);
  }, [segments]);

  // Lightweight 200ms timer synced to wall clock (minimal CPU overhead for i5-4300U)
  useEffect(() => {
    const id = window.setInterval(() => evaluateClock(false), 200);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        evaluateClock(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [evaluateClock]);

  // Warn before accidental browser tab close while workout is active
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (savedRef.current || accumulatedMsRef.current < 1000) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const handleTogglePause = () => {
    playSound('uiClick', settings.sound);
    if (completed) return;
    if (paused) {
      runStartMsRef.current = Date.now();
      pausedRef.current = false;
      setPaused(false);
    } else {
      accumulatedMsRef.current += Math.max(0, Date.now() - runStartMsRef.current);
      pausedRef.current = true;
      setPaused(true);
      setElapsedMs(accumulatedMsRef.current);
    }
  };

  const handleConfirmRestart = () => {
    playSound('uiClick', settings.sound);
    accumulatedMsRef.current = 0;
    runStartMsRef.current = Date.now();
    pausedRef.current = false;
    savedRef.current = false;
    halfwayFiredRef.current.clear();
    countdownFiredRef.current.clear();
    prevSegmentIdRef.current = segments[0]?.id ?? null;
    setPaused(false);
    setCompleted(false);
    setElapsedMs(0);
    setShowRestartConfirm(false);
    playSound('exerciseStart', settings.sound);
  };

  const handleRequestExit = () => {
    playSound('uiClick', settings.sound);
    if (completed || elapsedMs < 5000) {
      onClose();
    } else {
      setShowExitConfirm(true);
    }
  };

  const elapsedSec = elapsedMs / 1000;
  const resolved = resolveSegmentAt(segments, totalSeconds, elapsedSec);
  const { segment, segmentElapsedSec, segmentRemainingSec } = resolved;

  const overallPct = Math.min(100, (elapsedSec / totalSeconds) * 100);
  const segmentPct = Math.min(100, (segmentElapsedSec / segment.durationSeconds) * 100);
  const totalRemainingSec = Math.max(0, totalSeconds - elapsedSec);

  const isSecondHalf =
    segment.kind === 'exercise' && segmentElapsedSec >= segment.durationSeconds / 2;
  const activeSideLabel =
    segment.kind === 'exercise' && segment.bilateral
      ? isSecondHalf
        ? 'Right side'
        : 'Left side'
      : null;

  const exercisePositionText =
    segment.kind === 'exercise' && segment.exerciseIndex !== undefined
      ? `Exercise ${segment.exerciseIndex + 1} of ${template.exercises.length}`
      : segment.kind === 'warmup'
      ? 'Warm-up'
      : segment.kind === 'cooldown'
      ? 'Cooldown'
      : 'Transition';

  const displayCountdown = Math.ceil(segmentRemainingSec);
  const inFinalCountdown = !completed && displayCountdown >= 1 && displayCountdown <= 3;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[#080b11] text-slate-100 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${template.label} automatic workout player`}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-10 border-b border-[#1b2332] bg-[#0b0f17]/95">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs text-slate-400 truncate tabular-nums">
              {getHumanDateLabel(dateKey)}
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-100 truncate">
              {template.label} · {template.title}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 pr-2 font-mono text-xs text-slate-400 tabular-nums">
              <span>{formatDurationMMSS(totalRemainingSec)} remaining</span>
            </div>

            {!completed && (
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={paused ? 'Resume session' : 'Pause session'}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#273349] bg-[#131926] px-3.5 text-sm font-medium text-slate-100 hover:border-slate-400 whitespace-nowrap motion-safe-transition"
              >
                {paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            {!completed && (
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick', settings.sound);
                  setShowRestartConfirm(true);
                }}
                aria-label="Restart session"
                title="Restart session"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#273349] bg-[#131926] text-slate-300 hover:border-slate-400 hover:text-white motion-safe-transition"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onToggleMute();
              }}
              aria-label={settings.sound.muted ? 'Unmute audio' : 'Mute audio'}
              aria-pressed={settings.sound.muted}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#273349] bg-[#131926] text-slate-200 hover:border-slate-400 motion-safe-transition"
            >
              {settings.sound.muted ? (
                <VolumeX className="h-4 w-4 text-slate-500" />
              ) : (
                <Volume2 className="h-4 w-4 accent-text" />
              )}
            </button>

            {settings.fullscreen.showWorkoutToggle && fullscreenSupported && (
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick', settings.sound);
                  onToggleFullscreen();
                }}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen (F11 / Esc)' : 'Enter fullscreen (F11 / Alt+Enter / Ctrl+Shift+F)'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#273349] bg-[#131926] text-slate-200 hover:border-slate-400 motion-safe-transition"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={handleRequestExit}
              aria-label="Exit workout"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#273349] bg-[#131926] text-slate-300 hover:border-red-400/50 hover:text-red-200 motion-safe-transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Continuous Overall Progress Bar */}
        <div className="h-1 w-full bg-[#151c29]">
          <div
            className="h-full bg-[var(--accent)]"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:py-10">
        {completed ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#222d40] bg-[#101621] p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full accent-bg">
              <Check className="h-7 w-7 stroke-[2.5]" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-3xl font-semibold text-slate-100">Session complete</h1>
            <p className="mt-2 text-sm text-slate-400 tabular-nums">
              {template.label} · {template.title} · {formatDurationMMSS(totalSeconds)}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Completed automatically and saved to local storage. Calendar status for{' '}
              {getHumanDateLabel(dateKey)} has been updated.
            </p>
            <button
              type="button"
              onClick={() => {
                playSound('uiClick', settings.sound);
                onClose();
              }}
              className="accent-bg mt-7 inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold motion-safe-transition"
            >
              Return to calendar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] items-center">
            {/* Primary Countdown Stage */}
            <section aria-live="polite" className="text-center lg:text-left">
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-slate-400 lg:justify-start">
                <span className="font-medium accent-text">{exercisePositionText}</span>
                <span aria-hidden="true">·</span>
                <span>{segment.typeLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatDurationMMSS(segment.durationSeconds)} allocated
                </span>
              </div>

              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-6xl text-balance">
                {segment.name}
              </h1>

              {/* Bilateral Side Indicator */}
              {activeSideLabel && (
                <p className="mt-3 text-base font-medium text-slate-200">
                  {activeSideLabel}
                  <span className="ml-2 text-sm font-normal text-slate-400">
                    {isSecondHalf ? '(second half)' : '(switch sides at halfway chime)'}
                  </span>
                </p>
              )}

              {/* Giant High-Contrast Countdown */}
              <div className="mt-6 flex items-baseline justify-center gap-4 lg:justify-start">
                <span
                  className={`font-mono text-7xl font-bold tracking-tight tabular-nums sm:text-[9rem] sm:leading-none ${
                    inFinalCountdown
                      ? 'accent-text'
                      : paused
                      ? 'text-slate-400'
                      : 'text-white'
                  }`}
                >
                  {formatDurationMMSS(displayCountdown)}
                </span>
                {paused && (
                  <span className="text-sm font-medium text-slate-400">Paused</span>
                )}
              </div>

              {/* Segment Progress Bar with 50% Halfway Tick */}
              <div className="relative mt-7 h-2 w-full overflow-hidden rounded-full bg-[#1a2232]">
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${segmentPct}%` }}
                />
                {segment.kind === 'exercise' && (
                  <div
                    className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-500/70"
                    title="Halfway milestone"
                    aria-hidden="true"
                  />
                )}
              </div>

              {/* Short Instruction */}
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 mx-auto lg:mx-0">
                {segment.instruction}
              </p>

              {/* Subtle status line for upcoming segment */}
              {segment.upcomingLabel && (
                <div className="mt-6 inline-flex items-center gap-2 text-sm text-slate-400 tabular-nums">
                  <span>Up next:</span>
                  <span className="font-medium text-slate-100">{segment.upcomingLabel}</span>
                  {segment.upcomingDurationSeconds && (
                    <span className="font-mono text-xs text-slate-500">
                      {formatDurationMMSS(segment.upcomingDurationSeconds)}
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Right: Read-only Timeline & Concise Cues */}
            <aside className="rounded-2xl border border-[#1d2636] bg-[#101621] p-5 sm:p-6">
              <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                <span>Session progress</span>
                <span>{Math.round(overallPct)}%</span>
              </div>

              <ol className="mt-4 space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                {segments
                  .filter((s) => s.kind !== 'transition')
                  .map((s) => {
                    const isCurrent = segment.id === s.id;
                    const isPast = elapsedSec >= s.endOffsetSeconds;
                    return (
                      <li
                        key={s.id}
                        className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs tabular-nums ${
                          isCurrent
                            ? 'accent-soft-bg font-medium'
                            : isPast
                            ? 'text-slate-500'
                            : 'text-slate-300'
                        }`}
                      >
                        <span className="truncate">{s.name}</span>
                        <span className="shrink-0 font-mono text-[11px]">
                          {isPast ? 'Done' : formatDurationMMSS(s.durationSeconds)}
                        </span>
                      </li>
                    );
                  })}
              </ol>

              {segment.detailSteps && segment.detailSteps.length > 0 && (
                <div className="mt-5 border-t border-[#1d2636] pt-4">
                  <h2 className="text-xs font-medium text-slate-400">Technique notes</h2>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                    {segment.detailSteps.map((step, i) => (
                      <li key={i}>• {step}</li>
                    ))}
                  </ul>
                </div>
              )}

              {settings.fullscreen.showShortcutHints && (
                <p className="mt-5 border-t border-[#1d2636] pt-3 text-[11px] text-slate-500">
                  Fullscreen shortcuts: F11 · Alt+Enter · Ctrl+Shift+F
                </p>
              )}
            </aside>
          </div>
        )}
      </main>

      <ConfirmModal
        open={showExitConfirm}
        title="Exit automatic session?"
        description="This workout is still in progress and has not been saved yet. Exiting now stops the timer without marking today complete."
        confirmLabel="Exit session"
        cancelLabel="Continue workout"
        destructive
        onConfirm={onClose}
        onCancel={() => setShowExitConfirm(false)}
      />

      <ConfirmModal
        open={showRestartConfirm}
        title="Restart this workout?"
        description="The timer will reset to Warm-up (2:30) from the beginning."
        confirmLabel="Restart"
        cancelLabel="Cancel"
        onConfirm={handleConfirmRestart}
        onCancel={() => setShowRestartConfirm(false)}
      />
    </div>
  );
};
