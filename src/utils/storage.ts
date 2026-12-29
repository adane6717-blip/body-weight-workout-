import { EXERCISE_MAP } from '../data/exercises';
import { WORKOUT_TEMPLATES } from '../data/schedule';
import {
  AccentTheme,
  AppSettings,
  AppStateData,
  BackupPayload,
  CompletedSegmentSummary,
  CompletionRecord,
  DocKind,
  ExerciseId,
  MonthlyMeasurement,
  OptionalDocumentation,
  ProgressPhoto,
  WorkoutCode,
  WorkoutSession,
} from '../types';

export const SCHEMA_VERSION = 2;
const DB_NAME = 'training-2027-local-db';
const DB_VERSION = 2;
const STORE_KV = 'kv';
const STORE_COMPLETIONS = 'completions';
const STORE_SESSIONS = 'sessions';
const STORE_MEASUREMENTS = 'measurements';
const STORE_PHOTOS = 'photos';
const STORE_DOCS = 'documentation';
const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: AppSettings = {
  sound: {
    muted: false,
    volume: 0.7,
  },
  reducedMotion: 'system',
  accentTheme: 'emerald',
  measurementUnits: 'metric',
  fullscreen: {
    showShortcutHints: true,
    showWorkoutToggle: true,
  },
};

export function createDefaultAppState(): AppStateData {
  return {
    settings: {
      sound: { ...DEFAULT_SETTINGS.sound },
      reducedMotion: DEFAULT_SETTINGS.reducedMotion,
      accentTheme: DEFAULT_SETTINGS.accentTheme,
      measurementUnits: DEFAULT_SETTINGS.measurementUnits,
      fullscreen: { ...DEFAULT_SETTINGS.fullscreen },
    },
    completions: {},
    sessions: [],
    measurements: {},
    photos: [],
    documentation: {},
  };
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser context.'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
        if (!db.objectStoreNames.contains(STORE_COMPLETIONS)) {
          db.createObjectStore(STORE_COMPLETIONS, { keyPath: 'dateKey' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_MEASUREMENTS)) {
          db.createObjectStore(STORE_MEASUREMENTS, { keyPath: 'monthKey' });
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'docKey' });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error('Unable to open local database.'));
      };
    });
  }
  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Database operation failed.'));
  });
}

function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Database transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Database transaction was aborted.'));
  });
}

export function formatStorageError(err: unknown): string {
  if (err && typeof err === 'object') {
    const name = (err as { name?: string }).name ?? '';
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      return 'Browser storage is full. Export a backup and remove old progress photos to free space.';
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return 'Could not save data locally.';
}

function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value);
}

function isWorkoutCode(value: unknown): value is WorkoutCode {
  return value === 'A' || value === 'B' || value === 'C' || value === 'D' || value === 'E';
}

function sanitizeSettings(raw: unknown): AppSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawSound = (s.sound && typeof s.sound === 'object' ? s.sound : {}) as Record<string, unknown>;
  const muted =
    typeof rawSound.muted === 'boolean'
      ? rawSound.muted
      : typeof s.soundCues === 'boolean'
      ? !s.soundCues
      : DEFAULT_SETTINGS.sound.muted;
  const volume =
    typeof rawSound.volume === 'number' && Number.isFinite(rawSound.volume)
      ? Math.max(0, Math.min(1, rawSound.volume))
      : DEFAULT_SETTINGS.sound.volume;

  const reducedMotion =
    s.reducedMotion === 'on' || s.reducedMotion === 'off' || s.reducedMotion === 'system'
      ? s.reducedMotion
      : 'system';

  const accentTheme: AccentTheme =
    s.accentTheme === 'lime' || s.accentTheme === 'slate' || s.accentTheme === 'emerald'
      ? s.accentTheme
      : 'emerald';

  const measurementUnits =
    s.measurementUnits === 'imperial' || s.measurementUnits === 'metric'
      ? s.measurementUnits
      : 'metric';

  const rawFs = (s.fullscreen && typeof s.fullscreen === 'object' ? s.fullscreen : {}) as Record<
    string,
    unknown
  >;

  return {
    sound: { muted, volume },
    reducedMotion,
    accentTheme,
    measurementUnits,
    fullscreen: {
      showShortcutHints:
        typeof rawFs.showShortcutHints === 'boolean' ? rawFs.showShortcutHints : true,
      showWorkoutToggle:
        typeof rawFs.showWorkoutToggle === 'boolean' ? rawFs.showWorkoutToggle : true,
    },
  };
}

export async function loadAppState(): Promise<{ state: AppStateData; warning?: string }> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(
      [STORE_KV, STORE_COMPLETIONS, STORE_SESSIONS, STORE_MEASUREMENTS, STORE_PHOTOS, STORE_DOCS],
      'readonly'
    );

    const [settingsRaw, completionsArr, sessionsArr, measurementsArr, photosArr, docsArr] =
      await Promise.all([
        requestToPromise(tx.objectStore(STORE_KV).get(SETTINGS_KEY)),
        requestToPromise<CompletionRecord[]>(tx.objectStore(STORE_COMPLETIONS).getAll()),
        requestToPromise<WorkoutSession[]>(tx.objectStore(STORE_SESSIONS).getAll()),
        requestToPromise<MonthlyMeasurement[]>(tx.objectStore(STORE_MEASUREMENTS).getAll()),
        requestToPromise<ProgressPhoto[]>(tx.objectStore(STORE_PHOTOS).getAll()),
        requestToPromise<OptionalDocumentation[]>(tx.objectStore(STORE_DOCS).getAll()),
      ]);

    const completions: Record<string, CompletionRecord> = {};
    for (const c of completionsArr) {
      if (c && isValidDateKey(c.dateKey)) {
        completions[c.dateKey] = c;
      }
    }

    const measurements: Record<string, MonthlyMeasurement> = {};
    for (const m of measurementsArr) {
      if (m && isValidMonthKey(m.monthKey)) {
        measurements[m.monthKey] = {
          monthKey: m.monthKey,
          unitSystem: m.unitSystem === 'imperial' ? 'imperial' : 'metric',
          calves: typeof m.calves === 'number' ? m.calves : null,
          thighs: typeof m.thighs === 'number' ? m.thighs : null,
          waist: typeof m.waist === 'number' ? m.waist : null,
          biceps: typeof m.biceps === 'number' ? m.biceps : null,
          forearms: typeof m.forearms === 'number' ? m.forearms : null,
          chest: typeof m.chest === 'number' ? m.chest : null,
          notes: typeof m.notes === 'string' ? m.notes : '',
          updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : new Date().toISOString(),
        };
      }
    }

    const documentation: Record<string, OptionalDocumentation> = {};
    for (const d of docsArr) {
      if (d && typeof d.docKey === 'string') {
        documentation[d.docKey] = d;
      }
    }

    const sessions = [...sessionsArr]
      .filter((s) => s && typeof s.id === 'string' && isValidDateKey(s.dateKey) && isWorkoutCode(s.workoutCode))
      .sort((a, b) => (b.finishedAt || b.dateKey).localeCompare(a.finishedAt || a.dateKey));

    const photos = [...photosArr]
      .filter((p) => p && typeof p.id === 'string' && typeof p.dataUrl === 'string')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      state: {
        settings: sanitizeSettings(settingsRaw),
        completions,
        sessions,
        measurements,
        photos,
        documentation,
      },
    };
  } catch (err) {
    return {
      state: createDefaultAppState(),
      warning: formatStorageError(err),
    };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_KV, 'readwrite');
  tx.objectStore(STORE_KV).put(sanitizeSettings(settings), SETTINGS_KEY);
  await transactionComplete(tx);
}

export async function saveCompletion(record: CompletionRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_COMPLETIONS, 'readwrite');
  tx.objectStore(STORE_COMPLETIONS).put(record);
  await transactionComplete(tx);
}

export async function saveWorkoutSession(session: WorkoutSession): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_SESSIONS, 'readwrite');
  tx.objectStore(STORE_SESSIONS).put(session);
  await transactionComplete(tx);
}

export async function saveMeasurement(record: MonthlyMeasurement): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
  tx.objectStore(STORE_MEASUREMENTS).put(record);
  await transactionComplete(tx);
}

export async function deleteMeasurement(monthKey: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
  tx.objectStore(STORE_MEASUREMENTS).delete(monthKey);
  await transactionComplete(tx);
}

export async function savePhoto(photo: ProgressPhoto): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PHOTOS, 'readwrite');
  tx.objectStore(STORE_PHOTOS).put(photo);
  await transactionComplete(tx);
}

export async function deletePhoto(photoId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PHOTOS, 'readwrite');
  tx.objectStore(STORE_PHOTOS).delete(photoId);
  await transactionComplete(tx);
}

export async function saveDocumentation(doc: OptionalDocumentation): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DOCS, 'readwrite');
  tx.objectStore(STORE_DOCS).put(doc);
  await transactionComplete(tx);
}

export async function deleteDocumentation(docKey: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_DOCS, 'readwrite');
  tx.objectStore(STORE_DOCS).delete(docKey);
  await transactionComplete(tx);
}

export async function replaceAllData(state: AppStateData): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_KV, STORE_COMPLETIONS, STORE_SESSIONS, STORE_MEASUREMENTS, STORE_PHOTOS, STORE_DOCS],
    'readwrite'
  );

  tx.objectStore(STORE_KV).clear();
  tx.objectStore(STORE_COMPLETIONS).clear();
  tx.objectStore(STORE_SESSIONS).clear();
  tx.objectStore(STORE_MEASUREMENTS).clear();
  tx.objectStore(STORE_PHOTOS).clear();
  tx.objectStore(STORE_DOCS).clear();

  tx.objectStore(STORE_KV).put(sanitizeSettings(state.settings), SETTINGS_KEY);

  for (const record of Object.values(state.completions)) {
    tx.objectStore(STORE_COMPLETIONS).put(record);
  }
  for (const session of state.sessions) {
    tx.objectStore(STORE_SESSIONS).put(session);
  }
  for (const meas of Object.values(state.measurements)) {
    tx.objectStore(STORE_MEASUREMENTS).put(meas);
  }
  for (const photo of state.photos) {
    tx.objectStore(STORE_PHOTOS).put(photo);
  }
  for (const doc of Object.values(state.documentation)) {
    tx.objectStore(STORE_DOCS).put(doc);
  }

  await transactionComplete(tx);
}

export async function clearAllData(): Promise<void> {
  await replaceAllData(createDefaultAppState());
}

export function buildBackupPayload(state: AppStateData): BackupPayload {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: sanitizeSettings(state.settings),
    completions: state.completions,
    sessions: state.sessions,
    measurements: state.measurements,
    photos: state.photos,
    documentation: state.documentation,
  };
}

export type ValidationResult =
  | {
      ok: true;
      payload: BackupPayload;
      summary: {
        completionsCount: number;
        sessionsCount: number;
        measurementsCount: number;
        photosCount: number;
        docsCount: number;
        exportedAt: string;
      };
    }
  | { ok: false; error: string };

function validateNullableNumber(val: unknown): number | null | 'INVALID' {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 2000) return 'INVALID';
  return Math.round(val * 100) / 100;
}

export function validateBackupPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  const ver = obj.schemaVersion;
  if (ver !== 1 && ver !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(ver ?? 'missing')}). Expected version 2.`,
    };
  }

  const settings = sanitizeSettings(obj.settings);

  // Completions
  const completions: Record<string, CompletionRecord> = {};
  if (obj.completions && typeof obj.completions === 'object' && !Array.isArray(obj.completions)) {
    for (const [k, v] of Object.entries(obj.completions as Record<string, unknown>)) {
      if (!isValidDateKey(k) || !v || typeof v !== 'object') continue;
      const item = v as Record<string, unknown>;
      completions[k] = {
        dateKey: k,
        completed: Boolean(item.completed),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
        source: item.source === 'auto' || item.source === 'workout' ? 'auto' : 'manual',
        workoutCode: isWorkoutCode(item.workoutCode) ? item.workoutCode : undefined,
      };
    }
  }

  // Sessions
  const sessions: WorkoutSession[] = [];
  if (Array.isArray(obj.sessions)) {
    for (const item of obj.sessions) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      if (typeof s.id !== 'string' || !isValidDateKey(s.dateKey)) continue;
      const code: WorkoutCode = isWorkoutCode(s.workoutCode) ? s.workoutCode : 'A';
      const tpl = WORKOUT_TEMPLATES[code];

      const exercises: CompletedSegmentSummary[] = Array.isArray(s.exercises)
        ? s.exercises
            .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
            .map((ex) => {
              const exId = ex.exerciseId as ExerciseId;
              const def = EXERCISE_MAP[exId];
              return {
                exerciseId: def ? def.id : 'standing-calf-raises',
                name: def ? def.name : String(ex.name ?? exId),
                category: def ? def.category : 'Legs',
                durationSeconds:
                  typeof ex.durationSeconds === 'number' && Number.isFinite(ex.durationSeconds)
                    ? Math.max(0, Math.round(ex.durationSeconds))
                    : 0,
              };
            })
        : [];

      sessions.push({
        id: s.id,
        dateKey: s.dateKey,
        workoutCode: code,
        workoutTitle: typeof s.workoutTitle === 'string' ? s.workoutTitle : tpl.title,
        startedAt: typeof s.startedAt === 'string' ? s.startedAt : `${s.dateKey}T00:00:00.000Z`,
        finishedAt: typeof s.finishedAt === 'string' ? s.finishedAt : `${s.dateKey}T00:00:00.000Z`,
        durationSeconds:
          typeof s.durationSeconds === 'number' && Number.isFinite(s.durationSeconds)
            ? Math.max(0, Math.round(s.durationSeconds))
            : tpl.totalSeconds,
        warmupSeconds:
          typeof s.warmupSeconds === 'number' ? Math.max(0, Math.round(s.warmupSeconds)) : tpl.warmupSeconds,
        cooldownSeconds:
          typeof s.cooldownSeconds === 'number' ? Math.max(0, Math.round(s.cooldownSeconds)) : tpl.cooldownSeconds,
        exercises,
        notes: typeof s.notes === 'string' ? s.notes.slice(0, 2000) : '',
      });
    }
  }

  // Measurements
  const measurements: Record<string, MonthlyMeasurement> = {};
  if (obj.measurements && typeof obj.measurements === 'object' && !Array.isArray(obj.measurements)) {
    for (const [k, v] of Object.entries(obj.measurements as Record<string, unknown>)) {
      if (!isValidMonthKey(k) || !v || typeof v !== 'object') continue;
      const m = v as Record<string, unknown>;
      const calves = validateNullableNumber(m.calves ?? m.calf);
      const thighs = validateNullableNumber(m.thighs ?? m.thigh);
      const waist = validateNullableNumber(m.waist);
      const biceps = validateNullableNumber(m.biceps ?? m.arm);
      const forearms = validateNullableNumber(m.forearms);
      const chest = validateNullableNumber(m.chest);

      if (
        calves === 'INVALID' ||
        thighs === 'INVALID' ||
        waist === 'INVALID' ||
        biceps === 'INVALID' ||
        forearms === 'INVALID' ||
        chest === 'INVALID'
      ) {
        return { ok: false, error: `Invalid numeric measurement found for month ${k}.` };
      }

      measurements[k] = {
        monthKey: k,
        unitSystem: m.unitSystem === 'imperial' ? 'imperial' : 'metric',
        calves,
        thighs,
        waist,
        biceps,
        forearms,
        chest,
        notes: typeof m.notes === 'string' ? m.notes.slice(0, 1000) : '',
        updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : new Date().toISOString(),
      };
    }
  }

  // Photos
  const photos: ProgressPhoto[] = [];
  if (Array.isArray(obj.photos)) {
    for (const p of obj.photos) {
      if (!p || typeof p !== 'object') continue;
      const item = p as Record<string, unknown>;
      if (
        typeof item.id === 'string' &&
        typeof item.dataUrl === 'string' &&
        item.dataUrl.startsWith('data:image/')
      ) {
        photos.push({
          id: item.id,
          label: typeof item.label === 'string' ? item.label.slice(0, 80) : 'Check-in',
          dateKey: isValidDateKey(item.dateKey) ? item.dateKey : '2027-01-01',
          dataUrl: item.dataUrl,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        });
      }
    }
  }

  // Optional documentation
  const documentation: Record<string, OptionalDocumentation> = {};
  if (obj.documentation && typeof obj.documentation === 'object' && !Array.isArray(obj.documentation)) {
    for (const [k, v] of Object.entries(obj.documentation as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const d = v as Record<string, unknown>;
      const kind: DocKind =
        d.kind === 'day001' || d.kind === 'monthly' || d.kind === 'quarterly' || d.kind === 'day365'
          ? d.kind
          : 'monthly';
      documentation[k] = {
        docKey: k,
        kind,
        title: typeof d.title === 'string' ? d.title : k,
        periodLabel: typeof d.periodLabel === 'string' ? d.periodLabel : k,
        notes: typeof d.notes === 'string' ? d.notes.slice(0, 4000) : '',
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
      };
    }
  }

  const exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString();

  return {
    ok: true,
    payload: {
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
      settings,
      completions,
      sessions: sessions.sort((a, b) => (b.finishedAt || b.dateKey).localeCompare(a.finishedAt || a.dateKey)),
      measurements,
      photos,
      documentation,
    },
    summary: {
      completionsCount: Object.values(completions).filter((c) => c.completed).length,
      sessionsCount: sessions.length,
      measurementsCount: Object.keys(measurements).length,
      photosCount: photos.length,
      docsCount: Object.keys(documentation).length,
      exportedAt,
    },
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateSessionsCsv(sessions: WorkoutSession[]): string {
  const headers = [
    'Date',
    'Workout',
    'Focus',
    'Total Duration (mm:ss)',
    'Warm-up (s)',
    'Cooldown (s)',
    'Exercise',
    'Category',
    'Allocated Duration (s)',
    'Notes',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];
  const sorted = [...sessions].sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  for (const s of sorted) {
    const mins = Math.floor(s.durationSeconds / 60);
    const secs = String(s.durationSeconds % 60).padStart(2, '0');
    const formattedTotal = `${mins}:${secs}`;
    if (s.exercises.length === 0) {
      rows.push(
        [
          s.dateKey,
          `Workout ${s.workoutCode}`,
          s.workoutTitle,
          formattedTotal,
          s.warmupSeconds,
          s.cooldownSeconds,
          '',
          '',
          '',
          s.notes,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    } else {
      for (const ex of s.exercises) {
        rows.push(
          [
            s.dateKey,
            `Workout ${s.workoutCode}`,
            s.workoutTitle,
            formattedTotal,
            s.warmupSeconds,
            s.cooldownSeconds,
            ex.name,
            ex.category,
            ex.durationSeconds,
            s.notes,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }
  }

  return '\uFEFF' + rows.join('\r\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Compresses an uploaded image file locally via HTML5 Canvas so photos stay small
 * inside IndexedDB and friendly on modest RAM systems.
 */
export async function compressImageFile(file: File, maxDimension = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
