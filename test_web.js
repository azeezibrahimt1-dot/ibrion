#!/usr/bin/env node
// Web-build tests: compiles each webtests/*.box, runs the page in a pretend browser, answers question boxes,
// clicks buttons, and checks what ends up on screen.   Run: node test_web.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ib = require("./ibrion.js");
function mk(tag) {
  const e = { tag, children: [], style: {}, value: "", textContent: "", className: "", attrs: {}, parentNode: null,
    appendChild(c) { e.children.push(c); c.parentNode = e; return c; },
    removeChild(c) { e.children = e.children.filter(x => x !== c); c.parentNode = null; },
    focus() {}, setSelectionRange() {}, addEventListener() {}, setAttribute() {} };
  Object.defineProperty(e, "innerHTML", { set(v) { e.children = []; e.textContent = ""; }, get() { return ""; } });
  return e;
}
const walk = (n, acc = []) => { acc.push(n); n.children.forEach(c => walk(c, acc)); return acc; };
async function runApp(file, answers = [], clicks = []) {
  const ast = ib.loadProgram(file); ib.typecheck(ast, []);
  const html = ib.compileToWeb(ast);
  const isModule = /<script type="module">/.test(html);
  let js = html.match(/<script[^>]*>([\s\S]*)<\/script>/)[1];
  const body = mk("body"), app = mk("div"); app.id = "app"; body.appendChild(app);
  const document = { body, createElement: mk, getElementById: () => app, addEventListener() {}, hidden: false, activeElement: null };
  const store = {};
  const ctx = { document, window: { addEventListener() {} }, navigator: {}, console: { log: (...a) => out.push(a.join(" ")) }, setTimeout, clearTimeout,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } };
  const out = [];
  vm.createContext(ctx);
  const answered = [];
  const driver = setInterval(() => {
    const nodes = walk(body);
    const field = nodes.find(n => n.className === "ib-dialog-input");
    const ok = nodes.find(n => n.tag === "button" && n.textContent === "OK" && n.parentNode && n.parentNode.parentNode && n.parentNode.parentNode.parentNode && n.parentNode.parentNode.parentNode.className === "ib-dialog");
    if (field && ok && answers.length) { const a = answers.shift(); answered.push(a); field.value = a; ok.onclick(); }
  }, 2);
  const code = (isModule ? '"use strict"; (async () => {' + js + "\n})()" : js);
  const res = vm.runInContext(code, ctx);
  if (isModule) await res;
  await new Promise(r => setTimeout(r, 30));
  for (const label of clicks) {
    if (label.startsWith("type:")) {            // "type:Buy soap" types into the first text box
      const inp = walk(app).find(n => n.tag === "input");
      if (!inp) throw new Error("no text box to type into");
      inp.value = label.slice(5); inp.oninput();
      await new Promise(r => setTimeout(r, 10));
      continue;
    }
    const b = walk(app).find(n => n.tag === "button" && n.textContent === label);
    if (!b) throw new Error("no button " + label);
    await b.onclick();
    await new Promise(r => setTimeout(r, 30));
  }
  clearInterval(driver);
  const texts = walk(app).filter(n => ["p", "button"].includes(n.tag)).map(n => n.textContent);
  return { texts, out, isModule, answered };
}


// ---- the cases: [file, answers typed into question boxes, buttons to click, expected texts on screen] ----
const CASES = [
  ["webtests/import_basic.box", [], ["Go"], ["Hello, Abdul! (shh)", "Hello", "Go", "Hello, Abdul!! (shh)"]],
  ["webtests/ask_top.box", ["", "Abdul"], [], ["Hello Abdul"]],
  ["webtests/ask_in_function.box", ["41"], ["Go"], ["Age is 41", "Go"]],
  ["webtests/import_ask.box", ["Lagos"], [], ["Lives in Lagos"]],
  ["lessons/12_counter.box", [], ["+", "+", "-"], ["Count: 1", "+", "-", "Reset"]],
  ["lessons/14_todo.box", [], ["type:Buy soap", "Add", "type:Call Ade", "Add"], ["Add", "• Buy soap", "• Call Ade", "About"]],
];
const ERRORS = [
  ["webtests/ask_in_text_error.box", "cannot be used where the screen is drawn"],
];
(async () => {
  let failed = 0;
  for (const [file, answers, clicks, expected] of CASES) {
    try {
      const r = await runApp(path.join(__dirname, file), [...answers], clicks);
      const ok = JSON.stringify(r.texts) === JSON.stringify(expected);
      console.log((ok ? "PASS: " : "FAIL: ") + file + (ok ? "" : `\n  expected ${JSON.stringify(expected)}\n  got      ${JSON.stringify(r.texts)}`));
      if (!ok) failed++;
    } catch (e) { console.log("FAIL: " + file + " crashed: " + e.message); failed++; }
  }
  for (const [file, part] of ERRORS) {
    try { await runApp(path.join(__dirname, file), []); console.log("FAIL: " + file + " should have been refused"); failed++; }
    catch (e) { const ok = e.message.includes(part); console.log((ok ? "PASS: " : "FAIL: ") + file + (ok ? "" : " wrong error: " + e.message)); if (!ok) failed++; }
  }
  console.log(`\nWeb tests: ${CASES.length + ERRORS.length - failed} passed, ${failed} failed.`);
  if (failed) process.exit(1);
})();
