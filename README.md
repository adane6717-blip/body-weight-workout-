# 2027 Bodyweight Training Workspace

An offline-first desktop web application / PWA implementing the complete 2027 Workout A–E bodyweight training schedule, fully automatic timed exercise progression, seven locally synthesized sound effects, user-controlled fullscreen window management, and local IndexedDB storage.

## Schedule & Session Totals

- **Monday — Workout A (Legs, Abs and Chest):** 20:15
- **Tuesday — Workout B (Forearms and Arms):** 20:00
- **Wednesday — Workout C (Legs, Abs and Chest):** 20:15
- **Thursday — Recovery**
- **Friday — Workout D (Calves, Legs, Forearms and Abs):** 18:15
- **Saturday — Workout E (Calves, Forearms, Arms and Chest):** 18:45
- **Sunday — Recovery**

All sessions run automatically with **2:30 warm-up**, **0:15 transitions** between exercises, and **2:00 cooldown**. Total 2027 calendar coverage: **365 dates** (`2027-01-01` Friday through `2027-12-31` Friday), **261 workout days**, and **104 recovery days**.

## Local Audio Cues (Offline Web Audio)

1. Countdown (3 soft wooden ticks for 3–2–1)
2. Exercise start (bright marimba bell chord)
3. Exercise finish (ascending double-chime)
4. Rest / transition (soft filtered whoosh)
5. Halfway milestone (subtle single ding at 50%)
6. Workout completion (short chime fanfare)
7. UI interaction (soft click)

Includes master volume, mute/unmute, and individual Test Sound buttons in **Settings**.

## Window & Fullscreen Controls

- Fullscreen is strictly user-controlled and never forced automatically.
- Shortcuts: `F11`, `Alt + Enter`, `Ctrl + Shift + F`.
- Accurate wall-clock elapsed time keeps automatic workout progression synchronized when minimized or switched away.

## Storage & Privacy

All records (completions, session history, optional body measurements, optional resized progress photos, optional milestone notes, and settings) stay locally in browser IndexedDB (`training-2027-local-db`). Supports versioned JSON backup/restore (schema v2, compatible with v1 backups) and UTF-8 Excel CSV export. No backend, accounts, or runtime API calls are used.
