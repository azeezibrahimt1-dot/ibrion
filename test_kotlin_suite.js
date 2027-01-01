// ============================================================
// IBRION M6 — KOTLIN vs YOUR WHOLE TEST FOLDER
// For every tests/NAME.box that has a NAME.expected and runs without a
// compile-time error: compile it to Kotlin, run it, and compare with NAME.expected.
// Programs using a feature Kotlin output does not support yet are listed as PENDING.
// Run:  KOTLINC=/path/to/kotlinc node test_kotlin_suite.js [folder]
// ============================================================
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { loadProgram, typecheck, tokenize, parse } = require("./ibrion.js");
const { compileToKotlin } = require("./ibrion_kotlin.js");

const dir = process.argv[2] || "tests";
const WORK = path.join(process.env.TMPDIR || "/tmp", "ibrion_kt_suite");
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const norm = (t) => t.replace(/\r\n/g, "\n").trim().split("\n").map((l) => (l.startsWith("ERROR") ? "ERROR" : l)).join("\n");
const cases = []; const pending = {}; let skipped = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".box")).sort()) {
  const base = f.slice(0, -4);
  const expFile = path.join(dir, base + ".expected");
  if (!fs.existsSync(expFile)) { skipped++; continue; }
  let ast;
  try { ast = loadProgram(path.join(dir, f)); typecheck(ast, []); } catch (e) { skipped++; continue; } // rejected before running: not Kotlin's job
  let kt;
  const pkg = "p" + cases.length;
  try { kt = compileToKotlin(ast, { mode: "console", pkg }); }
  catch (e) { const why = e.message.replace(/^\[Line \d+\] /, ""); (pending[why] = pending[why] || []).push(base); continue; }
  const d = path.join(WORK, pkg); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, "Prog.kt"), kt);
  const inFile = path.join(dir, base + ".input");
  cases.push({ base, pkg, input: fs.existsSync(inFile) ? fs.readFileSync(inFile, "utf-8") : "", file: path.join(d, "Prog.kt"), expected: norm(fs.readFileSync(expFile, "utf-8")) });
}

const kotlinc = process.env.KOTLINC || "kotlinc";
const jar = path.join(WORK, "out.jar");
let live = cases.slice(); const noCompile = [];
for (let round = 0; round < 15 && live.length; round++) {
  try {
    execSync(`"${kotlinc}" ${live.map((c) => `"${c.file}"`).join(" ")} -include-runtime -nowarn -d "${jar}"`, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
    break;
  } catch (e) {
    const bad = new Set([...(e.stderr || "").matchAll(/(p\d+)\/Prog\.kt:\d+:\d+: error: ([^\n]*)/g)].map((m) => m[1]));
    if (!bad.size) { console.log("kotlinc failed:\n" + (e.stderr || e.message).slice(0, 1500)); process.exit(1); }
    for (const c of live.filter((c) => bad.has(c.pkg))) {
      const m = (e.stderr || "").match(new RegExp(c.pkg + "/Prog\\.kt:(\\d+):\\d+: error: ([^\\n]*)"));
      noCompile.push({ base: c.base, why: m ? `line ${m[1]}: ${m[2]}` : "?" });
    }
    live = live.filter((c) => !bad.has(c.pkg));
  }
}

let passed = 0; const failed = [];
for (const c of live) {
  let actual;
  try { actual = norm(execSync(`java -cp "${jar}" ${c.pkg}.ProgKt`, { encoding: "utf-8", input: c.input, stdio: ["pipe", "pipe", "pipe"] })); }
  catch (e) { actual = "CRASH " + (e.stderr || e.message).split("\n")[0]; }
  if (actual === c.expected) passed++; else failed.push({ base: c.base, expected: c.expected, actual });
}
const pendCount = Object.values(pending).reduce((n, a) => n + a.length, 0);
console.log(`\nKOTLIN vs ${dir}/:  ${passed} match  |  ${failed.length} differ  |  ${noCompile.length} do not compile  |  ${pendCount} pending (not supported yet)  |  ${skipped} skipped (compile-time error tests)`);
for (const f of failed) console.log(`\nDIFFERS: ${f.base}\n  expected: ${JSON.stringify(f.expected).slice(0, 300)}\n  kotlin:   ${JSON.stringify(f.actual).slice(0, 300)}`);
for (const n of noCompile) console.log(`NO COMPILE: ${n.base} - ${n.why}`);
for (const [why, list] of Object.entries(pending)) console.log(`PENDING (${list.length}) ${why}: ${list.join(", ")}`);
process.exit(failed.length || noCompile.length ? 1 : 0);
