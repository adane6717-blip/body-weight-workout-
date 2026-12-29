import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ImagePlus, Pencil, Trash2, X } from 'lucide-react';
import {
  CALENDAR_2027,
  formatDurationMMSS,
  formatMonthKey,
  formatTotalTrainingTime,
  getMonthLabel,
  getShortDateLabel,
  MONTH_NAMES,
  MONTH_SHORT,
  TOTAL_SCHEDULED_TRAINING_DAYS,
  WORKOUT_TEMPLATES,
  YEAR,
} from '../data/schedule';
import {
  CompletionRecord,
  DocKind,
  MeasurementUnitSystem,
  MonthlyMeasurement,
  OptionalDocumentation,
  ProgressPhoto,
  WorkoutSession,
} from '../types';
import { compressImageFile } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface ProgressViewProps {
  completions: Record<string, CompletionRecord>;
  sessions: WorkoutSession[];
  measurements: Record<string, MonthlyMeasurement>;
  photos: ProgressPhoto[];
  documentation: Record<string, OptionalDocumentation>;
  unitSystem: MeasurementUnitSystem;
  onSaveMeasurement: (record: MonthlyMeasurement) => void;
  onDeleteMeasurement: (monthKey: string) => void;
  onSavePhoto: (photo: ProgressPhoto) => void;
  onDeletePhoto: (photoId: string) => void;
  onSaveDocumentation: (doc: OptionalDocumentation) => void;
  onDeleteDocumentation: (docKey: string) => void;
  onUiClick: () => void;
}

const DOC_OPTIONS: Array<{ docKey: string; kind: DocKind; title: string; periodLabel: string }> = [
  { docKey: 'day-001', kind: 'day001', title: 'Day 001 Baseline', periodLabel: 'January 1, 2027' },
  ...Array.from({ length: 12 }, (_, idx) => ({
    docKey: `month-${formatMonthKey(YEAR, idx)}`,
    kind: 'monthly' as DocKind,
    title: `${MONTH_NAMES[idx]} Review`,
    periodLabel: `${MONTH_NAMES[idx]} ${YEAR}`,
  })),
  { docKey: 'quarter-2027-Q1', kind: 'quarterly', title: 'Q1 Review', periodLabel: 'Jan – Mar 2027' },
  { docKey: 'quarter-2027-Q2', kind: 'quarterly', title: 'Q2 Review', periodLabel: 'Apr – Jun 2027' },
  { docKey: 'quarter-2027-Q3', kind: 'quarterly', title: 'Q3 Review', periodLabel: 'Jul – Sep 2027' },
  { docKey: 'quarter-2027-Q4', kind: 'quarterly', title: 'Q4 Review', periodLabel: 'Oct – Dec 2027' },
  { docKey: 'day-365', kind: 'day365', title: 'Day 365 Final Record', periodLabel: 'December 31, 2027' },
];

function parseOptionalNumber(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 2000) return null;
  return Math.round(num * 100) / 100;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  completions,
  sessions,
  measurements,
  photos,
  documentation,
  unitSystem,
  onSaveMeasurement,
  onDeleteMeasurement,
  onSavePhoto,
  onDeletePhoto,
  onSaveDocumentation,
  onDeleteDocumentation,
  onUiClick,
}) => {
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  // Measurements form
  const [formMonthKey, setFormMonthKey] = useState<string>(() => formatMonthKey(YEAR, 0));
  const [calves, setCalves] = useState('');
  const [thighs, setThighs] = useState('');
  const [waist, setWaist] = useState('');
  const [biceps, setBiceps] = useState('');
  const [forearms, setForearms] = useState('');
  const [chest, setChest] = useState('');
  const [measNotes, setMeasNotes] = useState('');
  const [measError, setMeasError] = useState<string | null>(null);
  const [measSaved, setMeasSaved] = useState<string | null>(null);
  const [pendingDeleteMonth, setPendingDeleteMonth] = useState<string | null>(null);

  // Photos
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoLabel, setPhotoLabel] = useState('Day 001');
  const [photoDate, setPhotoDate] = useState('2027-01-01');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<ProgressPhoto | null>(null);
  const [pendingDeletePhoto, setPendingDeletePhoto] = useState<ProgressPhoto | null>(null);

  // Optional Documentation
  const [selectedDocKey, setSelectedDocKey] = useState<string>('day-001');
  const [docNotes, setDocNotes] = useState<string>(() => documentation['day-001']?.notes ?? '');
  const [docFeedback, setDocFeedback] = useState<string | null>(null);

  const unitLabel = unitSystem === 'imperial' ? 'in' : 'cm';

  // KPI metrics
  const kpis = useMemo(() => {
    const completedScheduled = CALENDAR_2027.filter(
      (d) => d.isTrainingDay && completions[d.dateKey]?.completed
    ).length;

    const rate =
      TOTAL_SCHEDULED_TRAINING_DAYS > 0
        ? (completedScheduled / TOTAL_SCHEDULED_TRAINING_DAYS) * 100
        : 0;

    // Total training time from recorded sessions + fallback planned duration for manually checked dates without a session record
    const recordedDuration = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);

    // Current training-day streak (Thu & Sun recovery never break streaks)
    const trainingDays = CALENDAR_2027.filter((d) => d.isTrainingDay);
    let longest = 0;
    let running = 0;
    let lastDoneIdx = -1;
    trainingDays.forEach((d, idx) => {
      if (completions[d.dateKey]?.completed) {
        running += 1;
        lastDoneIdx = idx;
        if (running > longest) longest = running;
      } else {
        running = 0;
      }
    });
    let current = 0;
    if (lastDoneIdx >= 0) {
      for (let i = lastDoneIdx; i >= 0; i--) {
        if (completions[trainingDays[i].dateKey]?.completed) current += 1;
        else break;
      }
    }

    return { completedScheduled, rate, recordedDuration, currentStreak: current, longestStreak: longest };
  }, [completions, sessions]);

  // Weekly consistency (all 52/53 calendar weeks of 2027)
  const weeklyData = useMemo(() => {
    const map = new Map<string, { weekKey: string; scheduled: number; completed: number }>();
    for (const d of CALENDAR_2027) {
      if (!d.isTrainingDay) continue;
      const entry = map.get(d.weekKey) ?? { weekKey: d.weekKey, scheduled: 0, completed: 0 };
      entry.scheduled += 1;
      if (completions[d.dateKey]?.completed) entry.completed += 1;
      map.set(d.weekKey, entry);
    }
    return Array.from(map.values()).map((w, idx) => ({
      ...w,
      index: idx + 1,
      pct: w.scheduled > 0 ? Math.round((w.completed / w.scheduled) * 100) : 0,
    }));
  }, [completions]);

  // Monthly consistency & summaries
  const monthlyData = useMemo(() => {
    return Array.from({ length: 12 }, (_, m) => {
      const days = CALENDAR_2027.filter((d) => d.month === m && d.isTrainingDay);
      const completed = days.filter((d) => completions[d.dateKey]?.completed).length;
      const total = days.length;
      const monthPrefix = formatMonthKey(YEAR, m);
      const totalSeconds = sessions
        .filter((s) => s.dateKey.startsWith(monthPrefix))
        .reduce((sum, s) => sum + s.durationSeconds, 0);
      return {
        month: m,
        monthKey: monthPrefix,
        name: MONTH_NAMES[m],
        short: MONTH_SHORT[m],
        scheduled: total,
        completed,
        pct: total > 0 ? Math.round((completed / total) * 100) : 0,
        totalSeconds,
      };
    });
  }, [completions, sessions]);

  // Weekly summary (active/completed weeks average)
  const weeklyAverage = useMemo(() => {
    const startedWeeks = weeklyData.filter((w) => w.completed > 0);
    if (startedWeeks.length === 0) return 0;
    const sum = startedWeeks.reduce((acc, w) => acc + w.pct, 0);
    return Math.round(sum / startedWeeks.length);
  }, [weeklyData]);

  const sortedMeasurements = useMemo(
    () => Object.values(measurements).sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    [measurements]
  );

  const loadMonthIntoForm = (monthKey: string) => {
    setFormMonthKey(monthKey);
    setMeasError(null);
    setMeasSaved(null);
    const existing = measurements[monthKey];
    if (existing) {
      setCalves(existing.calves !== null ? String(existing.calves) : '');
      setThighs(existing.thighs !== null ? String(existing.thighs) : '');
      setWaist(existing.waist !== null ? String(existing.waist) : '');
      setBiceps(existing.biceps !== null ? String(existing.biceps) : '');
      setForearms(existing.forearms !== null ? String(existing.forearms) : '');
      setChest(existing.chest !== null ? String(existing.chest) : '');
      setMeasNotes(existing.notes);
    } else {
      setCalves('');
      setThighs('');
      setWaist('');
      setBiceps('');
      setForearms('');
      setChest('');
      setMeasNotes('');
    }
  };

  const handleSaveMeasurementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUiClick();
    setMeasError(null);
    setMeasSaved(null);

    const parsed = {
      calves: parseOptionalNumber(calves),
      thighs: parseOptionalNumber(thighs),
      waist: parseOptionalNumber(waist),
      biceps: parseOptionalNumber(biceps),
      forearms: parseOptionalNumber(forearms),
      chest: parseOptionalNumber(chest),
    };

    const rawEntries: Array<[string, string, number | null]> = [
      ['calves', calves, parsed.calves],
      ['thighs', thighs, parsed.thighs],
      ['waist', waist, parsed.waist],
      ['biceps', biceps, parsed.biceps],
      ['forearms', forearms, parsed.forearms],
      ['chest', chest, parsed.chest],
    ];

    for (const [label, raw, val] of rawEntries) {
      if (raw.trim() !== '' && val === null) {
        setMeasError(`Enter a valid number for ${label}.`);
        return;
      }
    }

    if (Object.values(parsed).every((v) => v === null) && measNotes.trim() === '') {
      setMeasError('Enter at least one measurement or note before saving.');
      return;
    }

    onSaveMeasurement({
      monthKey: formMonthKey,
      unitSystem,
      ...parsed,
      notes: measNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setMeasSaved(`Saved for ${getMonthLabel(formMonthKey)}.`);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Select an image file (JPG, PNG, or WebP).');
      return;
    }

    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageFile(file, 960, 0.78);
      onSavePhoto({
        id: `photo_${Date.now()}`,
        label: photoLabel.trim() || 'Check-in',
        dateKey: photoDate || '2027-01-01',
        dataUrl,
        createdAt: new Date().toISOString(),
      });
    } catch {
      setPhotoError('Could not process the selected image.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSelectDoc = (docKey: string) => {
    onUiClick();
    setSelectedDocKey(docKey);
    setDocFeedback(null);
    setDocNotes(documentation[docKey]?.notes ?? '');
  };

  const activeDocMeta = DOC_OPTIONS.find((d) => d.docKey === selectedDocKey) ?? DOC_OPTIONS[0];

  const handleSaveDoc = () => {
    onUiClick();
    if (!docNotes.trim()) {
      setDocFeedback('Write a note before saving, or use Clear to remove an existing entry.');
      return;
    }
    onSaveDocumentation({
      docKey: activeDocMeta.docKey,
      kind: activeDocMeta.kind,
      title: activeDocMeta.title,
      periodLabel: activeDocMeta.periodLabel,
      notes: docNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setDocFeedback(`Saved ${activeDocMeta.title}.`);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section aria-label="Progress summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5">
          <p className="text-xs font-medium text-slate-400">Completed workouts</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-100 tabular-nums">
            {kpis.completedScheduled}
            <span className="ml-1 text-base font-normal text-slate-500">
              / {TOTAL_SCHEDULED_TRAINING_DAYS}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5">
          <p className="text-xs font-medium text-slate-400">Annual completion</p>
          <p className="mt-2 font-mono text-3xl font-semibold accent-text tabular-nums">
            {kpis.rate.toFixed(1)}%
          </p>
        </div>

        <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5">
          <p className="text-xs font-medium text-slate-400">Total training time</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-100 tabular-nums">
            {formatTotalTrainingTime(kpis.recordedDuration)}
          </p>
        </div>

        <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5">
          <p className="text-xs font-medium text-slate-400">Training-day streak</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-100 tabular-nums">
            {kpis.currentStreak}
            <span className="ml-2 text-xs font-normal font-sans text-slate-400">
              Best {kpis.longestStreak}
            </span>
          </p>
        </div>
      </section>

      {/* Monthly & Weekly Consistency Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section
          aria-label="Monthly consistency chart"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">Monthly consistency</h2>
            <span className="text-xs text-slate-500 tabular-nums">{YEAR}</span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <svg
              viewBox="0 0 660 205"
              className="h-[205px] w-full min-w-[520px]"
              role="img"
              aria-label="Monthly workout completion percentages across 2027"
            >
              {[0, 25, 50, 75, 100].map((v) => {
                const y = 160 - (v / 100) * 135;
                return (
                  <g key={v}>
                    <line x1={34} x2={650} y1={y} y2={y} stroke="#1a2232" strokeWidth={1} />
                    <text
                      x={28}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                      fontFamily="ui-monospace, Consolas, monospace"
                    >
                      {v}%
                    </text>
                  </g>
                );
              })}
              {monthlyData.map((m, idx) => {
                const slot = (650 - 40) / 12;
                const bw = 28;
                const x = 40 + idx * slot + (slot - bw) / 2;
                const fh = (m.pct / 100) * 135;
                return (
                  <g key={m.monthKey}>
                    <rect x={x} y={25} width={bw} height={135} rx={5} fill="#141b27" />
                    {fh > 0 && (
                      <rect x={x} y={160 - fh} width={bw} height={fh} rx={5} className="accent-fill" />
                    )}
                    <text x={x + bw / 2} y={180} textAnchor="middle" fontSize="10" fill="#cbd5e1">
                      {m.short}
                    </text>
                    <text
                      x={x + bw / 2}
                      y={195}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#64748b"
                      fontFamily="ui-monospace, Consolas, monospace"
                    >
                      {m.completed}/{m.scheduled}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section
          aria-label="Weekly consistency chart"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">Weekly consistency</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {weeklyAverage > 0 ? `Active avg ${weeklyAverage}%` : `${weeklyData.length} weeks`}
            </span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <svg
              viewBox="0 0 540 205"
              className="h-[205px] w-full min-w-[420px]"
              role="img"
              aria-label="Weekly workout completion across all weeks of 2027"
            >
              {[0, 50, 100].map((v) => {
                const y = 160 - (v / 100) * 135;
                return (
                  <g key={v}>
                    <line x1={32} x2={534} y1={y} y2={y} stroke="#1a2232" strokeWidth={1} />
                    <text
                      x={26}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                      fontFamily="ui-monospace, Consolas, monospace"
                    >
                      {v}%
                    </text>
                  </g>
                );
              })}
              {weeklyData.map((w, idx) => {
                const slot = (534 - 36) / weeklyData.length;
                const bw = Math.max(4, slot - 2.5);
                const x = 36 + idx * slot;
                const fh = (w.pct / 100) * 135;
                return (
                  <g key={w.weekKey}>
                    <rect x={x} y={25} width={bw} height={135} rx={2} fill="#141b27" />
                    {fh > 0 && (
                      <rect x={x} y={160 - fh} width={bw} height={fh} rx={2} className="accent-fill" />
                    )}
                  </g>
                );
              })}
              <text x={36} y={182} fontSize="10" fill="#64748b">Jan</text>
              <text x={280} y={182} textAnchor="middle" fontSize="10" fill="#64748b">Jul</text>
              <text x={534} y={182} textAnchor="end" fontSize="10" fill="#64748b">Dec</text>
            </svg>
          </div>
        </section>
      </div>

      {/* Workout History & Monthly Summaries */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start">
        <section
          aria-label="Workout history"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6"
        >
          <h2 className="text-base font-semibold text-slate-100">Workout history</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Completed timed sessions saved automatically to local storage.
          </p>

          {sessions.length === 0 ? (
            <p className="mt-5 rounded-lg bg-[#141b27] px-4 py-5 text-sm text-slate-400">
              No completed workout sessions recorded yet. Start any scheduled day from Calendar.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#1a2232] border-t border-[#1a2232]">
              {sessions.slice(0, 30).map((s) => {
                const isOpen = expandedSessionId === s.id;
                const tpl = WORKOUT_TEMPLATES[s.workoutCode];
                return (
                  <div key={s.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => {
                        onUiClick();
                        setExpandedSessionId(isOpen ? null : s.id);
                      }}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          Workout {s.workoutCode} · {s.workoutTitle || tpl.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                          {getShortDateLabel(s.dateKey)}, {YEAR} ·{' '}
                          {new Date(s.finishedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs text-slate-200 tabular-nums">
                          {formatDurationMMSS(s.durationSeconds)}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-500" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <ul className="mt-3 space-y-1 rounded-lg bg-[#141b27] p-3 text-xs text-slate-300 tabular-nums">
                        <li className="flex justify-between text-slate-400">
                          <span>Warm-up</span>
                          <span className="font-mono">{formatDurationMMSS(s.warmupSeconds)}</span>
                        </li>
                        {s.exercises.map((ex, idx) => (
                          <li key={`${ex.exerciseId}-${idx}`} className="flex justify-between">
                            <span>{ex.name}</span>
                            <span className="font-mono text-slate-400">
                              {formatDurationMMSS(ex.durationSeconds)}
                            </span>
                          </li>
                        ))}
                        <li className="flex justify-between text-slate-400">
                          <span>Cooldown</span>
                          <span className="font-mono">{formatDurationMMSS(s.cooldownSeconds)}</span>
                        </li>
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-label="Monthly summaries"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6"
        >
          <h2 className="text-base font-semibold text-slate-100">Monthly summaries</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#1d2636] text-slate-400">
                  <th className="py-2 pr-3 font-medium">Month</th>
                  <th className="py-2 pr-3 text-right font-medium">Completed</th>
                  <th className="py-2 pr-3 text-right font-medium">Rate</th>
                  <th className="py-2 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18202e]">
                {monthlyData.map((m) => (
                  <tr key={m.monthKey}>
                    <td className="py-2.5 pr-3 text-slate-200">{m.name}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-300">
                      {m.completed}/{m.scheduled}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-300">{m.pct}%</td>
                    <td className="py-2.5 text-right font-mono text-slate-400">
                      {m.totalSeconds > 0 ? formatTotalTrainingTime(m.totalSeconds) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Optional Body Measurements */}
      <section
        aria-label="Optional body measurements"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_minmax(0,1fr)] items-start"
      >
        <form
          onSubmit={handleSaveMeasurementSubmit}
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-100">Optional measurements</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              All fields are optional and measured in {unitLabel}.
            </p>
          </div>

          <label className="block text-xs font-medium text-slate-300">
            Month
            <select
              value={formMonthKey}
              onChange={(e) => loadMonthIntoForm(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 text-sm text-slate-100 focus:border-[var(--accent)] focus:outline-none"
            >
              {Array.from({ length: 12 }, (_, idx) => {
                const key = formatMonthKey(YEAR, idx);
                return (
                  <option key={key} value={key}>
                    {getMonthLabel(key)}
                    {measurements[key] ? ' (saved)' : ''}
                  </option>
                );
              })}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'm-calves', label: `Calves (${unitLabel})`, val: calves, set: setCalves },
              { id: 'm-thighs', label: `Thighs (${unitLabel})`, val: thighs, set: setThighs },
              { id: 'm-waist', label: `Waist (${unitLabel})`, val: waist, set: setWaist },
              { id: 'm-biceps', label: `Biceps (${unitLabel})`, val: biceps, set: setBiceps },
              { id: 'm-forearms', label: `Forearms (${unitLabel})`, val: forearms, set: setForearms },
              { id: 'm-chest', label: `Chest (${unitLabel})`, val: chest, set: setChest },
            ].map((f) => (
              <label key={f.id} htmlFor={f.id} className="block text-xs font-medium text-slate-300">
                {f.label}
                <input
                  id={f.id}
                  type="number"
                  step="0.1"
                  min={0}
                  max={2000}
                  inputMode="decimal"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums placeholder:font-sans placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            ))}
          </div>

          <label className="block text-xs font-medium text-slate-300">
            Notes
            <textarea
              rows={2}
              value={measNotes}
              onChange={(e) => setMeasNotes(e.target.value)}
              placeholder="Optional notes"
              className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          {measError && <p className="text-xs text-red-300">{measError}</p>}
          {measSaved && <p className="text-xs accent-text">{measSaved}</p>}

          <button
            type="submit"
            className="accent-bg w-full rounded-xl px-4 py-2.5 text-sm font-semibold motion-safe-transition"
          >
            {measurements[formMonthKey] ? 'Update record' : 'Save record'}
          </button>
        </form>

        <div className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6">
          <h3 className="text-base font-semibold text-slate-100">Measurement records</h3>
          {sortedMeasurements.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No measurement records saved yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#1d2636] text-slate-400">
                    <th className="py-2 pr-3 font-medium">Month</th>
                    <th className="py-2 pr-3 text-right font-medium">Calves</th>
                    <th className="py-2 pr-3 text-right font-medium">Thighs</th>
                    <th className="py-2 pr-3 text-right font-medium">Waist</th>
                    <th className="py-2 pr-3 text-right font-medium">Biceps</th>
                    <th className="py-2 pr-3 text-right font-medium">Forearms</th>
                    <th className="py-2 pr-3 text-right font-medium">Chest</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18202e]">
                  {sortedMeasurements.map((m) => {
                    const u = m.unitSystem === 'imperial' ? 'in' : 'cm';
                    return (
                      <tr key={m.monthKey}>
                        <td className="py-3 pr-3 font-medium text-slate-100">
                          {getMonthLabel(m.monthKey)}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.calves !== null ? `${m.calves} ${u}` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.thighs !== null ? `${m.thighs} ${u}` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.waist !== null ? `${m.waist} ${u}` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.biceps !== null ? `${m.biceps} ${u}` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.forearms !== null ? `${m.forearms} ${u}` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-300">
                          {m.chest !== null ? `${m.chest} ${u}` : '—'}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => loadMonthIntoForm(m.monthKey)}
                            aria-label={`Edit ${getMonthLabel(m.monthKey)}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#192130] hover:text-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteMonth(m.monthKey)}
                            aria-label={`Delete ${getMonthLabel(m.monthKey)}`}
                            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Optional Progress Photos & Milestone Documentation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        <section
          aria-label="Optional progress photos"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Optional progress photos</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Stored locally in browser storage and resized automatically to keep memory usage low.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-2.5">
            <label className="flex-1 min-w-[140px] text-xs font-medium text-slate-300">
              Label
              <input
                type="text"
                value={photoLabel}
                onChange={(e) => setPhotoLabel(e.target.value)}
                placeholder="Day 001, Month 1, Q1…"
                className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 text-xs text-slate-100 focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-slate-300">
              Date
              <input
                type="date"
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="mt-1.5 block rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
            <button
              type="button"
              disabled={photoBusy}
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-[#2a364c] bg-[#141b27] px-3.5 text-xs font-medium text-slate-100 hover:border-slate-400 whitespace-nowrap disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {photoBusy ? 'Processing…' : 'Add photo'}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
          </div>

          {photoError && <p className="mt-2 text-xs text-red-300">{photoError}</p>}

          {photos.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No photos added. This section is optional.</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-lg border border-[#1d2636] bg-[#0b0f17]"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="block w-full aspect-[3/4] overflow-hidden"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`${photo.label} (${photo.dateKey})`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="flex items-center justify-between gap-1 px-2.5 py-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-200">{photo.label}</p>
                      <p className="font-mono text-[10px] text-slate-500 tabular-nums">{photo.dateKey}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDeletePhoto(photo)}
                      aria-label={`Delete photo ${photo.label}`}
                      className="rounded p-1 text-slate-500 hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Optional documentation"
          className="rounded-xl border border-[#1d2636] bg-[#10151f] p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-100">Optional documentation</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Optional checkpoints for Day 001, monthly reviews, quarterly reviews, and Day 365.
            </p>
          </div>

          <label className="block text-xs font-medium text-slate-300">
            Checkpoint
            <select
              value={selectedDocKey}
              onChange={(e) => handleSelectDoc(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 text-sm text-slate-100 focus:border-[var(--accent)] focus:outline-none"
            >
              {DOC_OPTIONS.map((opt) => (
                <option key={opt.docKey} value={opt.docKey}>
                  {opt.title} · {opt.periodLabel}
                  {documentation[opt.docKey] ? ' (saved)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-300">
            Notes ({activeDocMeta.periodLabel})
            <textarea
              rows={5}
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="Optional observations, consistency notes, or summary."
              className="mt-1.5 w-full rounded-lg border border-[#253145] bg-[#0b0f17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
            />
          </label>

          {docFeedback && <p className="text-xs accent-text">{docFeedback}</p>}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveDoc}
              className="accent-bg flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold motion-safe-transition"
            >
              Save entry
            </button>
            {documentation[selectedDocKey] && (
              <button
                type="button"
                onClick={() => {
                  onDeleteDocumentation(selectedDocKey);
                  setDocNotes('');
                  setDocFeedback('Entry removed.');
                }}
                className="rounded-xl border border-[#253145] bg-[#141b27] px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-red-400/50 hover:text-red-200"
              >
                Clear
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Lightbox for Progress Photo */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxPhoto(null);
          }}
        >
          <div className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-xl border border-[#263247] bg-[#0f141e]">
            <div className="flex items-center justify-between gap-4 border-b border-[#1d2636] px-4 py-3 text-sm">
              <span className="font-medium text-slate-100">
                {lightboxPhoto.label} · {lightboxPhoto.dateKey}
              </span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Close photo preview"
                className="rounded-lg p-1 text-slate-400 hover:bg-[#192130] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.label}
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={pendingDeleteMonth !== null}
        title="Delete measurement record?"
        description={
          pendingDeleteMonth
            ? `Remove saved measurements for ${getMonthLabel(pendingDeleteMonth)}?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (pendingDeleteMonth) {
            onDeleteMeasurement(pendingDeleteMonth);
            if (formMonthKey === pendingDeleteMonth) loadMonthIntoForm(pendingDeleteMonth);
          }
          setPendingDeleteMonth(null);
        }}
        onCancel={() => setPendingDeleteMonth(null)}
      />

      <ConfirmModal
        open={pendingDeletePhoto !== null}
        title="Delete progress photo?"
        description={
          pendingDeletePhoto
            ? `Remove "${pendingDeletePhoto.label}" (${pendingDeletePhoto.dateKey}) from local storage?`
            : ''
        }
        confirmLabel="Delete photo"
        destructive
        onConfirm={() => {
          if (pendingDeletePhoto) onDeletePhoto(pendingDeletePhoto.id);
          setPendingDeletePhoto(null);
        }}
        onCancel={() => setPendingDeletePhoto(null)}
      />
    </div>
  );
};
