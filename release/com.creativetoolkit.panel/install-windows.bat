@echo off
setlocal EnableExtensions

echo === Creative Toolkit: Adobe CEP Installer ===
echo.

set "SOURCE=%~dp0"
if "%SOURCE:~-1%"=="\" set "SOURCE=%SOURCE:~0,-1%"

if not exist "%SOURCE%\CSXS\manifest.xml" goto :missing_manifest
if not exist "%SOURCE%\cep\app\index.html" goto :missing_app

net session >nul 2>&1
if errorlevel 1 goto :need_admin

reg add "HKCU\Software\Adobe\CSXS.9" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.10" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo [OK] Enabled PlayerDebugMode=1 for CSXS 9/10/11/12.

set "EXT_ROOT=%CommonProgramFiles(x86)%\Adobe\CEP\extensions"
if not defined CommonProgramFiles(x86) set "EXT_ROOT=C:\Program Files (x86)\Common Files\Adobe\CEP\extensions"
set "TARGET=%EXT_ROOT%\com.creativetoolkit.panel"

if not exist "%EXT_ROOT%" mkdir "%EXT_ROOT%"
if errorlevel 1 goto :copy_error

if exist "%TARGET%" rmdir /s /q "%TARGET%"

xcopy "%SOURCE%\CSXS" "%TARGET%\CSXS\" /E /I /Y /Q >nul
if errorlevel 1 goto :copy_error

xcopy "%SOURCE%\cep" "%TARGET%\cep\" /E /I /Y /Q >nul
if errorlevel 1 goto :copy_error

echo [OK] Installed to: "%TARGET%"
echo [OK] Standalone mode: no Node.js or server needed.
echo.
echo Restart After Effects / Premiere Pro and open:
echo   Window -^> Extensions -^> Creative Toolkit
echo.
pause
exit /b 0

:missing_manifest
echo [ERROR] Could not find CSXS\manifest.xml next to this script.
echo Extract the entire ZIP archive first, then run install-windows.bat.
pause
exit /b 1

:missing_app
echo [ERROR] Could not find cep\app\index.html next to this script.
echo Download the latest archive and extract all files first.
pause
exit /b 1

:need_admin
echo [ERROR] Right-click install-windows.bat and choose "Run as administrator".
pause
exit /b 1

:copy_error
echo [ERROR] Failed to copy plugin files to "%TARGET%".
echo Close After Effects / Premiere Pro and run this script as administrator.
pause
exit /b 1
