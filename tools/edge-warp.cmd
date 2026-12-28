@echo off
setlocal EnableExtensions DisableDelayedExpansion
rem This helper only starts Edge with a separate local profile for this game.
rem D3D11 WARP runs the same WebGL scene with the Windows software rasterizer.
set "GAME=%~dp0DUT-HD-10.html"
if not exist "%GAME%" goto :missing_game
set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%BROWSER%" set "BROWSER=%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"
if not exist "%BROWSER%" goto :missing_edge
if not defined LOCALAPPDATA goto :missing_edge
start "" "%BROWSER%" --user-data-dir="%LOCALAPPDATA%\DUT-Winter\Edge-WARP" --no-first-run --no-default-browser-check --disable-sync --use-angle=d3d11-warp --new-window "%GAME%"
exit /b %errorlevel%
:missing_game
echo Extract all files from the ZIP before starting DUT-Edge.cmd.
pause
exit /b 1
:missing_edge
echo Could not find Microsoft Edge. Open DUT-HD-10.html in a WebGL 2 browser.
pause
exit /b 1
