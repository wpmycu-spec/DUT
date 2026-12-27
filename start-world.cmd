@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "ROOM=room.py"
if not exist "%ROOM%" set "ROOM=tools\room.py"
if not exist "%ROOM%" (
    echo 找不到 room.py，请完整解压游戏后再启动。
    goto :fail
)
set "PY=py -3"
%PY% -B -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto :start
set "PY=python"
%PY% -B -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto :start
echo 需要 Python 3.10 或更新版本。
goto :fail

:start
if "%~1"=="" goto :local
%PY% -B "%ROOM%" --port 19490 %*
goto :done

:local
%PY% -B "%ROOM%" --port 19490 --public-world
:done
set "CODE=%errorlevel%"
popd
if not "%CODE%"=="0" if "%~1"=="" pause
exit /b %CODE%

:fail
popd
if "%~1"=="" pause
exit /b 1
