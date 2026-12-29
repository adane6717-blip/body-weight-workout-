@echo off
setlocal
cd /d "%~dp0\.."

echo.
echo === Free Windows Native Installer Builder (Tauri v2 + WebView2) ===
echo This optional script wraps dist\ into a lightweight Windows .exe / .msi installer
echo using free, open-source tools (Rust + Node.js + Windows WebView2 runtime).
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [Missing] Node.js LTS - install free from https://nodejs.org/
  pause
  exit /b 1
)

where cargo >nul 2>nul
if errorlevel 1 (
  echo [Missing] Rust toolchain - install free from https://rustup.rs/
  echo Also ensure "Desktop development with C++" Build Tools are installed.
  pause
  exit /b 1
)

if not exist "node_modules" (
  call npm install || exit /b 1
)

echo Building web assets...
call npm run build || exit /b 1

if not exist "src-tauri\tauri.conf.json" (
  echo Initializing Tauri v2 configuration...
  call npx --yes @tauri-apps/cli@latest init --app-name "Training Log 2027" --window-title "2027 Training Log" --frontend-dist "../dist" --dev-url "http://127.0.0.1:4173" --before-dev-command "node windows/serve-local.mjs" --before-build-command "npm run build"
  if errorlevel 1 (
    echo Tauri initialization failed.
    pause
    exit /b 1
  )
)

echo Building native Windows installer (.msi and .exe)...
call npx --yes @tauri-apps/cli@latest build
if errorlevel 1 (
  echo Native build failed.
  pause
  exit /b 1
)

echo.
echo Build complete. Installers are located in:
echo   src-tauri\target\release\bundle\
echo.
pause
