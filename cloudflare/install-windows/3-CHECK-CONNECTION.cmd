@echo off
setlocal
cd /d "%~dp0cloudflare"
echo Check the private pilot connection
echo Read-only checks. No DNS changes, deployment or sign-in.
where node >nul 2>&1
if errorlevel 1 goto fail
node domain-setup.mjs --after wrangler.pilot.local.json
if errorlevel 1 goto fail
pause
exit /b 0
:fail
echo Check incomplete. Read the guidance above before continuing.
pause
exit /b 1
