@echo off
setlocal
cd /d "%~dp0app"
node -e "if(+process.versions.node.split('.')[0]<22) process.exit(1)"
if errorlevel 1 (
 echo Install Node.js 22 or 24 LTS first.
 pause
 exit /b 1
)
if not exist node_modules\.bin\next.cmd (
 call npm ci --no-audit --no-fund
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo 1. Voice Agent with demo profiles
echo 2. Signed-in family with voice commands
choice /c 12 /m "Choose local APNA mode"
if errorlevel 2 (
 node windows-pihu\live.mjs family
) else (
 node windows-pihu\live.mjs voice
)
if errorlevel 1 pause
