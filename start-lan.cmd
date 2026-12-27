@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
if not exist "start-world.cmd" (
    echo 找不到 start-world.cmd，请完整解压游戏后再启动。
    popd
    pause
    exit /b 1
)
call ".\start-world.cmd" --guide %*
set "CODE=%errorlevel%"
popd
if not "%CODE%"=="0" if "%~1"=="" pause
exit /b %CODE%
