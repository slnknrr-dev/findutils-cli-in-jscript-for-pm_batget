# findutils

find and xargs for Windows, with GNU options and messages, written in JScript.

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

Both commands are in `src/findutils.js`, on [jslib][]; batget installs the sources together with jslib; CI also packs each into one `.bat` file with [batpak][] for use without banix.

A package of [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin), a Unix-like userland for Windows written in batch.

## find

- Tests: `-name -iname -path -ipath -wholename -regex -iregex -type -size -empty -newer -mtime -atime -ctime -mmin -amin -cmin -executable -readable -writable -true -false`.
- Options: `-maxdepth -mindepth -depth`, and `-H -L -P` before the paths.
- Actions: `-print -print0 -printf -fprint -ls -delete -prune -quit -exec ... ;`, `-exec ... {} +`, `-execdir`.
- Operators: `( )`, `!`, `-not`, `-a`, `-o`, `,`.
- `-regex` is an extended regular expression over the whole path. Names are visited in name order; hidden files are found too. Paths keep the separators of the starting point.

## xargs

`-0 -a -d -E -I -i -L -n -r -s -t`. A backslash escapes only a blank, a quote or a backslash, so Windows paths pass as they are.

`-exec` and `xargs` run the command through `cmd.exe`; its output passes through as text, and its exit code decides (`xargs` gives 123 when a run fails).

## Limitations

- With `.babin` first on `PATH`, `find` hides the `find` of Windows, which some batch files call; they can call `%SystemRoot%\System32\find.exe`.
- `-ok`, `-user` and `-group` are not there, and `xargs -P` runs one command at a time.
- `-ctime` and `-cmin` use the modification time.

## Install

```bat
batget install findutils
```

Without banix, download the `.bat` files from the [latest release](https://github.com/slnknrr-dev/findutils-cli-in-jscript-for-pm_batget/releases/latest) and put them on `PATH`.

## Status

Works. The test in `test/` runs in CI against the sources and against the packs.

## License

MIT, see [LICENSE.md](LICENSE.md). По-русски: [README_RU.md](README_RU.md).

[jslib]: https://github.com/slnknrr-dev/jslib-lib-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
