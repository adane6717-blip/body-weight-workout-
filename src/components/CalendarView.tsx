import React, { useEffect, useMemo } from 'react';
import { Check, Clock, Play, X } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import {
  CALENDAR_2027,
  DAY_PLAN_MAP,
  formatDurationMMSS,
  getLocalTodayKey,
  MONTH_NAMES,
  TOTAL_RECOVERY_DAYS,
  TOTAL_SCHEDULED_TRAINING_DAYS,
  WEEKDAY_MIN_MON_FIRST,
  WORKOUT_TEMPLATES,
  YEAR,
} from '../data/schedule';
import { CompletionRecord, WorkoutCode, WorkoutSession } from '../types';

interface CalendarViewProps {
  selectedDateKey: string | null;
  onSelectDate: (dateKey: string | null) => void;
  completions: Record<string, CompletionRecord>;
  sessions: WorkoutSession[];
  onStartWorkout: (dateKey: string) => void;
  onToggleManualCompletion: (dateKey: string) => void;
  onUiClick: () => void;
}

const WORKOUT_STYLE: Record<WorkoutCode, string> = {
  A: 'bg-[#131d2b] text-slate-200 border-[#243247]',
  B: 'bg-[#171b2b] text-slate-200 border-[#2c334a]',
  C: 'bg-[#131f27] text-slate-200 border-[#233845]',
  D: 'bg-[#161f26] text-slate-200 border-[#293944]',
  E: 'bg-[#1a1d28] text-slate-200 border-[#32364a]',
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDateKey,
  onSelectDate,
  completions,
  sessions,
  onStartWorkout,
  onToggleManualCompletion,
  onUiClick,
}) => {
  const todayKey = useMemo(() => getLocalTodayKey(), []);

  const completedCount = useMemo(
    () =>
      CALENDAR_2027.filter((d) => d.isTrainingDay && completions[d.dateKey]?.completed).length,
    [completions]
  );

  const months = useMemo(() => {
    return Array.from({ length: 12 }, (_, m) => {
      const days = CALENDAR_2027.filter((d) => d.month === m);
      const first = days[0];
      const leadingEmpty = first ? (first.weekday === 0 ? 6 : first.weekday - 1) : 0;
      const trainingTotal = days.filter((d) => d.isTrainingDay).length;
      const trainingCompleted = days.filter(
        (d) => d.isTrainingDay && completions[d.dateKey]?.completed
      ).length;
      return { monthIndex: m, name: MONTH_NAMES[m], days, leadingEmpty, trainingTotal, trainingCompleted };
    });
  }, [completions]);

  const selectedPlan = selectedDateKey ? DAY_PLAN_MAP[selectedDateKey] : null;
  const selectedTemplate = selectedPlan?.workoutCode
    ? WORKOUT_TEMPLATES[selectedPlan.workoutCode]
    : null;
  const selectedCompleted = selectedPlan ? Boolean(completions[selectedPlan.dateKey]?.completed) : false;

  const selectedSessions = useMemo(
    () => (selectedDateKey ? sessions.filter((s) => s.dateKey === selectedDateKey) : []),
    [sessions, selectedDateKey]
  );

  useEffect(() => {
    if (!selectedDateKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectDate(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDateKey, onSelectDate]);

  return (
    <div className="relative">
      {/* Top quiet overview strip */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#1c2433] pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 tabular-nums">
            {YEAR} Schedule
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span>
              <strong className="font-medium text-slate-200">{completedCount}</strong> /{' '}
              {TOTAL_SCHEDULED_TRAINING_DAYS} workouts completed
            </span>
            <span aria-hidden="true">·</span>
            <span>{TOTAL_RECOVERY_DAYS} recovery days</span>
            <span aria-hidden="true">·</span>
            <span>Select any date to view details</span>
          </p>
        </div>

        {/* Quiet Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#2c3c54] bg-[#131d2b]" aria-hidden="true" />
            Workout (A–E)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#1a2230] bg-[#0c1018]" aria-hidden="true" />
            Recovery (Thu, Sun)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm accent-bg" aria-hidden="true" />
            Completed
          </span>
        </div>
      </div>

      {/* Full 12-Month Grid occupying entire available content area */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {months.map((m) => (
          <section
            key={m.name}
            aria-label={`${m.name} ${YEAR}`}
            className="rounded-xl border border-[#1d2636] bg-[#10151f] p-3.5"
          >
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">{m.name}</h2>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {m.trainingCompleted}/{m.trainingTotal}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_MIN_MON_FIRST.map((lbl, i) => (
                <div
                  key={`${m.name}-${i}`}
                  className={`pb-1 text-[10px] font-medium ${
                    i === 3 || i === 6 ? 'text-slate-600' : 'text-slate-500'
                  }`}
                >
                  {lbl}
                </div>
              ))}

              {Array.from({ length: m.leadingEmpty }).map((_, idx) => (
                <div key={`empty-${m.monthIndex}-${idx}`} className="h-8" aria-hidden="true" />
              ))}

              {m.days.map((day) => {
                const isSelected = selectedDateKey === day.dateKey;
                const isCompleted = Boolean(completions[day.dateKey]?.completed);
                const isToday = todayKey === day.dateKey;

                let cellClass = 'border border-[#181f2c] bg-[#0b0f17] text-slate-500 hover:border-[#2a364c] hover:text-slate-300';
                if (isCompleted) {
                  cellClass = 'accent-bg border border-transparent font-semibold';
                } else if (day.workoutCode) {
                  cellClass = `${WORKOUT_STYLE[day.workoutCode]} border hover:border-slate-400/70`;
                }

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      onUiClick();
                      onSelectDate(isSelected ? null : day.dateKey);
                    }}
                    aria-label={`${day.weekdayName}, ${m.name} ${day.day}, ${YEAR}${
                      day.workoutCode ? `, Workout ${day.workoutCode}` : ', Recovery'
                    }${isCompleted ? ', Completed' : ''}`}
                    aria-pressed={isSelected}
                    className={`relative flex h-8 flex-col items-center justify-center rounded-md text-[11px] tabular-nums motion-safe-transition ${cellClass} ${
                      isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[#10151f] z-10' : ''
                    }`}
                  >
                    <span className={isToday && !isCompleted ? 'underline underline-offset-2 decoration-[var(--accent)]' : ''}>
                      {day.day}
                    </span>
                    {!isCompleted && day.workoutCode && (
                      <span className="text-[8px] leading-none text-slate-500">
                        {day.workoutCode}
                      </span>
                    )}
                    {isCompleted && (
                      <Check className="h-2.5 w-2.5 stroke-[3] -mt-0.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Exercise details drawer: ONLY visible after selecting a calendar date */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-30 flex justify-end bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedPlan.weekdayName}, ${MONTH_NAMES[selectedPlan.month]} ${selectedPlan.day}, ${YEAR}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectDate(null);
          }}
        >
          <aside className="flex h-full w-full max-w-md flex-col border-l border-[#222c3e] bg-[#0f141e] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#1d2636] px-6 py-5">
              <div>
                <p className="text-xs font-medium text-slate-400 tabular-nums">
                  {selectedPlan.weekdayName} · {MONTH_NAMES[selectedPlan.month]} {selectedPlan.day},{' '}
                  {selectedPlan.year}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-slate-100">
                  {selectedTemplate
                    ? `${selectedTemplate.label} · ${selectedTemplate.title}`
                    : 'Recovery'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  onSelectDate(null);
                }}
                aria-label="Close day details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1a2232] hover:text-slate-100 motion-safe-transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {selectedTemplate ? (
                <>
                  {/* Timing breakdown */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-200">
                      <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {formatDurationMMSS(selectedTemplate.totalSeconds)} total
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Warm-up {formatDurationMMSS(selectedTemplate.warmupSeconds)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Transitions {formatDurationMMSS(selectedTemplate.transitionSeconds)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Cooldown {formatDurationMMSS(selectedTemplate.cooldownSeconds)}</span>
                  </div>

                  {/* Primary Action */}
                  <div className="mt-5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onUiClick();
                        onStartWorkout(selectedPlan.dateKey);
                      }}
                      className="accent-bg inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold whitespace-nowrap motion-safe-transition"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      Start session
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUiClick();
                        onToggleManualCompletion(selectedPlan.dateKey);
                      }}
                      aria-pressed={selectedCompleted}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-3 text-xs font-medium whitespace-nowrap motion-safe-transition ${
                        selectedCompleted
                          ? 'accent-border accent-soft-bg'
                          : 'border-[#263247] bg-[#141b27] text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {selectedCompleted ? 'Completed' : 'Mark done'}
                    </button>
                  </div>

                  {/* Full Timed Sequence */}
                  <div className="mt-6">
                    <h3 className="text-xs font-medium text-slate-400">Session sequence</h3>
                    <div className="mt-2 divide-y divide-[#1a2232] border-t border-b border-[#1a2232]">
                      <div className="flex items-center justify-between py-2.5 text-sm">
                        <span className="text-slate-300">Warm-up</span>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {formatDurationMMSS(selectedTemplate.warmupSeconds)}
                        </span>
                      </div>

                      {selectedTemplate.exercises.map((slot, idx) => {
                        const def = EXERCISE_MAP[slot.exerciseId];
                        return (
                          <div key={`${slot.exerciseId}-${idx}`} className="py-3">
                            <div className="flex items-baseline justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-100">{def.name}</p>
                                <p className="mt-0.5 text-xs text-slate-400">
                                  {def.typeLabel}
                                  {def.bilateral ? ' · Split left/right' : ''}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-medium text-slate-200 tabular-nums">
                                {formatDurationMMSS(slot.durationSeconds)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                              {def.shortInstruction}
                            </p>
                          </div>
                        );
                      })}

                      <div className="flex items-center justify-between py-2.5 text-sm">
                        <span className="text-slate-300">Cooldown</span>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {formatDurationMMSS(selectedTemplate.cooldownSeconds)}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">
                      Automatic {formatDurationMMSS(selectedTemplate.transitionSeconds)} transitions run
                      between consecutive exercises.
                    </p>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-[#1d2636] bg-[#131924] p-4 text-sm text-slate-300">
                  <p className="font-medium text-slate-100">Scheduled recovery day</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    No workout is scheduled for {selectedPlan.weekdayName}s. Recovery days support
                    adaptation and are excluded from the 261-day training total.
                  </p>
                </div>
              )}

              {/* Saved history for this date */}
              {selectedSessions.length > 0 && (
                <div className="mt-6 border-t border-[#1d2636] pt-4">
                  <h3 className="text-xs font-medium text-slate-400">Recorded completions</h3>
                  <ul className="mt-2 space-y-2">
                    {selectedSessions.map((sess) => (
                      <li
                        key={sess.id}
                        className="flex items-center justify-between rounded-lg bg-[#141b27] px-3 py-2.5 text-xs text-slate-200 tabular-nums"
                      >
                        <span>
                          Workout {sess.workoutCode} · {formatDurationMMSS(sess.durationSeconds)}
                        </span>
                        <span className="text-slate-500">
                          {new Date(sess.finishedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
