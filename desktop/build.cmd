@echo off
setlocal
call "%~1" >nul
if errorlevel 1 exit /b 1
cd /d "%~dp0..\.local\native"
rc /nologo /fo app.res resources.rc
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /utf-8 /O2 /MT /EHsc /W4 /DUNICODE /D_UNICODE /I. /external:Isdk\build\native\include /external:W0 ..\..\desktop\main.cpp app.res /Fe:..\..\release\Douczki.exe /link /SUBSYSTEM:WINDOWS /OPT:REF /OPT:ICF sdk\build\native\x64\WebView2LoaderStatic.lib user32.lib shell32.lib shlwapi.lib ole32.lib advapi32.lib version.lib
exit /b %errorlevel%
