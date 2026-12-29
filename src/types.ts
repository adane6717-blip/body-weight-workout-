export type MainTab = 'calendar' | 'progress' | 'settings';

export type WorkoutCode = 'A' | 'B' | 'C' | 'D' | 'E';

export type ExerciseCategory =
  | 'Calves'
  | 'Legs'
  | 'Abs'
  | 'Forearms'
  | 'Arms'
  | 'Chest';

export type ExerciseId =
  | 'standing-calf-raises'
  | 'bodyweight-squats'
  | 'reverse-lunges'
  | 'glute-bridges'
  | 'reverse-crunches'
  | 'regular-push-ups'
  | 'self-resisted-wrist-curls'
  | 'self-resisted-reverse-wrist-curls'
  | 'self-resisted-hammer-curls'
  | 'isometric-grip-holds'
  | 'self-resisted-biceps-curls'
  | 'diamond-push-ups'
  | 'close-grip-push-ups'
  | 'single-leg-calf-raises'
  | 'bulgarian-split-squats'
  | 'leg-raises'
  | 'plank';

export interface ExerciseDefinition {
  id: ExerciseId;
  name: string;
  category: ExerciseCategory;
  typeLabel: string;
  bilateral: boolean;
  bilateralHint?: string;
  shortInstruction: string;
  detailSteps: string[];
}

export interface WorkoutExerciseSlot {
  exerciseId: ExerciseId;
  durationSeconds: number;
}

export interface WorkoutTemplate {
  code: WorkoutCode;
  label: string; // "Workout A"
  title: string; // "Legs, Abs and Chest"
  shortTitle: string;
  exercises: WorkoutExerciseSlot[];
  warmupSeconds: number;
  transitionSeconds: number;
  cooldownSeconds: number;
  totalSeconds: number;
}

export type SegmentKind = 'warmup' | 'exercise' | 'transition' | 'cooldown';

export interface WorkoutSegment {
  id: string;
  kind: SegmentKind;
  index: number;
  exerciseIndex?: number; // 0-based index among main exercises
  exerciseId?: ExerciseId;
  name: string;
  typeLabel: string;
  instruction: string;
  detailSteps?: string[];
  durationSeconds: number;
  startOffsetSeconds: number;
  endOffsetSeconds: number;
  bilateral: boolean;
  bilateralHint?: string;
  upcomingLabel?: string;
  upcomingDurationSeconds?: number;
}

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon ... 6 = Sat

export interface DayPlan {
  dateKey: string; // YYYY-MM-DD local calendar date
  year: 2027;
  month: number; // 0-11
  day: number; // 1-31
  weekday: WeekdayIndex;
  weekdayName: string;
  isTrainingDay: boolean;
  workoutCode?: WorkoutCode;
  recoveryLabel?: 'Recovery';
  weekKey: string; // YYYY-MM-DD of Monday in that calendar week
}

export interface CompletedSegmentSummary {
  exerciseId: ExerciseId;
  name: string;
  category: ExerciseCategory;
  durationSeconds: number;
}

export interface WorkoutSession {
  id: string;
  dateKey: string; // YYYY-MM-DD
  workoutCode: WorkoutCode;
  workoutTitle: string;
  startedAt: string; // ISO timestamp
  finishedAt: string; // ISO timestamp
  durationSeconds: number; // total scheduled duration completed
  warmupSeconds: number;
  cooldownSeconds: number;
  exercises: CompletedSegmentSummary[];
  notes: string;
}

export interface CompletionRecord {
  dateKey: string; // YYYY-MM-DD
  completed: boolean;
  updatedAt: string; // ISO timestamp
  source: 'auto' | 'manual';
  workoutCode?: WorkoutCode;
}

export type MeasurementUnitSystem = 'metric' | 'imperial';

export interface MonthlyMeasurement {
  monthKey: string; // YYYY-MM
  unitSystem: MeasurementUnitSystem;
  calves: number | null;
  thighs: number | null;
  waist: number | null;
  biceps: number | null;
  forearms: number | null;
  chest: number | null;
  notes: string;
  updatedAt: string;
}

export interface ProgressPhoto {
  id: string;
  label: string; // e.g., "Day 001", "2027-01", "Q1 Review", "Day 365"
  dateKey: string; // YYYY-MM-DD
  dataUrl: string; // compressed JPEG data URL stored locally in IndexedDB
  createdAt: string;
}

export type DocKind = 'day001' | 'monthly' | 'quarterly' | 'day365';

export interface OptionalDocumentation {
  docKey: string; // "day-001" | "month-2027-01" | "quarter-2027-Q1" | "day-365"
  kind: DocKind;
  title: string;
  periodLabel: string;
  notes: string;
  updatedAt: string;
}

export type ReducedMotionPreference = 'system' | 'on' | 'off';
export type AccentTheme = 'emerald' | 'lime' | 'slate';

export interface SoundSettings {
  muted: boolean;
  volume: number; // 0 to 1
}

export interface FullscreenPreferences {
  showShortcutHints: boolean;
  showWorkoutToggle: boolean;
}

export interface AppSettings {
  sound: SoundSettings;
  reducedMotion: ReducedMotionPreference;
  accentTheme: AccentTheme;
  measurementUnits: MeasurementUnitSystem;
  fullscreen: FullscreenPreferences;
}

export interface BackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  settings: AppSettings;
  completions: Record<string, CompletionRecord>;
  sessions: WorkoutSession[];
  measurements: Record<string, MonthlyMeasurement>;
  photos: ProgressPhoto[];
  documentation: Record<string, OptionalDocumentation>;
}

export interface AppStateData {
  settings: AppSettings;
  completions: Record<string, CompletionRecord>;
  sessions: WorkoutSession[];
  measurements: Record<string, MonthlyMeasurement>;
  photos: ProgressPhoto[];
  documentation: Record<string, OptionalDocumentation>;
}

export type SoundEffectId =
  | 'countdownTick'
  | 'exerciseStart'
  | 'exerciseFinish'
  | 'transitionWhoosh'
  | 'halfwayDing'
  | 'workoutComplete'
  | 'uiClick';
