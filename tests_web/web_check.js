#!/usr/bin/env node
// Builds small Ibrion apps to web pages and runs them in a fake browser (no real browser needed).
// It answers the question dialogs and taps buttons, then checks what is on the screen.
//   node tests_web/web_check.js
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { execFileSync } = require("child_process");
const ENGINE = path.join(__dirname, "..", "ibrion.js");

function mk(tag) {
  const e = { tag, children: [], style: {}, attrs: {}, _text: "", className: "", value: "", parentNode: null,
    get textContent() { return e._text + e.children.map(c => c.textContent).join(""); },
    set textContent(v) { e._text = String(v); e.children = []; },
    set innerHTML(v) { e.children = []; e._text = ""; }, get innerHTML() { return ""; },
    appendChild(c) { e.children.push(c); c.parentNode = e; return c; },
    removeChild(c) { e.children = e.children.filter(x => x !== c); c.parentNode = null; return c; },
    insertBefore(c) { return e.appendChild(c); },
    setAttribute(k, v) { e.attrs[k] = v; }, getAttribute(k) { return e.attrs[k]; },
    listeners: {}, addEventListener(t, f) { (e.listeners[t] = e.listeners[t] || []).push(f); }, removeEventListener() {}, focus() {}, blur() {},
    click() { if (e.onclick) e.onclick(); else if (e.tag === "input" && e.type === "file") { e.files = [{ name: "p.jpg" }]; (e.listeners.change || []).forEach(f => f()); } },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    querySelector() { return null; }, querySelectorAll() { return []; } };
  return e;
}
const walk = (n, f) => { f(n); n.children.forEach(c => walk(c, f)); };
const find = (root, pred) => { const out = []; walk(root, n => { if (pred(n)) out.push(n); }); return out; };
const sleep = () => new Promise(r => setImmediate(r));

// files: { "main.box": "...", "lib.box": "..." }; answers: what to type into each dialog (in order)
async function runApp(files, answers = [], taps = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ibweb-"));
  for (const [name, src] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), src);
  execFileSync("node", [ENGINE, path.join(dir, "main.box"), "--web"], { stdio: "pipe" });
  const html = fs.readFileSync(path.join(dir, "main.html"), "utf-8");
  const script = html.match(/<script[^>]*>([\s\S]*)<\/script>/)[1]; // a page that asks at the top is a module script (top-level await)
  const app = mk("div"), body = mk("body"), seen = [];
  const document = { body, createElement: mk, getElementById: () => app, addEventListener() {}, hidden: false, title: "" };
  const store = {};
  const localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const window = { addEventListener() {}, localStorage, document, location: { hash: "" }, history: { pushState() {}, replaceState() {} } };
  const ctx = { document, window, localStorage, console, setTimeout, clearTimeout, Promise, FileReader: class { readAsDataURL() { this.result = "data:image/jpeg;base64,FAKE"; setImmediate(() => this.onload()); } }, navigator: { geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: 6.5, longitude: 3.4 } }) } }, history: window.history, location: window.location, AbortController, fetch: async () => { throw new Error("offline"); } };
  vm.createContext(ctx);
  const booted = vm.runInContext("(async function () {\n" + script + "\n})()", ctx); // stands in for the browser running a module script
  booted.catch(e => { console.log("PAGE ERROR:", e.message); });
  const queue = [...answers];
  async function settle() {
    for (let i = 0; i < 40; i++) {
      await sleep();
      const dlg = find(body, n => n.className === "ib-dialog")[0];
      if (!dlg) continue;
      const field = find(dlg, n => n.className === "ib-dialog-input")[0];
      const ok = find(dlg, n => n.tag === "button" && n.textContent === "OK")[0];
      const msg = find(dlg, n => n.className === "ib-dialog-error")[0];
      const cancel = find(dlg, n => n.tag === "button" && n.textContent === "Cancel")[0];
      seen.push({ hasCancel: !!cancel });
      if (!queue.length) return;
      field.value = queue.shift();
      ok.onclick();
      if (msg && msg.textContent) seen.push({ error: msg.textContent });
    }
  }
  await settle();
  await booted;
  for (const label of taps) {
    const btn = find(app, n => n.tag === "button" && n.textContent === label)[0];
    if (!btn) throw new Error("no button " + label);
    btn.onclick(); await settle();
  }
  const texts = find(app, n => n.tag === "p").map(n => n.textContent);
  return { texts, inputs: find(app, n => n.tag === "input"), seen };
}

let failed = 0;
function check(name, cond, extra = "") { console.log((cond ? "PASS: " : "FAIL: ") + name + (cond ? "" : "  " + extra)); if (!cond) failed++; }

(async () => {
  // 1. import in a web build
  let r = await runApp({
    "lib.box": 'I ibrion and share I\nprivate fn secret() { return "s" }\nfn hi() { return "hi from lib " + secret() }\n',
    "main.box": 'I ibrion I\nimport lib\napp "T"\nscreen Home {\n  column {\n    text "{lib.hi()}"\n  }\n}\n' });
  check("web: import shows shared function result", r.texts.includes("hi from lib s"), JSON.stringify(r.texts));

  // 2. question at the top of the file, required: empty is refused, then accepted
  r = await runApp({ "main.box": 'I ibrion I\napp "T"\ncollect text who "Name?" required\nscreen Home {\n  column {\n    text "Hi {who}"\n  }\n}\n' }, ["", "Abdul"]);
  check("web: top-level required collect (refuses empty, then works)", r.texts.includes("Hi Abdul") && r.seen.some(s => s.error === "This is required") && r.seen.every(s => s.hasCancel === undefined || s.hasCancel === false), JSON.stringify(r));

  // 3. question inside a function called from a button
  r = await runApp({ "main.box": 'I ibrion I\napp "T"\nfn city() {\n  collect text c "City?"\n  return c\n}\nscreen Home {\n  state place = ""\n  column {\n    button "Where" on tap { place = city() }\n    text "{place}"\n  }\n}\n' }, ["Lagos"], ["Where"]);
  check("web: collect inside a function", r.texts.includes("Lagos"), JSON.stringify(r.texts));

  // 4. required input widget gets the red outline while empty
  r = await runApp({ "main.box": 'I ibrion I\napp "T"\nscreen Home {\n  state name = ""\n  column {\n    input name required\n  }\n}\n' });
  check("web: required input is outlined while empty", r.inputs.length === 1 && /b00020/.test(r.inputs[0].style.border || ""), JSON.stringify(r.inputs.map(i => i.style)));

  // 5. request (hidden) at the top is a password box
  r = await runApp({ "main.box": 'I ibrion I\napp "T"\nrequest text pw "Password?"\nscreen Home {\n  column {\n    text "ok"\n  }\n}\n' }, ["abc"]);
  check("web: top-level request works", r.texts.includes("ok"), JSON.stringify(r));

  // 6. camera.take(), location.get(), notify, try/finally, standard library, order by: all in one page
  r = await runApp({ "main.box": `I ibrion I
app "Dev"
needs camera "scan", location "where", notifications "alerts"
table T {
  id: number
  n: number
}
save T { n: 5 }
save T { n: 1 }
save T { n: 3 }
screen Home {
  state pic = none
  state spot = { lat: 0 }
  state log = ""
  state who = "ok"
  state top = (find T order by n desc)[0].n
  column {
    button "Shot" on tap { pic = camera.take() }
    button "Where" on tap { spot = location.get() }
    button "Tell" on tap {
      try {
        notify "Order ready"
      } finally {
        log = "told"
      }
    }
    text "pic: {type(pic)}"
    text "lat: {spot.lat}"
    text "log: {log}"
    text "top: {top}"
    text "money: {commas(1234567)} {upper(who)} {round(2.567, 2)}"
    text "eq: {[1, 2] == [1, 2]}"
  }
}
` }, [], ["Shot", "Where", "Tell"]);
  check("web: camera.take() gives a photo", r.texts.includes("pic: text"), JSON.stringify(r.texts));
  check("web: location.get() gives lat", r.texts.includes("lat: 6.5"), JSON.stringify(r.texts));
  check("web: notify falls back, finally runs", r.texts.includes("log: told"), JSON.stringify(r.texts));
  check("web: standard library and order by", r.texts.includes("top: 5") && r.texts.includes("money: 1,234,567 OK 2.57"), JSON.stringify(r.texts));
  check("web: lists compare by value", r.texts.includes("eq: true"), JSON.stringify(r.texts));

  console.log(failed ? `\n${failed} FAILED` : "\nAll web checks passed.");
  process.exit(failed ? 1 : 0);
})();
