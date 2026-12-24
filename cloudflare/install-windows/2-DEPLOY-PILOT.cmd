@echo off
setlocal
cd /d "%~dp0cloudflare"
echo DTR Marketing Studio 0.66.0 - dedicated private pilot deployment
echo Follow START-HERE.txt first. This step changes only the specified new Cloudflare pilot.
if not exist wrangler.pilot.local.json goto fail
node -e "if(Number(process.versions.node.split('.')[0])!==24)process.exit(1)"
if errorlevel 1 goto fail
node pilot-preflight.mjs wrangler.pilot.local.json
if errorlevel 1 goto fail
node -e "let c=require('./wrangler.pilot.local.json');console.log('Pilot hostname: '+c.vars.STUDIO_PILOT_HOST);console.log('D1 UUID: '+c.d1_databases[0].database_id);console.log('Private R2 bucket: '+c.r2_buckets[0].bucket_name)"
if errorlevel 1 goto fail
node domain-setup.mjs --before wrangler.pilot.local.json
if errorlevel 1 goto fail
call npx --yes wrangler@4 whoami
if errorlevel 1 goto fail
echo Review the authenticated account and permissions above.
echo Confirm the exact new D1 UUID and private R2 bucket in your dashboard.
echo Confirm Access covers the entire new hostname and initially allows only approved identities.
echo No paid plan or live data changes are authorised.
choice /C YN /M "Are all of these checks complete, and do you want to apply ONLY the private pilot migrations and deploy"
if errorlevel 2 goto cancelled
node build.mjs
if errorlevel 1 goto fail
call npx --yes wrangler@4 deploy --config wrangler.pilot.local.json --dry-run
if errorlevel 1 goto fail
call npx --yes wrangler@4 d1 migrations apply DB --remote --config wrangler.pilot.local.json
if errorlevel 1 goto fail
call npx --yes wrangler@4 deploy --config wrangler.pilot.local.json
if errorlevel 1 goto fail
node -e "let c=require('./wrangler.pilot.local.json');console.log('Open https://'+c.vars.STUDIO_PILOT_HOST+'/pilot-check after Access sign-in.')"
echo Run 3-CHECK-CONNECTION.cmd when the domain and certificate are ready.
echo Verify the dashboard and signed-out denial before entering fictional data.
pause
exit /b 0
:cancelled
echo Cancelled. No remote database migration or deployment attempted.
pause
exit /b 0
:fail
echo Stopped. Read the messages above. Do not retry blindly if migrations or deployment began.
echo If not signed in, follow START-HERE.txt from your own terminal.
pause
exit /b 1
