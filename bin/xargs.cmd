@setlocal
@set "JSLIB_OUT=%TEMP%\findutils.%RANDOM%%RANDOM%%RANDOM%.out"
@"%SystemRoot%\System32\cscript.exe" //nologo //job:xargs "%~dp0findutils.wsf" %*
@set "JSLIB_RC=%ERRORLEVEL%"
@if exist "%JSLIB_OUT%" (@type "%JSLIB_OUT%"&@del "%JSLIB_OUT%" >NUL 2>NUL)
@endlocal&@exit /b %JSLIB_RC%
