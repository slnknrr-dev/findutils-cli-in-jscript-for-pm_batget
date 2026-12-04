# findutils

find и xargs для Windows, с опциями и сообщениями GNU, на JScript.

| field | value |
|---|---|
| kind | cli |
| version | 0.2.0 |
| category | system |
| bin | `find` `xargs` |
| src | `findutils.js` `findutils.wsf` |
| depends | `jslib` |
| license | MIT |

```bat
find . -name "*.log" -mtime +30 -delete
find src -type f -iname "*.cmd" -exec findstr /n "goto :eof" {} +
find C:\Users -maxdepth 2 -type d -name Downloads
find . -name "*.tmp" -print0 | xargs -0 del
dir /b *.txt | xargs -n 1 findstr /c:TODO
```

Обе команды — в `src/findutils.js`, на [jslib][]; batget ставит исходники вместе с jslib; CI ещё упаковывает каждую в один `.bat` с помощью [batpak][] для работы без banix.

Пакет [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin) — Unix-подобного окружения для Windows на batch.

## find

- Проверки: `-name -iname -path -ipath -wholename -regex -iregex -type -size -empty -newer -mtime -atime -ctime -mmin -amin -cmin -executable -readable -writable -true -false`.
- Опции: `-maxdepth -mindepth -depth`, и `-H -L -P` перед путями.
- Действия: `-print -print0 -printf -fprint -ls -delete -prune -quit -exec ... ;`, `-exec ... {} +`, `-execdir`.
- Операторы: `( )`, `!`, `-not`, `-a`, `-o`, `,`.
- `-regex` — расширенное регулярное выражение по всему пути. Имена обходятся по алфавиту; скрытые файлы тоже находятся. Пути сохраняют разделители начальной точки.

## xargs

`-0 -a -d -E -I -i -L -n -r -s -t`. Обратная косая черта экранирует только пробел, кавычку или саму себя, поэтому пути Windows проходят как есть.

`-exec` и `xargs` запускают команду через `cmd.exe`; её вывод проходит как текст, а код выхода решает (`xargs` даёт 123, если запуск не удался).

## Ограничения

- Если `.babin` стоит первой в `PATH`, `find` заслоняет `find` из Windows, который вызывают некоторые batch-файлы; им можно вызывать `%SystemRoot%\System32\find.exe`.
- Нет `-ok`, `-user` и `-group`, а `xargs -P` запускает по одной команде.
- `-ctime` и `-cmin` берут время изменения.

## Установка

```bat
batget install findutils
```

Без banix скачайте `.bat` из [последнего релиза](https://github.com/slnknrr-dev/findutils-cli-in-jscript-for-pm_batget/releases/latest) и положите в `PATH`.

## Состояние

Работает. Тест из `test/` гоняется в CI на исходниках и на паках.

## Лицензия

MIT, см. [LICENSE.md](LICENSE.md). English: [README.md](README.md).

[jslib]: https://github.com/slnknrr-dev/jslib-lib-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
