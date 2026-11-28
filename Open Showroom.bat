@echo off
rem Double-click to preview the portfolio (including the 3D showroom) in your browser.
title Andrew G. Palaran - Portfolio preview
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1" -Root "%~dp0." -Open
pause
