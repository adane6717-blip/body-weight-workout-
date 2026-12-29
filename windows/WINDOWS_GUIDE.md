# Windows Setup & Free Packaging Guide

No native Windows `.exe` binary is compiled inside this web workspace (the build environment runs Linux). Everything you need to run as a standalone Windows desktop app or build a real `.exe`/`.msi` installer locally with **100% free tools** is included in this folder.

## Option 1 — Instant Standalone Windows App (Recommended, Zero Extra Tools)

1. Copy/download the project folder onto your Windows PC (via **Settings → GitHub → Download ZIP** or `git clone`).
2. Install **Node.js LTS** (free from `https://nodejs.org/`) if not already installed.
3. Double-click **`windows\Start-Windows-App.bat`**.
   - Builds `dist/` automatically on first run.
   - Starts a tiny local server at `http://127.0.0.1:4173` (no internet needed after dependencies are installed).
   - Opens Microsoft Edge or Google Chrome in standalone `--app=` window mode (no tabs, no address bar, full `F11` / `Alt+Enter` / `Ctrl+Shift+F` fullscreen with taskbar auto-hide, full offline Web Audio + IndexedDB).
4. Optional: Right-click `Start-Windows-App.bat` → **Send to → Desktop (create shortcut)** for one-click access.

## Option 2 — Install as a Browser PWA (Works Offline Without Running a Script)

1. While running the app in Chrome or Edge, click the **Install** button in the top-right header (or browser menu → **Install this site as an app**).
2. The app launches from the Start Menu / taskbar like a native window and works fully offline after loading once.

## Option 2B — Build Automatically via Free GitHub Actions (No Local Rust Needed)

1. Upload this repository (including `.github/workflows/build-windows.yml`) to GitHub.
2. Open the **Actions** tab → **Build Windows App** → **Run workflow** (it also runs automatically on pushes to `main`).
3. When finished, download the **`windows-installers`** artifact containing the `.exe` and `.msi` installers.

## Option 3 — Build a Real Native Windows `.exe` / `.msi` Installer Locally (Free & Open-Source)

Uses **Tauri v2** + the built-in **Windows WebView2** runtime (typically ~5–8 MB installer, very light on an Intel i5-4300U / 6 GB RAM):

1. Install free prerequisites on Windows 10/11:
   - **Node.js LTS** (`https://nodejs.org/`)
   - **Rust** (`https://rustup.rs/`)
   - **Microsoft C++ Build Tools** (select *Desktop development with C++* in Visual Studio Build Tools — free)
   - *WebView2 Runtime* is pre-installed on Windows 11 and modern Windows 10 (free from Microsoft if missing).
2. Double-click **`windows\Build-Windows-Exe.bat`**.
3. Your compiled native installers will appear under:
   - `src-tauri\target\release\bundle\msi\`
   - `src-tauri\target\release\bundle\nsis\` (`.exe` setup)

## Data & Backups

- All workouts, measurements, progress photos, documentation, and settings remain stored locally on your Windows PC.
- Before switching from browser mode to a native Tauri `.exe` (different storage origin), export a JSON backup in **Settings → Export JSON backup** and restore it inside the new window via **Settings → Restore backup**.
