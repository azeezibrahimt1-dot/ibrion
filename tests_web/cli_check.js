#!/usr/bin/env node
// Runs the real command line (node ibrion.js file.box) and checks output, exit codes and the big stack.
//   node tests_web/cli_check.js
const fs = require("fs"), os = require("os"), path = require("path");
const { spawnSync } = require("child_process");
const ENGINE = path.join(__dirname, "..", "ibrion.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ibcli-"));
let failed = 0;
function run(name, src, input = "") {
  const f = path.join(dir, name + ".box");
  fs.writeFileSync(f, src);
  return spawnSync("node", [ENGINE, f], { input, encoding: "utf-8" });
}
function check(name, cond, extra = "") { console.log((cond ? "PASS: " : "FAIL: ") + name + (cond ? "" : "  " + extra)); if (!cond) failed++; }

let r = run("deep", 'fn d(n) {\n  if n == 0 { return 0 }\n  return 1 + d(n - 1)\n}\nprint d(20000)\n');
check("cli: a function can call itself 20000 times", r.status === 0 && r.stdout.trim() === "20000", r.stdout + r.stderr);
r = run("forever", 'fn f(n) {\n  return f(n + 1)\n}\nprint f(1)\n');
check("cli: endless recursion stops with a clear error and exit code 1", r.status === 1 && /Too many calls inside each other/.test(r.stderr), r.stdout + r.stderr);
r = run("bad", 'print 1\nprint nope\n');
check("cli: an error gives exit code 1 and names the file", r.status === 1 && /Ibrion Error in .*bad\.box: \[Line 2\]/.test(r.stderr), r.stderr);
r = run("ask", 'collect text who "Name?"\nprint "Hi {who}"\n', "Abdul\n");
check("cli: collect reads typed input", r.status === 0 && /Hi Abdul/.test(r.stdout), r.stdout + r.stderr);
r = run("ok", 'print "fine"\n');
check("cli: a normal program exits with 0", r.status === 0 && r.stdout.trim() === "fine", r.stdout + r.stderr);
console.log(failed ? `\n${failed} FAILED` : "\nAll command-line checks passed.");
process.exit(failed ? 1 : 0);
