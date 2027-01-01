#!/usr/bin/env node
// Runs every example in LEARN_IBRION.md and checks the output block that follows it.
//   node check_lessons.js
const fs = require("fs"), path = require("path");
const { tokenize, parse, typecheck, run, compileToWeb } = require("./ibrion.js");
const md = fs.readFileSync(path.join(__dirname, "LEARN_IBRION.md"), "utf-8");
const blocks = [...md.matchAll(/```(\S*)[^\S\n]*([^\n]*)\n([\s\S]*?)```/g)].map(m => ({ lang: m[1], info: m[2], body: m[3] }));
let pass = 0, fail = 0;
for (let i = 0; i < blocks.length; i++) {
  const b = blocks[i];
  if (b.lang !== "ibrion") continue;
  const isScreen = /\bscreen\b/.test(b.info);
  const answers = (b.info.match(/answers=(\S*)/) || [, null])[1];
  const lines = [];
  try {
    const ast = parse(tokenize(b.body));
    typecheck(ast, []);
    if (isScreen) { compileToWeb(ast); lines.push("(screen builds)"); }
    else {
      const queue = answers === null ? [] : answers.split(";");
      run(ast, (l) => lines.push(l), () => (queue.length ? queue.shift() : null));
    }
  } catch (e) { lines.push("ERROR: " + e.message); }
  const actual = lines.join("\n").trim();
  if (isScreen) { console.log(actual === "(screen builds)" ? "PASS: screen example " + (pass + fail + 1) : "FAIL: screen example\n  " + actual); actual === "(screen builds)" ? pass++ : fail++; continue; }
  const next = blocks[i + 1];
  if (!next || next.lang !== "output") { console.log("FAIL: example has no output block:\n" + b.body); fail++; continue; }
  const expected = next.body.trim();
  if (actual === expected) pass++;
  else { fail++; console.log(`FAIL: example ${pass + fail}\n${b.body}\n  Expected:\n${expected}\n  Got:\n${actual}\n`); }
}
console.log(`\nLessons: ${pass} examples passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
