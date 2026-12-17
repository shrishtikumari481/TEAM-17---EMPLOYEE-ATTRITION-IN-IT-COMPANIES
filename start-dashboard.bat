@echo off
cd /d "%~dp0"
echo Starting PulseHR Employee Attrition Dashboard...
start "" "http://127.0.0.1:5173/"
npm.cmd run dev -- --port 5173 --host 127.0.0.1
