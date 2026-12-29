import { DayPlan, WeekdayIndex, WorkoutCode, WorkoutSegment, WorkoutTemplate } from '../types';
import { EXERCISE_MAP } from './exercises';

export const YEAR = 2027;
export const TOTAL_SCHEDULED_TRAINING_DAYS = 261;
export const TOTAL_RECOVERY_DAYS = 104;

export const WARMUP_SECONDS = 150; // 2:30
export const TRANSITION_SECONDS = 15; // 0:15
export const COOLDOWN_SECONDS = 120; // 2:00

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WEEKDAY_SHORT_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_MIN_MON_FIRST = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function computeTotalSeconds(exercises: { durationSeconds: number }[]): number {
  const work = exercises.reduce((sum, ex) => sum + ex.durationSeconds, 0);
  const transitions = Math.max(0, exercises.length - 1) * TRANSITION_SECONDS;
  return WARMUP_SECONDS + work + transitions + COOLDOWN_SECONDS;
}

const workoutAExercises = [
  { exerciseId: 'standing-calf-raises' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'bodyweight-squats' as const, durationSeconds: 180 }, // 3:00
  { exerciseId: 'reverse-lunges' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'glute-bridges' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'reverse-crunches' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'regular-push-ups' as const, durationSeconds: 150 }, // 2:30
];

const workoutBExercises = [
  { exerciseId: 'self-resisted-wrist-curls' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'self-resisted-reverse-wrist-curls' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'self-resisted-hammer-curls' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'isometric-grip-holds' as const, durationSeconds: 90 }, // 1:30
  { exerciseId: 'self-resisted-biceps-curls' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'diamond-push-ups' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'close-grip-push-ups' as const, durationSeconds: 120 }, // 2:00
];

const workoutCExercises = [
  { exerciseId: 'single-leg-calf-raises' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'bulgarian-split-squats' as const, durationSeconds: 180 }, // 3:00
  { exerciseId: 'bodyweight-squats' as const, durationSeconds: 180 }, // 3:00
  { exerciseId: 'leg-raises' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'plank' as const, durationSeconds: 90 }, // 1:30
  { exerciseId: 'regular-push-ups' as const, durationSeconds: 150 }, // 2:30
];

const workoutDExercises = [
  { exerciseId: 'standing-calf-raises' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'single-leg-calf-raises' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'reverse-lunges' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'self-resisted-wrist-curls' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'reverse-crunches' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'plank' as const, durationSeconds: 90 }, // 1:30
];

const workoutEExercises = [
  { exerciseId: 'single-leg-calf-raises' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'self-resisted-reverse-wrist-curls' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'isometric-grip-holds' as const, durationSeconds: 90 }, // 1:30
  { exerciseId: 'self-resisted-biceps-curls' as const, durationSeconds: 150 }, // 2:30
  { exerciseId: 'close-grip-push-ups' as const, durationSeconds: 120 }, // 2:00
  { exerciseId: 'regular-push-ups' as const, durationSeconds: 150 }, // 2:30
];

export const WORKOUT_TEMPLATES: Record<WorkoutCode, WorkoutTemplate> = {
  A: {
    code: 'A',
    label: 'Workout A',
    title: 'Legs, Abs and Chest',
    shortTitle: 'Legs · Abs · Chest',
    exercises: workoutAExercises,
    warmupSeconds: WARMUP_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    cooldownSeconds: COOLDOWN_SECONDS,
    totalSeconds: computeTotalSeconds(workoutAExercises), // 1215s = 20:15
  },
  B: {
    code: 'B',
    label: 'Workout B',
    title: 'Forearms and Arms',
    shortTitle: 'Forearms · Arms',
    exercises: workoutBExercises,
    warmupSeconds: WARMUP_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    cooldownSeconds: COOLDOWN_SECONDS,
    totalSeconds: computeTotalSeconds(workoutBExercises), // 1200s = 20:00
  },
  C: {
    code: 'C',
    label: 'Workout C',
    title: 'Legs, Abs and Chest',
    shortTitle: 'Legs · Abs · Chest',
    exercises: workoutCExercises,
    warmupSeconds: WARMUP_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    cooldownSeconds: COOLDOWN_SECONDS,
    totalSeconds: computeTotalSeconds(workoutCExercises), // 1215s = 20:15
  },
  D: {
    code: 'D',
    label: 'Workout D',
    title: 'Calves, Legs, Forearms and Abs',
    shortTitle: 'Calves · Legs · Forearms · Abs',
    exercises: workoutDExercises,
    warmupSeconds: WARMUP_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    cooldownSeconds: COOLDOWN_SECONDS,
    totalSeconds: computeTotalSeconds(workoutDExercises), // 1095s = 18:15
  },
  E: {
    code: 'E',
    label: 'Workout E',
    title: 'Calves, Forearms, Arms and Chest',
    shortTitle: 'Calves · Forearms · Arms · Chest',
    exercises: workoutEExercises,
    warmupSeconds: WARMUP_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    cooldownSeconds: COOLDOWN_SECONDS,
    totalSeconds: computeTotalSeconds(workoutEExercises), // 1125s = 18:45
  },
};

export const WEEKDAY_TO_WORKOUT: Record<WeekdayIndex, WorkoutCode | null> = {
  1: 'A', // Monday
  2: 'B', // Tuesday
  3: 'C', // Wednesday
  4: null, // Thursday (Recovery)
  5: 'D', // Friday
  6: 'E', // Saturday
  0: null, // Sunday (Recovery)
};

export function buildWorkoutTimeline(code: WorkoutCode): {
  segments: WorkoutSegment[];
  totalSeconds: number;
} {
  const tpl = WORKOUT_TEMPLATES[code];
  const segments: WorkoutSegment[] = [];
  let cursor = 0;

  const firstDef = EXERCISE_MAP[tpl.exercises[0].exerciseId];

  // 1. Warm-up (2:30)
  segments.push({
    id: `${code}-warmup`,
    kind: 'warmup',
    index: segments.length,
    name: 'Warm-up',
    typeLabel: 'Preparation · 2:30',
    instruction:
      'Perform gentle joint mobility: ankle circles, hip hinges, easy marching in place, wrist rolls, and relaxed arm swings.',
    detailSteps: [
      'Gradually raise heart rate without fatiguing working muscles.',
      'Rotate wrists, elbows, ankles, and hips smoothly in both directions.',
      'Transition automatically into the first exercise when the countdown ends.',
    ],
    durationSeconds: tpl.warmupSeconds,
    startOffsetSeconds: cursor,
    endOffsetSeconds: cursor + tpl.warmupSeconds,
    bilateral: false,
    upcomingLabel: firstDef.name,
    upcomingDurationSeconds: tpl.exercises[0].durationSeconds,
  });
  cursor += tpl.warmupSeconds;

  // 2. Main Exercises separated by 0:15 transitions
  tpl.exercises.forEach((slot, idx) => {
    const def = EXERCISE_MAP[slot.exerciseId];
    const isLast = idx === tpl.exercises.length - 1;
    const nextSlot = !isLast ? tpl.exercises[idx + 1] : null;
    const nextDef = nextSlot ? EXERCISE_MAP[nextSlot.exerciseId] : null;

    segments.push({
      id: `${code}-ex-${idx}-${slot.exerciseId}`,
      kind: 'exercise',
      index: segments.length,
      exerciseIndex: idx,
      exerciseId: slot.exerciseId,
      name: def.name,
      typeLabel: def.typeLabel,
      instruction: def.shortInstruction,
      detailSteps: def.detailSteps,
      durationSeconds: slot.durationSeconds,
      startOffsetSeconds: cursor,
      endOffsetSeconds: cursor + slot.durationSeconds,
      bilateral: def.bilateral,
      bilateralHint: def.bilateralHint,
      upcomingLabel: nextDef ? nextDef.name : 'Cooldown',
      upcomingDurationSeconds: nextSlot ? nextSlot.durationSeconds : tpl.cooldownSeconds,
    });
    cursor += slot.durationSeconds;

    if (!isLast && nextDef && nextSlot) {
      segments.push({
        id: `${code}-tr-${idx}`,
        kind: 'transition',
        index: segments.length,
        name: 'Transition',
        typeLabel: 'Rest · 0:15',
        instruction: `Reset posture, breathe calmly, and get ready for ${nextDef.name}.`,
        durationSeconds: tpl.transitionSeconds,
        startOffsetSeconds: cursor,
        endOffsetSeconds: cursor + tpl.transitionSeconds,
        bilateral: false,
        upcomingLabel: nextDef.name,
        upcomingDurationSeconds: nextSlot.durationSeconds,
      });
      cursor += tpl.transitionSeconds;
    }
  });

  // 3. Cooldown (2:00)
  segments.push({
    id: `${code}-cooldown`,
    kind: 'cooldown',
    index: segments.length,
    name: 'Cooldown',
    typeLabel: 'Recovery · 2:00',
    instruction:
      'Slow breathing and gentle static holds for calves, thighs, forearms, chest, and shoulders until the session finishes automatically.',
    detailSteps: [
      'Take slow nasal breaths to lower heart rate smoothly.',
      'Hold light, comfortable stretches with zero bouncing.',
      'The completed workout saves automatically when this timer reaches 0:00.',
    ],
    durationSeconds: tpl.cooldownSeconds,
    startOffsetSeconds: cursor,
    endOffsetSeconds: cursor + tpl.cooldownSeconds,
    bilateral: false,
    upcomingLabel: 'Session complete',
  });
  cursor += tpl.cooldownSeconds;

  return { segments, totalSeconds: cursor };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function formatMonthKey(year: number, monthIndex: number): string {
  return `${year}-${pad2(monthIndex + 1)}`;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function getWeekdayIndex(year: number, monthIndex: number, day: number): WeekdayIndex {
  return new Date(Date.UTC(year, monthIndex, day)).getUTCDay() as WeekdayIndex;
}

export function getWeekKey(year: number, monthIndex: number, day: number): string {
  const d = new Date(Date.UTC(year, monthIndex, day));
  const dow = d.getUTCDay();
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + offsetToMonday);
  return formatDateKey(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function generate2027Calendar(): DayPlan[] {
  const days: DayPlan[] = [];
  for (let month = 0; month < 12; month++) {
    const count = getDaysInMonth(YEAR, month);
    for (let day = 1; day <= count; day++) {
      const weekday = getWeekdayIndex(YEAR, month, day);
      const workoutCode = WEEKDAY_TO_WORKOUT[weekday];
      days.push({
        dateKey: formatDateKey(YEAR, month, day),
        year: YEAR,
        month,
        day,
        weekday,
        weekdayName: WEEKDAY_NAMES[weekday],
        isTrainingDay: workoutCode !== null,
        workoutCode: workoutCode ?? undefined,
        recoveryLabel: workoutCode === null ? 'Recovery' : undefined,
        weekKey: getWeekKey(YEAR, month, day),
      });
    }
  }
  return days;
}

export const CALENDAR_2027: DayPlan[] = generate2027Calendar();

export const DAY_PLAN_MAP: Record<string, DayPlan> = CALENDAR_2027.reduce(
  (acc, plan) => {
    acc[plan.dateKey] = plan;
    return acc;
  },
  {} as Record<string, DayPlan>
);

export function getLocalTodayKey(): string {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getHumanDateLabel(dateKey: string): string {
  const plan = DAY_PLAN_MAP[dateKey];
  if (!plan) return dateKey;
  return `${plan.weekdayName}, ${MONTH_NAMES[plan.month]} ${plan.day}, ${plan.year}`;
}

export function getShortDateLabel(dateKey: string): string {
  const plan = DAY_PLAN_MAP[dateKey];
  if (!plan) return dateKey;
  return `${MONTH_SHORT[plan.month]} ${plan.day}`;
}

export function getMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]) - 1;
  if (!Number.isFinite(y) || m < 0 || m > 11) return monthKey;
  return `${MONTH_NAMES[m]} ${y}`;
}

export function formatDurationMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${pad2(secs)}`;
}

export function formatTotalTrainingTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}
