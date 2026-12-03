@echo off
rem findutils in a fresh folder under TEMP. TU is the folder with the commands and X their extension.
setlocal
set "W=%TEMP%\findutils-test.%RANDOM%%RANDOM%"
md "%W%\src\lib" "%W%\docs" "%W%\empty" && cd /d "%W%"
>src\main.c echo int main(void) { return 0; }
>src\lib\util.c echo int util;
>src\lib\util.h echo extern int util;
>docs\README.md echo # readme
>docs\big.txt echo 0123456789012345678901234567890123456789012345678901234567890123456789
type NUL >docs\zero.txt
echo == find
call "%TU%\find%X%" src
call "%TU%\find%X%" . -name "*.c"
call "%TU%\find%X%" . -type d -empty
call "%TU%\find%X%" docs -type f -size +50c
call "%TU%\find%X%" docs -empty -o -iname "readme*"
call "%TU%\find%X%" . -maxdepth 1 -type d ! -name .
call "%TU%\find%X%" . -mindepth 2 -name "*.h"
call "%TU%\find%X%" src -regex ".*lib.*\.[ch]"
call "%TU%\find%X%" . -path "*lib*" -prune -o -name "*.c" -print
call "%TU%\find%X%" src -name "*.c" -printf "%%%%f %%%%s %%%%d %%%%h\n"
call "%TU%\find%X%" src -name main.c -exec cmd /c type {} ;
call "%TU%\find%X%" src -name "*.h" -exec findstr /n util {} +
call "%TU%\find%X%" . -name "*.txt" -newer docs\README.md -o -name zero.txt -print -quit
call "%TU%\find%X%" nosuch
echo rc %errorlevel%
call "%TU%\find%X%" . -bogus
echo rc %errorlevel%
call "%TU%\find%X%" docs -name zero.txt -delete
if not exist docs\zero.txt echo ok delete
echo == xargs
call "%TU%\find%X%" src -name "*.c" | "%TU%\xargs%X%"
call "%TU%\find%X%" src -name "*.c" | "%TU%\xargs%X%" -n 1 cmd /c echo got
(echo a b c& echo d "e f" g) | "%TU%\xargs%X%" -L 1
>"%W%\names.txt" echo one
>>"%W%\names.txt" echo two
call "%TU%\xargs%X%" -a names.txt -I {} cmd /c echo [{}]
>"%W%\list.txt" <NUL set /p "=x,y,z"
call "%TU%\xargs%X%" -a list.txt -d , -n 2 cmd /c echo
call "%TU%\find%X%" src -name "*.h" -print0 | "%TU%\xargs%X%" -0 findstr /c:extern
type NUL | "%TU%\xargs%X%" -r cmd /c echo never
cmd /c exit 0 | "%TU%\xargs%X%" -t cmd /c exit 1 2>NUL
echo rc %errorlevel%
cd /d "%TEMP%"
rd /s /q "%W%"
