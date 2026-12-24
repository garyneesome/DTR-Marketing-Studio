@echo off
setlocal
cd /d "%~dp0"
echo DTR Marketing Studio 0.66.0 - local private pilot preparation
echo No remote deployment or cloud resource changes in this step.
where node >nul 2>&1
if errorlevel 1 goto nonode
node -e "if(Number(process.versions.node.split('.')[0])!==24){console.error('Please use Node.js 24 for the pilot.');process.exit(1)}"
if errorlevel 1 goto fail
where npx >nul 2>&1
if errorlevel 1 goto nonode
pushd cloudflare
node pilot-preflight.mjs --template
if errorlevel 1 goto fail
if exist wrangler.pilot.local.json goto existing
node pilot-configure.mjs
if errorlevel 1 goto fail
:existing
node pilot-preflight.mjs wrangler.pilot.local.json
if errorlevel 1 goto fail
node domain-setup.mjs --before wrangler.pilot.local.json
if errorlevel 1 goto fail
node build.mjs
if errorlevel 1 goto fail
node --test tests/worker.test.mjs tests/pilot.test.mjs tests/backup.test.mjs tests/domain-setup.test.mjs
if errorlevel 1 goto fail
call npx --yes wrangler@4 deploy --config wrangler.pilot.local.json --dry-run
if errorlevel 1 goto fail
echo Local private pilot checks passed. Nothing deployed.
echo Follow START-HERE.txt before running 2-DEPLOY-PILOT.cmd.
pause
exit /b 0
:nonode
echo Install Node.js 24 including npm and reopen this file.
:fail
echo Setup stopped. No deployment attempted. Review the error above.
pause
exit /b 1
