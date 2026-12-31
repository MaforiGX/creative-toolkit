@echo off
chcp 65001 >nul
echo === Creative Toolkit: установка плагина в Adobe After Effects / Premiere Pro ===
echo.

reg add "HKCU\Software\Adobe\CSXS.9" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.10" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo [OK] PlayerDebugMode=1 включён для CSXS 9/10/11/12.

set "EXT_ROOT=C:\Program Files (x86)\Common Files\Adobe\CEP\extensions"
set "TARGET=%EXT_ROOT%\com.creativetoolkit.panel"
set "SOURCE=%~dp0"
if "%SOURCE:~-1%"=="\" set "SOURCE=%SOURCE:~0,-1%"

if not exist "%EXT_ROOT%" mkdir "%EXT_ROOT%"

if exist "%TARGET%" (
  rmdir "%TARGET%" 2>nul
  if exist "%TARGET%" rmdir /s /q "%TARGET%"
)

xcopy "%SOURCE%\CSXS" "%TARGET%\CSXS\" /E /I /Y >nul
xcopy "%SOURCE%\dist" "%TARGET%\dist\" /E /I /Y >nul
xcopy "%SOURCE%\cep\js" "%TARGET%\cep\js\" /E /I /Y >nul
xcopy "%SOURCE%\cep\jsx" "%TARGET%\cep\jsx\" /E /I /Y >nul

if errorlevel 1 (
  echo [ERROR] Запустите скрипт от имени администратора!
  pause
  exit /b 1
)

echo [OK] Плагин установлен: %TARGET%
echo Никакой Node.js и PowerShell держать открытыми НЕ нужно!
echo Перезапустите After Effects / Premiere Pro и откройте:
echo   Window -^> Extensions -^> Creative Toolkit
echo.
pause
