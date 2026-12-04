// findutils: find and xargs for Windows, in JScript, on jslib.
var PKG = "findutils", VERSION = "0.2.1";

// run a command line through cmd; its output passes through as text; returns the exit code
function passthrough(cmdline) {
  var ex;
  try { ex = sh.Exec("%ComSpec% /d /s /c \"" + cmdline + "\""); } catch (e) { return 127; }
  try { ex.StdIn.Close(); } catch (e) {}
  while (ex.Status == 0 || !ex.StdOut.AtEndOfStream || !ex.StdErr.AtEndOfStream) {
    if (!ex.StdOut.AtEndOfStream) out(recode(ex.StdOut.ReadLine(), acpName(), BYTES) + "\r\n");
    else if (!ex.StdErr.AtEndOfStream) say(ex.StdErr.ReadLine());
    else WScript.Sleep(10);
  }
  return ex.ExitCode;
}
function cmdQuote(a) { return a == "" || /[\s"&|<>^(),;=%!]/.test(a) ? "\"" + a.replace(/"/g, "\"\"") + "\"" : a; }

// ---------- find ----------
function find(args) {
  var i = 0, starts = [], follow = false;
  while (i < args.length && /^-[HLP]$/.test(args[i])) { follow = args[i] == "-L"; i++; }
  if (i < args.length && (args[i] == "--help" || args[i] == "-help")) printHelp([
    "Usage: find [-H] [-L] [-P] [starting-point...] [expression]",
    "",
    "Tests:   -name -iname -path -ipath -wholename -regex -iregex PATTERN, -type [fdl],",
    "         -size [+-]N[bckMG], -empty, -newer FILE, -mtime -atime -ctime [+-]DAYS,",
    "         -mmin -amin -cmin [+-]MINUTES, -executable, -readable, -writable, -true, -false",
    "Options: -maxdepth N, -mindepth N, -depth, -xdev (accepted)",
    "Actions: -print, -print0, -printf FORMAT, -fprint FILE, -ls, -delete, -prune, -quit,",
    "         -exec COMMAND {} ; and -exec COMMAND {} +",
    "Operators: ( EXPR ), ! EXPR, -not, EXPR -a EXPR, -and, EXPR -o EXPR, -or, EXPR , EXPR",
    "",
    "-regex is an extended regular expression on the whole path. Hidden files are",
    "found too. -exec runs the command through cmd.exe; its output passes through as text."]);
  if (i < args.length && (args[i] == "--version" || args[i] == "-version")) printVersion();
  while (i < args.length && !/^[-!(),]./.test(args[i]) && args[i] != "!" && args[i] != "(") starts.push(args[i++]);
  if (!starts.length) starts = ["."];
  var toks = args.slice(i), p = 0, maxdepth = -1, mindepth = 0, depthFirst = false, hasAction = false, quit = false, status = 0;
  function peek() { return toks[p]; }
  function need(o) { if (p >= toks.length) { warn("missing argument to '" + o + "'"); Quit(1); } return toks[p++]; }
  function numTest(v, o) {
    var m = /^([+-]?)([0-9]+)$/.exec(v);
    if (!m) { warn("invalid argument '" + v + "' to '" + o + "'"); Quit(1); }
    return { cmp: m[1], n: parseInt(m[2], 10) };
  }
  function cmpN(t, x) { return t.cmp == "+" ? x > t.n : t.cmp == "-" ? x < t.n : x == t.n; }
  function timeTest(field, div, t) { return function (e) { var d = e.it ? new Date(e.it[field]) : null; if (!d) return false; var age = (now - d) / div; return cmpN(t, div == 86400000 ? Math.floor(age) : Math.ceil(age)); }; }
  var now = new Date();
  function primary() {
    var t = toks[p++], v, rx;
    switch (t) {
      case "-name": case "-iname": v = need(t); rx = globRe(v, t == "-iname"); return function (e) { return rx.test(e.base); };
      case "-path": case "-ipath": case "-wholename": case "-iwholename": v = need(t); rx = globRe(v.replace(/\\/g, "/"), t.charAt(1) == "i"); return function (e) { return rx.test(e.path.replace(/\\/g, "/")); };
      case "-regex": case "-iregex": v = need(t); try { rx = new RegExp("^(?:" + posixToJs(v, true) + ")$", t == "-iregex" ? "i" : ""); } catch (x) { warn("invalid regular expression"); Quit(1); } return function (e) { return rx.test(e.path); };
      case "-type": v = need(t); return function (e) { return v.indexOf(e.type) >= 0 || (v.indexOf(",") >= 0 && has(v.split(","), e.type)); };
      case "-size": v = need(t); var m = /^([+-]?)([0-9]+)([bckwMG]?)$/.exec(v); if (!m) { warn("invalid argument '" + v + "' to '-size'"); Quit(1); }
        var unit = { "": 512, b: 512, c: 1, k: 1024, w: 2, M: 1048576, G: 1073741824 }[m[3]], st = { cmp: m[1], n: parseInt(m[2], 10) };
        return function (e) { if (e.type == "d") return false; return cmpN(st, Math.ceil(e.size / unit)); };
      case "-empty": return function (e) { if (e.type == "d") { try { return e.it.Files.Count == 0 && e.it.SubFolders.Count == 0; } catch (x) { return false; } } return e.size == 0; };
      case "-newer": v = need(t); var ref = fso.FileExists(v) ? fso.GetFile(v) : fso.FolderExists(v) ? fso.GetFolder(v) : null;
        if (!ref) { warn("'" + v + "': No such file or directory"); Quit(1); } var rt = new Date(ref.DateLastModified);
        return function (e) { return e.it && new Date(e.it.DateLastModified) > rt; };
      case "-mtime": return timeTest("DateLastModified", 86400000, numTest(need(t), t)); case "-atime": return timeTest("DateLastAccessed", 86400000, numTest(need(t), t));
      case "-ctime": return timeTest("DateLastModified", 86400000, numTest(need(t), t)); case "-mmin": return timeTest("DateLastModified", 60000, numTest(need(t), t));
      case "-amin": return timeTest("DateLastAccessed", 60000, numTest(need(t), t)); case "-cmin": return timeTest("DateLastModified", 60000, numTest(need(t), t));
      case "-executable": return function (e) { return e.type == "d" || /\.(exe|com|bat|cmd|ps1|vbs|js|wsf|msi)$/i.test(e.base); };
      case "-readable": return function () { return true; };
      case "-writable": return function (e) { return e.it && (e.it.Attributes & 1) == 0; };
      case "-true": return function () { return true; }; case "-false": return function () { return false; };
      case "-maxdepth": maxdepth = numTest(need(t), t).n; return function () { return true; };
      case "-mindepth": mindepth = numTest(need(t), t).n; return function () { return true; };
      case "-depth": depthFirst = true; return function () { return true; };
      case "-xdev": case "-mount": case "-noleaf": case "-ignore_readdir_race": case "-daystart": return function () { return true; };
      case "-print": hasAction = true; return function (e) { out(nameBytes(e.path) + "\r\n"); return true; };
      case "-print0": hasAction = true; return function (e) { out(nameBytes(e.path) + "\0"); return true; };
      case "-fprint": v = need(t); hasAction = true; writeBytes(v, "", false); return function (e) { writeBytes(v, nameBytes(e.path) + "\r\n", true); return true; };
      case "-printf": v = argBytes(need(t)); hasAction = true; return function (e) { out(fmtPrintf(v, e)); return true; };
      case "-ls": hasAction = true; return function (e) {
        var d = e.it ? new Date(e.it.DateLastModified) : now, recent = now - d < 15552000000;
        out(padL(0, 9) + " " + padL(Math.ceil(e.size / 1024), 6) + " " + (e.type == "d" ? "drwxr-xr-x" : "-rw-r--r--") + "   1 " + padR(env("USERNAME") || "-", 8) + " None " + padL(e.size, 12) + " " +
            MONTHS[d.getMonth()] + " " + padL(d.getDate(), 2) + " " + (recent ? strftime("%H:%M", d) : " " + d.getFullYear()) + " " + nameBytes(e.path) + "\r\n"); return true; };
      case "-delete": hasAction = true; depthFirst = true; return function (e) {
        try { if (e.type == "d") fso.DeleteFolder(e.path.replace(/[\\\/]+$/, ""), true); else fso.DeleteFile(e.path, true); return true; }
        catch (x) { warn("cannot delete '" + nameBytes(e.path) + "': " + (x.message || "Permission denied")); status = 1; return false; } };
      case "-prune": return function (e) { e.prune = true; return true; };
      case "-quit": return function () { quit = true; return true; };
      case "-exec": case "-execdir": case "-ok": {
        hasAction = true;
        var cmd = [], plus = false;
        while (true) {
          if (p >= toks.length) { warn("missing argument to '" + t + "'"); Quit(1); }
          var w = toks[p++];
          if (w == ";" || w == "\;") break;
          if (w == "+" && cmd.length && cmd[cmd.length - 1] == "{}") { plus = true; break; }
          cmd.push(w);
        }
        if (!cmd.length) { warn("missing argument to '" + t + "'"); Quit(1); }
        var dirMode = t == "-execdir";
        if (plus) { var batch = { cmd: cmd, items: [] }; batches.push(batch); return function (e) { batch.items.push(e.path); return true; }; }
        return function (e) {
          var parts = [];
          for (var q = 0; q < cmd.length; q++) parts.push(cmdQuote(cmd[q].split("{}").join(dirMode ? ".\\" + e.base : e.path)));
          var line = parts.join(" ");
          if (dirMode) line = "cd /d " + cmdQuote(fso.GetParentFolderName(fso.GetAbsolutePathName(e.path))) + " && " + line;
          return passthrough(line) == 0;
        };
      }
    }
    if (t == undefined) { warn("expected an expression"); Quit(1); }
    if (/^-/.test(t)) { warn("unknown predicate '" + t + "'"); Quit(1); }
    warn("paths must precede expression: '" + t + "'"); Quit(1);
  }
  var batches = [];
  function unary() {
    var t = peek();
    if (t == "!" || t == "-not") { p++; var f = unary(); return function (e) { return !f(e); }; }
    if (t == "(") { p++; var g2 = list(); if (toks[p] != ")") { warn("missing ')'"); Quit(1); } p++; return g2; }
    return primary();
  }
  function and() {
    var f = unary();
    while (p < toks.length) {
      var t = peek();
      if (t == "-o" || t == "-or" || t == ")" || t == ",") break;
      if (t == "-a" || t == "-and") p++;
      var g2 = unary(), f1 = f;
      f = (function (a, b) { return function (e) { return a(e) && b(e); }; })(f1, g2);
    }
    return f;
  }
  function or() {
    var f = and();
    while (peek() == "-o" || peek() == "-or") { p++; var g2 = and(); f = (function (a, b) { return function (e) { return a(e) || b(e); }; })(f, g2); }
    return f;
  }
  function list() {
    var f = or();
    while (peek() == ",") { p++; var g2 = or(); f = (function (a, b) { return function (e) { a(e); return b(e); }; })(f, g2); }
    return f;
  }
  var expr = toks.length ? list() : function () { return true; };
  if (p < toks.length) { warn("unexpected '" + toks[p] + "'"); Quit(1); }
  if (!hasAction) { var e0 = expr; expr = function (e) { if (e0(e)) out(nameBytes(e.path) + "\r\n"); return true; }; }
  function fmtPrintf(f, e) {
    var d = e.it ? new Date(e.it.DateLastModified) : now, a = e.it ? new Date(e.it.DateLastAccessed) : now;
    return f.replace(/\\([nt0\\])|%([-0-9.]*)([%pfhPsdmMtTaAyY@kb])([a-zA-Z@+]?)/g, function (all, esc, w, c, sub) {
      if (esc) return esc == "n" ? "\r\n" : esc == "t" ? "\t" : esc == "0" ? "\0" : "\\";
      var r;
      switch (c) {
        case "%": return "%"; case "p": r = nameBytes(e.path); break; case "f": r = nameBytes(e.base); break;
        case "h": { var k = Math.max(e.path.lastIndexOf("\\"), e.path.lastIndexOf("/")); r = nameBytes(k < 0 ? "." : e.path.substr(0, k)); break; }
        case "P": r = nameBytes(e.path.substr(e.start.length).replace(/^[\\\/]/, "")); break;
        case "s": r = "" + e.size; break; case "k": r = "" + Math.ceil(e.size / 1024); break; case "b": r = "" + Math.ceil(e.size / 512); break;
        case "d": r = "" + e.depth; break; case "y": case "Y": r = e.type; break;
        case "m": r = e.it && (e.it.Attributes & 1) ? (e.type == "d" ? "555" : "444") : (e.type == "d" ? "755" : "644"); break;
        case "M": r = (e.type == "d" ? "d" : "-") + (e.it && (e.it.Attributes & 1) ? "r-xr-xr-x" : (e.type == "d" ? "rwxr-xr-x" : "rw-r--r--")); break;
        case "t": r = strftime("%a %b %e %H:%M:%S %Y", d); break; case "a": r = strftime("%a %b %e %H:%M:%S %Y", a); break;
        case "T": case "A": { var dt = c == "T" ? d : a; if (sub == "@") r = "" + Math.floor(dt.getTime() / 1000); else if (sub == "+") r = strftime("%Y-%m-%d+%H:%M:%S", dt); else r = strftime("%" + (sub || "c"), dt); break; }
        case "@": r = "" + Math.floor(d / 1000); break;
      }
      if (w) { var left = w.charAt(0) == "-", width = parseInt(w.replace("-", ""), 10) || 0; r = left ? padR(r, width) : padL(r, width); }
      return r;
    });
  }
  function entry(path, it, depth, start) {
    var isD = it && (it.Attributes & 16) != 0, isL = it && (it.Attributes & 1024) != 0;
    var base = path == start ? baseName(path) || path : path.substr(Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")) + 1);
    return { path: path, it: it, depth: depth, start: start, type: isL && !follow ? "l" : isD ? "d" : "f", base: base, size: isD || !it ? 0 : it.Size };
  }
  function visit(e) {
    if (quit) return;
    var isDir = e.type == "d" || (e.type == "l" && follow && fso.FolderExists(e.path));
    var match = function () { if (e.depth >= mindepth && !quit) expr(e); };
    if (!depthFirst) match();
    if (isDir && !e.prune && (maxdepth < 0 || e.depth < maxdepth) && (e.type != "l" || follow)) {
      var kids = [], x;
      try {
        for (x = new Enumerator(e.it.Files); !x.atEnd(); x.moveNext()) kids.push(x.item());
        for (x = new Enumerator(e.it.SubFolders); !x.atEnd(); x.moveNext()) kids.push(x.item());
      } catch (er) { warn("'" + nameBytes(e.path) + "': Permission denied"); status = 1; }
      kids.sort(function (a, b) { var u = a.Name.toLowerCase(), v = b.Name.toLowerCase(); return u < v ? -1 : u > v ? 1 : 0; });
      for (var k = 0; k < kids.length && !quit; k++) visit(entry(joinPath(e.path, kids[k].Name), kids[k], e.depth + 1, e.start));
    }
    if (depthFirst) match();
  }
  for (var s = 0; s < starts.length && !quit; s++) {
    var sp = starts[s], it = fso.FileExists(sp) ? fso.GetFile(sp) : fso.FolderExists(sp) ? fso.GetFolder(sp) : null;
    if (!it) { warn("'" + nameBytes(sp) + "': No such file or directory"); status = 1; continue; }
    visit(entry(sp, it, 0, sp));
  }
  for (var b = 0; b < batches.length; b++) {
    var bt = batches[b];
    for (var from = 0; from < bt.items.length; ) {
      var head = [], q;
      for (q = 0; q < bt.cmd.length - 1; q++) head.push(cmdQuote(bt.cmd[q]));
      var line = head.join(" "), n = 0;
      while (from < bt.items.length && (n == 0 || line.length + bt.items[from].length < 7000)) { line += " " + cmdQuote(bt.items[from++]); n++; }
      if (passthrough(line) != 0) status = 1;
    }
  }
  return status;
}

// ---------- xargs ----------
function xargs(args) {
  var g = getopt(args, { short: "0a:d:E:I:i::L:l::n:prs:txP:", inOrder: true, long: { "null": ["0", 0], "arg-file": ["a", 1], "delimiter": ["d", 1],
    "eof": ["E", 1], "replace": ["i", 2], "max-lines": ["l", 2], "max-args": ["n", 1], "interactive": ["p", 0], "no-run-if-empty": ["r", 0],
    "max-chars": ["s", 1], "verbose": ["t", 0], "exit": ["x", 0], "max-procs": ["P", 1], "help": ["help", 0], "version": ["version", 0] } });
  var nul = false, file = null, delim = null, eof = null, repl = null, maxLines = 0, maxArgs = 0, noEmpty = false, maxChars = 7000, verbose = false, i;
  for (i = 0; i < g.o.length; i++) {
    var k = g.o[i][0], v = g.o[i][1];
    if (k == "0") nul = true; else if (k == "a") file = v; else if (k == "E") eof = v;
    else if (k == "d") { delim = v.replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\0/g, "\0"); if (delim.length != 1) usageError("invalid input delimiter specification " + v); }
    else if (k == "I") { repl = v; maxLines = 1; } else if (k == "i") { repl = v || "{}"; maxLines = 1; }
    else if (k == "L") maxLines = num(v, "number"); else if (k == "l") maxLines = v ? num(v, "number") : 1;
    else if (k == "n") maxArgs = num(v, "number"); else if (k == "r") noEmpty = true; else if (k == "s") maxChars = Math.min(num(v, "number"), 7900);
    else if (k == "t") verbose = true; else if (k == "p") usageError("-p is not supported"); else if (k == "x" || k == "P") {}
    else if (k == "help") printHelp([
      "Usage: xargs [OPTION]... COMMAND [INITIAL-ARGS]...",
      "Run COMMAND with arguments INITIAL-ARGS and more arguments read from input.",
      "",
      "  -0, --null                   items are separated by a null, not whitespace",
      "  -a, --arg-file=FILE          read arguments from FILE, not standard input",
      "  -d, --delimiter=CHARACTER    items in input stream are separated by CHARACTER",
      "  -E END                       set logical EOF string",
      "  -I R                         same as --replace=R",
      "  -i, --replace[=R]            replace R in INITIAL-ARGS with names read from input (default {})",
      "  -L, --max-lines=MAX-LINES    use at most MAX-LINES non-blank input lines per command line",
      "  -n, --max-args=MAX-ARGS      use at most MAX-ARGS arguments per command line",
      "  -r, --no-run-if-empty        if there are no arguments, then do not run COMMAND",
      "  -s, --max-chars=MAX-CHARS    limit length of command line to MAX-CHARS",
      "  -t, --verbose                print commands before executing them",
      "",
      "COMMAND runs through cmd.exe (echo by default); its output passes through as text.",
      "A backslash escapes only a blank, a quote or a backslash, so Windows paths pass as they are."]);
    else if (k == "version") printVersion();
  }
  var cmd = g.rest.length ? g.rest : ["echo"];
  var text = file != null ? readInput(file) : readStdin();
  if (text == null) return 1;
  text = recode(text, BYTES, consoleCharset());
  // items, each with the number of the input line it ends
  var items = [], lineNo = 0;
  if (nul || delim != null) {
    var parts = text.split(nul ? "\0" : delim);
    if (parts.length && parts[parts.length - 1] == "" ) parts.pop();
    if (!nul && delim == "\n") for (i = 0; i < parts.length; i++) parts[i] = parts[i].replace(/\r$/, "");
    for (i = 0; i < parts.length; i++) items.push([parts[i], i]);
  } else if (repl != null) {
    var ls = text.split("\n");
    for (i = 0; i < ls.length; i++) { var l = ls[i].replace(/\r$/, "").replace(/^\s+/, ""); if (l != "") items.push([l, i]); }
  } else {
    var cur = "", has = false, q = null, j;
    for (j = 0; j < text.length; j++) {
      var c = text.charAt(j);
      if (q) { if (c == q) q = null; else if (c == "\n") { warn("unmatched " + (q == "'" ? "single" : "double") + " quote; by default quotes are special to xargs unless you use the -0 option"); return 1; } else cur += c; continue; }
      if (c == "'" || c == "\"") { q = c; has = true; continue; }
      // a backslash escapes only blanks, quotes and itself, so Windows paths pass as they are
      if (c == "\\" && j + 1 < text.length && /[\s'"\\]/.test(text.charAt(j + 1))) { cur += text.charAt(++j); has = true; continue; }
      if (/\s/.test(c)) { if (has) { if (eof != null && cur == eof) { has = false; break; } items.push([cur, lineNo]); } cur = ""; has = false; if (c == "\n") lineNo++; continue; }
      cur += c; has = true;
    }
    if (has && !(eof != null && cur == eof)) items.push([cur, lineNo]);
  }
  if (!items.length && noEmpty) return 0;
  var status = 0, base = [];
  for (i = 0; i < cmd.length; i++) base.push(cmdQuote(cmd[i]));
  function runLine(line) {
    if (verbose) say(line);
    var rc = passthrough(line);
    if (rc == 255) { warn(cmd[0] + ": exited with status 255; aborting"); Quit(124); }
    if (rc == 9009 || rc == 127) { warn(cmd[0] + ": No such file or directory"); Quit(127); }
    if (rc) status = 123;
  }
  if (repl != null) {
    for (i = 0; i < items.length; i++) { var parts2 = []; for (var k2 = 0; k2 < cmd.length; k2++) parts2.push(cmdQuote(cmd[k2].split(repl).join(items[i][0]))); runLine(parts2.join(" ")); }
    return status;
  }
  if (!items.length) { runLine(base.join(" ")); return status; }
  var pos = 0;
  while (pos < items.length) {
    var line2 = base.join(" "), n = 0, firstLine = items[pos][1];
    while (pos < items.length) {
      var a = cmdQuote(items[pos][0]);
      if (maxArgs && n >= maxArgs) break;
      if (maxLines && items[pos][1] - firstLine >= maxLines) break;
      if (n && line2.length + 1 + a.length > maxChars) break;
      line2 += " " + a; n++; pos++;
    }
    runLine(line2);
  }
  return status;
}

function main(cmd) { jsMain(cmd, { find: find, xargs: xargs }); }
