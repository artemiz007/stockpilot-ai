@echo off
rem Launcher for the Windows scheduled task "StockPilot DB Backup".
rem Runs the read-only backup and appends its output to backups\backup.log.
cd /d "%~dp0.."
if not exist "backups" mkdir "backups"
echo ===== %DATE% %TIME% ===== >> "backups\backup.log"
"C:\Program Files\nodejs\node.exe" "scripts\backup-db.mjs" >> "backups\backup.log" 2>&1
