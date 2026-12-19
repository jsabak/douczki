@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Zainstaluj Node.js 24.2 lub nowszy i uruchom Douczki ponownie.
  pause
  exit /b 1
)
if not exist dist\index.html (
  echo Brak gotowej aplikacji. W wersji z repozytorium wykonaj npm ci oraz npm run build.
  pause
  exit /b 1
)
echo Otworz w przegladarce adres podany ponizej. Zatrzymaj serwer klawiszami Ctrl+C.
node scripts\serve.mjs "%~1"
if errorlevel 1 pause
