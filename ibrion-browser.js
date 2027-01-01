// Ibrion for web pages (made from ibrion.js by build_browser.js: do not edit by hand)
(function () {
  const __ibrion = (function () {
    const module = { exports: {} };
    const require = function () { return {}; };
// ============================================================
// BOXLANG v0.1 — ALL-IN-ONE ENGINE (M1 + M2 + M3 + TESTER) [CORRECTED]
// ============================================================
const fs = require("fs");
const path = require("path");

// Finds every node of one kind anywhere in a program (inside screens, buttons, functions...)
function findNodes(node, kind, out = []) {
  if (Array.isArray(node)) {
    for (const n of node) findNodes(n, kind, out);
  } else if (node && typeof node === "object") {
    if (node.kind === kind) out.push(node);
    for (const key of Object.keys(node)) {
      if (key === "module") continue;
      const v = node[key];
      if (v && typeof v === "object") findNodes(v, kind, out);
    }
  }
  return out;
}
// Finds every collect / request statement
function findAskNodes(node, out = []) { return findNodes(node, "ask", out); }

// A file that starts with `bare` talks straight to the hardware, with no operating system underneath.
// For now this means: only numbers, true/false, variables, functions, if, while and counting loops.
const BARE_BLOCKED = {
  print: "'print' needs an operating system to show text. Bare code has no console.",
  string: "Text needs memory management. Bare code cannot use text yet.",
  list: "Lists need memory management. Bare code cannot use lists yet.",
  map: "Maps need memory management. Bare code cannot use maps yet.",
  member: "Lists, maps and text are not available in bare code yet.",
  index: "Lists, maps and text are not available in bare code yet.",
  forIn: "Looping over lists or text is not available in bare code yet. Use 'for i in 1 to 10'.",
  app: "Apps and screens need an operating system with a display.",
  screen: "Apps and screens need an operating system with a display.",
  routes: "Routes need an operating system with a display.",
  needs: "Device features need an operating system.",
  update: "Tables need an operating system with storage.",
  delete: "Tables need an operating system with storage.",
  fail: "Raising errors needs a runtime to catch them. Bare code cannot use them yet.",
  table: "Tables need an operating system with storage.",
  save: "Tables need an operating system with storage.",
  find: "Tables need an operating system with storage.",
  get: "Internet requests need an operating system.",
  ask: "Asking the user needs an operating system.",
  permission: "Asking the user needs an operating system.",
  toast: "Showing messages needs an operating system with a display.",
  try: "'try' and 'catch' need a runtime to catch errors. Bare code cannot use them yet.",
  import: "'import' is not supported in bare files yet.",
  go: "Screens need an operating system with a display.",
  back: "Screens need an operating system with a display.",
};
function checkBare(node) {
  if (Array.isArray(node)) { for (const n of node) checkBare(n); return; }
  if (!node || typeof node !== "object") return;
  if (node.kind === "literal" && node.value === null) {
    throw new IbrionError("'none' is not allowed in bare code (there is no null).", node.line);
  }
  if (node.kind && BARE_BLOCKED[node.kind]) throw new IbrionError(BARE_BLOCKED[node.kind], node.line);
  for (const key of Object.keys(node)) {
    if (key === "module") continue;
    const v = node[key];
    if (v && typeof v === "object") checkBare(v);
  }
}

// Splits raw text like  Hello {name}!  into text and expression parts (used by tag-form screens)
function splitInterpolation(raw, line) {
  const parts = [];
  let cur = "", i = 0;
  while (i < raw.length) {
    if (raw[i] === "{") {
      parts.push({ kind: "text", value: cur });
      cur = "";
      i++;
      let depth = 1, expr = "";
      while (i < raw.length && depth > 0) {
        if (raw[i] === "{") depth++;
        else if (raw[i] === "}") { depth--; if (depth === 0) { i++; break; } }
        expr += raw[i++];
      }
      if (depth !== 0) throw new IbrionError("Unclosed '{' in text", line);
      parts.push({ kind: "expr", value: expr, line });
    } else cur += raw[i++];
  }
  parts.push({ kind: "text", value: cur });
  return parts;
}

// Built-in functions (a program may define its own function with the same name, which wins)
const BUILTINS = {
  len:     { args: 1, ret: "number" },
  str:     { args: 1, ret: "text" },
  number:  { args: 1, ret: "number" },
  refresh: { args: 0, ret: "none" },
};

// ------------------------------------------------------------
// SHARED RUNTIME: the helpers and the standard library are written ONCE here.
// The terminal engine calls them directly; the web build copies their source into the page.
// Rules for code in this block: no backticks, no outside variables (only the helpers named here).
// ------------------------------------------------------------
function __show(v) {
  if (v === null || v === undefined) return "none";
  if (typeof v === "function" || (v && v.kind === "function" && v.node)) return "<function>";
  if (Array.isArray(v)) return "[" + v.map(__show).join(", ") + "]";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}
function __typeName(v) {
  if (v === null || v === undefined) return "none";
  if (typeof v === "function" || (v && v.kind === "function" && v.node)) return "function";
  if (Array.isArray(v)) return "list";
  if (typeof v === "string") return "text";
  if (typeof v === "boolean") return "bool";
  if (typeof v === "number") return "number";
  return "map";
}
// == compares by value: [1, 2] == [1, 2] and { a: 1 } == { a: 1 } are true
function __deepEq(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;
  if (a.kind === "function" || b.kind === "function") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!__deepEq(a[i], b[i])) return false;
    return true;
  }
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, k) || !__deepEq(a[k], b[k])) return false;
  }
  return true;
}
// order for sort() and "find ... order by": numbers by size, text A to Z, none last
function __cmp(a, b) {
  if (a === null || a === undefined) return (b === null || b === undefined) ? 0 : 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  const x = String(a), y = String(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

// Each function: min/max = how many arguments, types = what each argument must be ("any" = anything), ret = what it gives back.
const STD = {
  // ---- line of sight and physics. A wall is a map: { x, y, w, h }
  raycast: { min: 5, max: 5, types: ["number", "number", "number", "list", "number"], ret: "number", fn: function (x, y, angle, walls, range) {
    const dx = Math.cos(angle * Math.PI / 180), dy = Math.sin(angle * Math.PI / 180);
    let best = range;
    for (const b of walls) {
      if (!b || [b.x, b.y, b.w, b.h].some((v) => typeof v !== "number")) throw new Error("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }");
      let near = 0, far = best, hit = true;
      for (const [from, dir, low, high] of [[x, dx, b.x, b.x + b.w], [y, dy, b.y, b.y + b.h]]) {
        if (Math.abs(dir) < 1e-9) { if (from < low || from > high) hit = false; continue; }
        const a = (low - from) / dir, c = (high - from) / dir;
        near = Math.max(near, Math.min(a, c));
        far = Math.min(far, Math.max(a, c));
      }
      if (hit && near <= far) best = near;
    }
    return best;
  } },
  canSee: { min: 5, max: 5, types: ["number", "number", "number", "number", "list"], ret: "bool", fn: function (x1, y1, x2, y2, walls) {
    for (const b of walls) {
      if (!b || [b.x, b.y, b.w, b.h].some((v) => typeof v !== "number")) throw new Error("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }");
      let near = 0, far = 1, hit = true;
      for (const [from, dir, low, high] of [[x1, x2 - x1, b.x, b.x + b.w], [y1, y2 - y1, b.y, b.y + b.h]]) {
        if (Math.abs(dir) < 1e-9) { if (from < low || from > high) hit = false; continue; }
        const a = (low - from) / dir, c = (high - from) / dir;
        near = Math.max(near, Math.min(a, c));
        far = Math.min(far, Math.max(a, c));
      }
      if (hit && near <= far) return false;
    }
    return true;
  } },
  // one step of falling and bumping: body is { x, y, w, h, vx, vy }, gives back the new body with 'ground'
  physics: { min: 4, max: 4, types: ["map", "list", "number", "number"], ret: "map", fn: function (body, walls, gravity, bounce) {
    if ([body.x, body.y, body.w, body.h, body.vx, body.vy].some((v) => typeof v !== "number")) throw new Error("a body is a map with numbers x, y, w, h, vx and vy");
    let x = body.x, y = body.y, vx = body.vx, vy = body.vy + gravity, ground = false;
    const w = body.w, h = body.h;
    let nx = x + vx;
    for (const b of walls) {
      if (y >= b.y + b.h || y + h <= b.y) continue;
      if (vx > 0 && x + w <= b.x && nx + w > b.x) { nx = b.x - w; vx = -body.vx * bounce; }
      else if (vx < 0 && x >= b.x + b.w && nx < b.x + b.w) { nx = b.x + b.w; vx = -body.vx * bounce; }
    }
    x = nx;
    let ny = y + vy;
    const fall = vy;
    for (const b of walls) {
      if (x >= b.x + b.w || x + w <= b.x) continue;
      if (fall > 0 && y + h <= b.y && ny + h > b.y) {
        ny = b.y - h;
        vy = -fall * bounce;
        if (Math.abs(vy) <= Math.abs(gravity) * 2) vy = 0;
        ground = true;
      } else if (fall < 0 && y >= b.y + b.h && ny < b.y + b.h) { ny = b.y + b.h; vy = -fall * bounce; }
    }
    return Object.assign({}, body, { x: x, y: ny, vx: vx, vy: vy, ground: ground });
  } },
  // ---- games: do two boxes touch?  hits(x1, y1, w1, h1, x2, y2, w2, h2)
  hits: { min: 8, max: 8, types: Array(8).fill("number"), ret: "bool", fn: function (ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  } },
  // ---- numbers
  abs:   { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) { return Math.abs(x); } },
  round: { min: 1, max: 2, types: ["number", "number"], ret: "number", fn: function (x, places) {
    if (places !== undefined && (!Number.isInteger(places) || places < 0 || places > 10)) throw new Error("'round' places must be a whole number from 0 to 10");
    const p = Math.pow(10, places === undefined ? 0 : places);
    return Math.round(x * p) / p;
  } },
  floor: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) { return Math.floor(x); } },
  ceil:  { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) { return Math.ceil(x); } },
  sqrt:  { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    if (x < 0) throw new Error("'sqrt' needs a number that is 0 or more");
    return Math.sqrt(x);
  } },
  sin: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    return Math.sin(x);
  } },
  cos: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    return Math.cos(x);
  } },
  tan: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    return Math.tan(x);
  } },
  ln: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    if (x <= 0) throw new Error("'ln' needs a number above 0");
    return Math.log(x);
  } },
  log10: { min: 1, max: 1, types: ["number"], ret: "number", fn: function (x) {
    if (x <= 0) throw new Error("'log10' needs a number above 0");
    return Math.log10(x);
  } },
  power: { min: 2, max: 2, types: ["number", "number"], ret: "number", fn: function (x, y) { return Math.pow(x, y); } },
  min:   { min: 1, max: 2, types: ["any", "number"], ret: "number", fn: function (a, b) {
    const xs = b === undefined ? a : [a, b];
    if (!Array.isArray(xs) || xs.length === 0 || xs.some(function (n) { return typeof n !== "number"; })) throw new Error("'min' needs two numbers, or a list of numbers that is not empty");
    return Math.min.apply(null, xs);
  } },
  max:   { min: 1, max: 2, types: ["any", "number"], ret: "number", fn: function (a, b) {
    const xs = b === undefined ? a : [a, b];
    if (!Array.isArray(xs) || xs.length === 0 || xs.some(function (n) { return typeof n !== "number"; })) throw new Error("'max' needs two numbers, or a list of numbers that is not empty");
    return Math.max.apply(null, xs);
  } },
  sum:   { min: 1, max: 1, types: ["list"], ret: "number", fn: function (list) {
    let total = 0;
    for (const n of list) {
      if (typeof n !== "number") throw new Error("'sum' needs a list of numbers, but found " + __typeName(n));
      total += n;
    }
    return total;
  } },
  random: { min: 0, max: 2, types: ["number", "number"], ret: "number", fn: function (a, b) {
    if (a === undefined) return Math.random();
    if (b === undefined) { b = a; a = 1; }
    if (!Number.isInteger(a) || !Number.isInteger(b) || b < a) throw new Error("'random' needs whole numbers: random(6) is 1 to 6, random(5, 10) is 5 to 10");
    return a + Math.floor(Math.random() * (b - a + 1));
  } },
  // ---- text
  upper: { min: 1, max: 1, types: ["text"], ret: "text", fn: function (t) { return t.toUpperCase(); } },
  lower: { min: 1, max: 1, types: ["text"], ret: "text", fn: function (t) { return t.toLowerCase(); } },
  trim:  { min: 1, max: 1, types: ["text"], ret: "text", fn: function (t) { return t.trim(); } },
  startsWith: { min: 2, max: 2, types: ["text", "text"], ret: "bool", fn: function (t, x) { return t.indexOf(x) === 0; } },
  endsWith: { min: 2, max: 2, types: ["text", "text"], ret: "bool", fn: function (t, x) { return x.length <= t.length && t.slice(t.length - x.length) === x; } },
  repeat: { min: 2, max: 2, types: ["text", "number"], ret: "text", fn: function (t, n) {
    if (!Number.isInteger(n) || n < 0) throw new Error("'repeat' needs a whole number of 0 or more");
    return new Array(n + 1).join(t);
  } },
  replace: { min: 3, max: 3, types: ["text", "text", "text"], ret: "text", fn: function (t, from, to) {
    if (from === "") throw new Error("'replace' needs some text to look for");
    return t.split(from).join(to);
  } },
  split: { min: 2, max: 2, types: ["text", "text"], ret: "list", fn: function (t, sep) { return t.split(sep); } },
  join:  { min: 1, max: 2, types: ["list", "text"], ret: "text", fn: function (list, sep) {
    return list.map(__show).join(sep === undefined ? ", " : sep);
  } },
  // ---- text, lists and maps
  contains: { min: 2, max: 2, types: ["any", "any"], ret: "bool", fn: function (c, x) {
    if (typeof c === "string") {
      if (typeof x !== "string") throw new Error("'contains' on text needs text to look for, got " + __typeName(x));
      return c.indexOf(x) !== -1;
    }
    if (Array.isArray(c)) return c.some(function (item) { return __deepEq(item, x); });
    if (c !== null && c !== undefined && typeof c === "object" && c.kind !== "function") return typeof x === "string" && Object.prototype.hasOwnProperty.call(c, x);
    throw new Error("'contains' needs text, a list or a map, got " + __typeName(c));
  } },
  indexOf: { min: 2, max: 2, types: ["any", "any"], ret: "number", fn: function (c, x) {
    if (typeof c === "string") {
      if (typeof x !== "string") throw new Error("'indexOf' on text needs text to look for, got " + __typeName(x));
      return c.indexOf(x);
    }
    if (Array.isArray(c)) { for (let i = 0; i < c.length; i++) if (__deepEq(c[i], x)) return i; return -1; }
    throw new Error("'indexOf' needs text or a list, got " + __typeName(c));
  } },
  slice: { min: 2, max: 3, types: ["any", "number", "number"], ret: "any", fn: function (c, from, to) {
    if (typeof c !== "string" && !Array.isArray(c)) throw new Error("'slice' needs text or a list, got " + __typeName(c));
    return c.slice(from, to);
  } },
  reverse: { min: 1, max: 1, types: ["any"], ret: "any", fn: function (c) {
    if (typeof c === "string") return c.split("").reverse().join("");
    if (Array.isArray(c)) return c.slice().reverse();
    throw new Error("'reverse' needs text or a list, got " + __typeName(c));
  } },
  sort: { min: 1, max: 1, types: ["list"], ret: "list", fn: function (list) {
    const kinds = {};
    for (const x of list) kinds[__typeName(x)] = true;
    const names = Object.keys(kinds);
    if (names.length > 1 || (names.length === 1 && names[0] !== "number" && names[0] !== "text")) throw new Error("'sort' needs a list of only numbers or only text");
    return list.slice().sort(__cmp); // gives a new list; the old one is not changed
  } },
  keys: { min: 1, max: 1, types: ["map"], ret: "list", fn: function (m) { return Object.keys(m); } },
  values: { min: 1, max: 1, types: ["map"], ret: "list", fn: function (m) { return Object.keys(m).map(function (k) { return m[k]; }); } },
  // ---- doing something with every item (the second input is one of your functions)
  map: { min: 2, max: 2, types: ["list", "any"], ret: "list", fn: function (list, f) {
    if (typeof f !== "function") throw new Error("'map' needs one of your functions as its second input");
    return list.map(function (x) { return f(x); });
  } },
  filter: { min: 2, max: 2, types: ["list", "any"], ret: "list", fn: function (list, f) {
    if (typeof f !== "function") throw new Error("'filter' needs one of your functions as its second input");
    return list.filter(function (x) { const r = f(x); return r !== false && r !== null && r !== undefined; });
  } },
  reduce: { min: 3, max: 3, types: ["list", "any", "any"], ret: "any", fn: function (list, f, start) {
    if (typeof f !== "function") throw new Error("'reduce' needs one of your functions as its second input");
    let acc = start;
    for (const x of list) acc = f(acc, x);
    return acc;
  } },
  any: { min: 2, max: 2, types: ["list", "any"], ret: "bool", fn: function (list, f) {
    if (typeof f !== "function") throw new Error("'any' needs one of your functions as its second input");
    return list.some(function (x) { const r = f(x); return r !== false && r !== null && r !== undefined; });
  } },
  all: { min: 2, max: 2, types: ["list", "any"], ret: "bool", fn: function (list, f) {
    if (typeof f !== "function") throw new Error("'all' needs one of your functions as its second input");
    return list.every(function (x) { const r = f(x); return r !== false && r !== null && r !== undefined; });
  } },
  // ---- dates (a date is a number of milliseconds, like now() gives)
  date: { min: 3, max: 3, types: ["number", "number", "number"], ret: "number", fn: function (y, m, d) {
    const dt = new Date(y, m - 1, d);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d) || dt.getMonth() !== m - 1 || dt.getDate() !== d) throw new Error("'date' got a day that does not exist: " + y + "-" + m + "-" + d);
    return dt.getTime();
  } },
  formatDate: { min: 1, max: 2, types: ["number", "text"], ret: "text", fn: function (ms, pattern) {
    const dt = new Date(ms);
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const two = function (n) { return (n < 10 ? "0" : "") + n; };
    const parts = { YYYY: String(dt.getFullYear()), MMMM: months[dt.getMonth()], MMM: months[dt.getMonth()].slice(0, 3), MM: two(dt.getMonth() + 1), DD: two(dt.getDate()),
      dddd: days[dt.getDay()], ddd: days[dt.getDay()].slice(0, 3), HH: two(dt.getHours()), mm: two(dt.getMinutes()), ss: two(dt.getSeconds()) };
    return (pattern === undefined ? "YYYY-MM-DD" : pattern).replace(/YYYY|MMMM|MMM|MM|DD|dddd|ddd|HH|mm|ss/g, function (t) { return parts[t]; });
  } },
  addDays: { min: 2, max: 2, types: ["number", "number"], ret: "number", fn: function (ms, n) {
    const dt = new Date(ms);
    dt.setDate(dt.getDate() + n);
    return dt.getTime();
  } },
  daysBetween: { min: 2, max: 2, types: ["number", "number"], ret: "number", fn: function (a, b) { return Math.round((b - a) / 86400000); } },
  // ---- anything, time, money
  type: { min: 1, max: 1, types: ["any"], ret: "text", fn: function (x) { return __typeName(x); } },
  now: { min: 0, max: 0, types: [], ret: "number", fn: function () { return Date.now(); } },
  today: { min: 0, max: 0, types: [], ret: "text", fn: function () {
    const d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  } },
  time: { min: 0, max: 0, types: [], ret: "text", fn: function () {
    const d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getHours()) + ":" + p(d.getMinutes());
  } },
  commas: { min: 1, max: 2, types: ["number", "number"], ret: "text", fn: function (x, places) {
    if (places !== undefined && (!Number.isInteger(places) || places < 0 || places > 10)) throw new Error("'commas' places must be a whole number from 0 to 10");
    const opts = places === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: places, maximumFractionDigits: places };
    return x.toLocaleString("en-US", opts);
  } },
};
for (const [name, def] of Object.entries(STD)) BUILTINS[name] = { args: def.max, minArgs: def.min, ret: def.ret, types: def.types, std: true };

// The same source is copied into every web page
const RUNTIME_SHARED_JS = [__show, __typeName, __deepEq, __cmp].map(f => f.toString()).join("\n");
const STD_JS = Object.entries(STD).map(([n, d]) => `const __${n} = ${d.fn.toString()};`).join("\n");

// Edit distance, used for "did you mean ...?" hints
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
function closestName(name, names) {
  let best = null, bestD = name.length <= 3 ? 1 : 2;
  for (const n of names) {
    if (n === name) continue;
    const dist = editDistance(name, n);
    if (dist <= bestD) { best = n; bestD = dist; }
  }
  return best;
}
// True when every path through a block ends in return (or fail)
function alwaysReturns(stmts) {
  const last = stmts[stmts.length - 1];
  if (!last) return false;
  if (last.kind === "return" || last.kind === "fail") return true;
  if (last.kind === "if") return !!last.elseBody && alwaysReturns(last.then) && last.elifs.every(e => alwaysReturns(e.body)) && alwaysReturns(last.elseBody);
  if (last.kind === "try") return alwaysReturns(last.body) && alwaysReturns(last.catchBody);
  return false;
}

// The colors you can use in a style. The same table is used by the web page and the Android app.
// Mathematical constants, usable inside calc(...) unless you have a variable with the same name
const CALC_CONSTANTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };
const STYLE_COLORS = {
  red: "#FF0000", green: "#008000", blue: "#0000FF", black: "#000000", white: "#FFFFFF", gray: "#808080",
  yellow: "#FFFF00", orange: "#FFA500", purple: "#800080", pink: "#FFC0CB", brown: "#A52A2A"
};
// Sizes in a style:
//   19 or 19b   Ibrion's own unit: 1b is 1.02 px on a web page and 1.02 dp (1.02 sp for text) on an Android phone
//   50aw        50% of the device width      10ah   10% of the device height
const B_RATIO = 1.02;
const fromB = (n) => Math.round(n * B_RATIO * 100) / 100;
// a style size is { value, unit } with unit "b", "aw" or "ah"; this is its CSS length
const cssLength = (l) => {
  if (l.calc) {   // calc(100aw - 2b) becomes CSS calc(100vw - 2.04px)
    const parts = [[l.calc.aw, "vw"], [l.calc.ah, "vh"], [fromB(l.calc.b), "px"]].filter(([v]) => v !== 0);
    let css = "";
    parts.forEach(([v, u], k) => { const n = Math.round(Math.abs(v) * 1e4) / 1e4; css += k === 0 ? `${v < 0 ? "-" : ""}${n}${u}` : ` ${v < 0 ? "-" : "+"} ${n}${u}`; });
    return `calc(${css})`;
  }
  return l.unit === "aw" ? `${l.value}vw` : l.unit === "ah" ? `${l.value}vh` : `${fromB(l.value)}px`;
};

class IbrionError extends Error {
  constructor(message, line = null) {
    super(line ? `[Line ${line}] ${message}` : message);
    this.detail = message; // the message without the "[Line n]" prefix
  }
}

// ============================================================
// 1. TOKENIZER (LEXER)
// ============================================================
function tokenize(src, startLine = 1, tokOpts = {}) {
  const tokens = [];
  const userWords = new Set(tokOpts.words || []);   // special words you turned into variables with  let /e/word
  let i = 0;
  let line = startLine;
  const keywords = new Set([
    "let", "if", "elif", "else", "while", "for", "in", "to",
    "fn", "return", "print", "true", "false", "none",
    "and", "or", "not",
    "app", "screen", "state", "column", "row", "text", "button", "on", "tap",
    "import", "share", "private", "go", "back", "saved",
    "table", "save", "find", "where",
    "try", "catch", "finally", "toast", "show", "notify", "get",
    "collect", "request", "input", "bare", "routes", "needs", "strict", "break", "continue", "fail", "update", "delete", "calc"
  ]);

  // special words you made into variables with  word = ...  The plain word keeps its normal job; {word} is your variable.
  const braceWords = new Set();

  // these stay special: they are values, or JavaScript itself cannot use them as variable names (web apps would break)
  const NEVER_NAMES = new Set(["true", "false", "none", "let", "if", "else", "while", "for", "in", "return", "import", "private", "try", "catch", "finally", "break", "continue", "delete"]);

  // is everything before position k on its line just spaces?
  const atLineStart = (k) => { for (let j = k - 1; j >= 0 && src[j] !== "\n"; j--) if (src[j] !== " " && src[j] !== "\t" && src[j] !== "\r") return false; return true; };

  while (i < src.length) {
    const c = src[i];

    // Long comments:  a line that starts with ! (or ?) and a space, up to a line that has only ! (or ?)
    //   ! this is a comment            ? this is a comment
    //   it can be many lines             it can be many lines
    //   !                                ?
    // A comment that begins and ends on the same line also works:  ! like this !
    if ((c === "!" || c === "?") && atLineStart(i) && (i + 1 >= src.length || " \t\r\n".includes(src[i + 1]))) {
      let eol = src.indexOf("\n", i);
      if (eol < 0) eol = src.length;
      const rest = src.slice(i + 1, eol).trim();
      if (rest.length > 0 && rest.endsWith(c)) { i = eol; continue; }   // one-line comment
      let j = eol + 1, closed = false, endAt = src.length;
      while (j <= src.length) {
        let le = src.indexOf("\n", j);
        if (le < 0) le = src.length;
        if (src.slice(j, le).trim() === c) { closed = true; endAt = le; break; }
        if (le >= src.length) break;
        j = le + 1;
      }
      if (!closed) throw new IbrionError(`The comment that starts with '${c}' on line ${line} never ends. End it with a line that has only '${c}'`, line);
      for (let k = i; k < endAt; k++) if (src[k] === "\n") line++;
      i = endAt;
      continue;
    }

    // #1E88E5 right after 'color' or 'background' is a color; any other # starts a comment
    const p1 = tokens[tokens.length - 1], p2 = tokens[tokens.length - 2] || {};
    const wantsColor = p1 && (["color", "background", "gradient"].includes(p1.value) || (p2.value === "gradient" && (p1.type === "hexColor" || p1.type === "name")) || (p1.type === "number" && p2.value === "border"));
    if (c === "#" && wantsColor && /^#[0-9a-fA-F]{6}(?![0-9a-zA-Z_])/.test(src.slice(i, i + 8))) {
      tokens.push({ type: "hexColor", value: src.slice(i, i + 7).toUpperCase(), line }); i += 7; continue;
    }
    if (c === "#") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === " " || c === "\t" || c === "\r") { i++; continue; }
    if (c === "\n") { tokens.push({ type: "newline", line }); i++; line++; continue; }

    if (/[0-9]/.test(c)) {
      let n = "";
      let dots = 0; // [FIXED] Track decimal points so `1..5` or `1.2.3` is not parsed as a single malformed number
      while (i < src.length && /[0-9.]/.test(src[i])) {
        if (src[i] === ".") {
          if (dots > 0 || !/[0-9]/.test(src[i + 1] || "")) break;
          dots++;
        }
        n += src[i++];
      }
      // exponent form: 1e3 is 1000, 2.5e-2 is 0.025
      if ((src[i] === "e" || src[i] === "E") && (/[0-9]/.test(src[i + 1] || "") || ((src[i + 1] === "+" || src[i + 1] === "-") && /[0-9]/.test(src[i + 2] || "")))) {
        n += src[i++];
        if (src[i] === "+" || src[i] === "-") n += src[i++];
        while (i < src.length && /[0-9]/.test(src[i])) n += src[i++];
      }
      // size unit: 19b is the same as 19; 50aw / 10ah are percent of the device width / height (only styles use them)
      let unit = null;
      const um = /^(aw|ah|b)(?![a-zA-Z0-9_])/.exec(src.slice(i, i + 4));
      if (um) { unit = um[1]; i += unit.length; }
      tokens.push({ type: "number", value: parseFloat(n), unit, line });
      continue;
    }

    // {word} : your variable, when the word is also a special word. No spaces inside, so  { back }  is still a block.
    if (c === "{") {
      const m = /^\{([\p{L}_][\p{L}\p{N}_]*)\}/u.exec(src.slice(i));
      if (m && braceWords.has(m[1])) { tokens.push({ type: "name", value: m[1], fixed: false, line }); i += m[0].length; continue; }
    }

    if (/[\p{L}_]/u.test(c)) {
      let w = "";
      while (i < src.length && /[\p{L}\p{N}_]/u.test(src[i])) w += src[i++];
      let fixed = false;
      // [FIXED] Do not treat `!=` after a name (e.g. `x!=5`) as a fixed-variable `!` mark
      if (src[i] === "!" && src[i + 1] !== "=") { fixed = true; i++; }
      // A special word followed by "=" (or ": type =") is being used as a variable name.
      // Not after ":" "->" or "." (there the word is a type or a field, as in  name: text = "Ade").
      if (keywords.has(w) && !userWords.has(w) && !NEVER_NAMES.has(w)) {
        const before = tokens.length ? tokens[tokens.length - 1].type : "";
        if (![":", "->", "."].includes(before) && /^[ \t]*(:[ \t]*[\p{L}_]+[ \t]*)?=(?!=)/u.test(src.slice(i))) {
          braceWords.add(w);
          tokens.push({ type: "name", value: w, fixed, line });   // this is the variable being given a value
          continue;
        }
      }
      tokens.push({ type: keywords.has(w) && !userWords.has(w) ? w : "name", value: w, fixed, line });
      continue;
    }

    // /e/word : turn a special word (print, request, text, ...) into a variable name.
    // It must be declared once with  let /e/word = ...  After that, plain  word  is a normal variable for the rest of the file.
    if (c === "/" && src.startsWith("/e/", i) && /[\p{L}_]/u.test(src[i + 3] || "")) {
      const prev = tokens[tokens.length - 1];
      const valueLike = prev && ["name", "number", "string", ")", "]", "}", "true", "false", "none"].includes(prev.type);
      if (!valueLike) {                                  // after a value, "/e/" is just "divide by e, divide by ..."
        let j = i + 3, w = "";
        while (j < src.length && /[\p{L}\p{N}_]/u.test(src[j])) w += src[j++];
        if (prev && prev.type === "let") userWords.add(w);
        else if (!userWords.has(w)) throw new IbrionError(`'${w}' is a special word. Declare it first with:  let /e/${w} = ...   (after that you can write just ${w})`, line);
        tokens.push({ type: "name", value: w, fixed: false, escaped: true, line });
        i = j;
        continue;
      }
    }

    if (c === "!") {
      i++;
      if (src[i] === "=") { tokens.push({ type: "!=", line }); i++; continue; }
      let w = "";
      while (i < src.length && /[\p{L}\p{N}_]/u.test(src[i])) w += src[i++];
      if (!w) throw new IbrionError("Expected variable name after '!'", line);
      if (keywords.has(w) && !NEVER_NAMES.has(w)) braceWords.add(w);   // !get = 5
      tokens.push({ type: "name", value: w, fixed: true, line });
      continue;
    }

    if (c === '"') {
      const startLine = line;
      i++;
      const parts = [];
      let cur = "";
      while (i < src.length && src[i] !== '"') {
        if (src[i] === "\n") line++;
        // [FIXED] Support escape sequences inside strings (`\`, `\"`, `\n`, `\t`)
        if (src[i] === "\\") {
          i++;
          if (i >= src.length) break;
          const esc = src[i++];
          if (esc === "n") cur += "\n";
          else if (esc === "t") cur += "\t";
          else cur += esc;
          continue;
        }
        if (src[i] === "{") {
          parts.push({ kind: "text", value: cur });
          cur = "";
          i++;
          let expr = "";
          let depth = 1; // [FIXED] Track nested `{...}` inside string interpolation
          while (i < src.length && depth > 0) {
            if (src[i] === '"') {
              // a text inside the braces, like "{join(names, ", ")}": copy it whole
              expr += src[i++];
              let closed = false;
              while (i < src.length && src[i] !== "\n") {
                if (src[i] === "\\" && i + 1 < src.length) { expr += src[i++]; expr += src[i++]; continue; }
                const ch = src[i++];
                expr += ch;
                if (ch === '"') { closed = true; break; }
              }
              if (!closed) throw new IbrionError("Unclosed '{' in text interpolation", startLine);
              continue;
            }
            if (src[i] === "{") depth++;
            else if (src[i] === "}") {
              depth--;
              if (depth === 0) { i++; break; }
            }
            expr += src[i++];
          }
          if (depth !== 0) throw new IbrionError("Unclosed '{' in text interpolation", startLine);
          parts.push(userWords.size || braceWords.size ? { kind: "expr", value: expr, line: startLine, words: [...userWords, ...braceWords] } : { kind: "expr", value: expr, line: startLine });
        } else {
          cur += src[i++];
        }
      }
      if (i >= src.length) throw new IbrionError("Unclosed string literal", startLine);
      parts.push({ kind: "text", value: cur });
      i++;
      tokens.push({ type: "string", parts, line: startLine });
      continue;
    }

    // Tag form of screens:  <column> <text>Hi {name}</text> <button onTap={ count = count + 1 }>Add</button> </column>
    // A '<' straight before a letter at the start of a line can only be a tag (an expression cannot start with '<').
    if (c === "<" && /[a-zA-Z\/]/.test(src[i + 1] || "")) {
      const prev = tokens[tokens.length - 1];
      if (!prev || ["newline", "{", "tagOpen", "tagClose", "tagText"].includes(prev.type)) {
        const tagLine = line;
        if (src[i + 1] === "/") {
          let j = i + 2, nm = "";
          while (j < src.length && /[a-zA-Z]/.test(src[j])) nm += src[j++];
          while (j < src.length && /[ \t]/.test(src[j])) j++;
          if (src[j] !== ">") throw new IbrionError(`The closing tag </${nm}> is missing its '>'`, tagLine);
          tokens.push({ type: "tagClose", name: nm, line: tagLine });
          i = j + 1;
          continue;
        }
        let j = i + 1, nm = "";
        while (j < src.length && /[a-zA-Z]/.test(src[j])) nm += src[j++];
        const attrs = [];
        let selfClosing = false;
        while (true) {
          while (j < src.length && /\s/.test(src[j])) { if (src[j] === "\n") line++; j++; }
          if (j >= src.length) throw new IbrionError(`The tag <${nm}> is not closed with '>'`, tagLine);
          if (src[j] === "/" && src[j + 1] === ">") { selfClosing = true; j += 2; break; }
          if (src[j] === ">") { j++; break; }
          let an = "";
          while (j < src.length && /[a-zA-Z_]/.test(src[j])) an += src[j++];
          if (!an) throw new IbrionError(`Unexpected '${src[j]}' inside the tag <${nm}>`, line);
          if (src[j] === "=") {
            j++;
            if (src[j] === '"') {
              let v = "";
              j++;
              while (j < src.length && src[j] !== '"') v += src[j++];
              if (j >= src.length) throw new IbrionError(`Unclosed quote in the tag <${nm}>`, tagLine);
              j++;
              attrs.push({ name: an, kind: "str", parts: splitInterpolation(v, line) });
            } else if (src[j] === "{") {
              let depth = 1, v = "";
              j++;
              while (j < src.length && depth > 0) {
                const ch = src[j];
                if (ch === "\n") line++;
                if (ch === '"') {
                  v += ch; j++;
                  while (j < src.length && src[j] !== '"') v += src[j++];
                  if (j < src.length) { v += src[j]; j++; }
                  continue;
                }
                if (ch === "{") depth++;
                else if (ch === "}") { depth--; if (depth === 0) { j++; break; } }
                v += ch; j++;
              }
              if (depth !== 0) throw new IbrionError(`Unclosed '{' in the tag <${nm}>`, tagLine);
              attrs.push({ name: an, kind: "expr", src: v, line: tagLine });
            } else throw new IbrionError(`Write ${an}="text" or ${an}={code} inside <${nm}>`, line);
          } else attrs.push({ name: an, kind: "flag" });
        }
        tokens.push({ type: "tagOpen", name: nm, attrs, selfClosing, line: tagLine });
        i = j;
        if (!selfClosing && (nm === "text" || nm === "button")) {
          let raw = "";
          while (i < src.length && !(src[i] === "<" && src[i + 1] === "/")) { if (src[i] === "\n") line++; raw += src[i++]; }
          tokens.push({ type: "tagText", parts: splitInterpolation(raw.trim(), tagLine), line: tagLine });
        }
        continue;
      }
    }

    const two = src.slice(i, i + 2);
    if (["==", "<=", ">=", "!=", "->", "**", "+=", "-=", "*=", "/=", "%="].includes(two)) {
      tokens.push({ type: two, line });
      i += 2;
      continue;
    }

    if (c === ";") { i++; continue; } // semicolons are accepted and ignored
    if (c === "÷" || c === "×") { tokens.push({ type: c, line }); i++; continue; }   // only meaningful inside calc(...)
    if ("+-*/()=<>{}[],.:%".includes(c)) {
      // `f(x)` is a call, `f (x)` is not: a "(" remembers if a space came right before it
      if (c === "(") { tokens.push({ type: c, line, spaced: i > 0 && (src[i - 1] === " " || src[i - 1] === "\t") }); i++; continue; }
      tokens.push({ type: c, line });
      i++;
      continue;
    }

    throw new IbrionError(`Unexpected character '${c}'`, line);
  }
  tokens.push({ type: "eof", line });
  tokens.braceWords = braceWords;   // used for a clearer error message
  return tokens;
}

// ============================================================
// 2. PARSER (Builds AST for Logic & M3 UI Screens)
// ============================================================
// the edges of a 3D shape as canvas lines: turn (left/right) and tilt (up/down) are in degrees
function lines3d(shape, args, style, line) {
  const points = shape === "cube" ? [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])))
    : [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], [0, -1, 0]];
  const edges = shape === "cube" ? points.flatMap((p, i) => points.map((q, j) => [i, j, p.filter((v, k) => v !== q[k]).length]).filter((e) => e[1] > i && e[2] === 1))
    : [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]];
  const names = ["__x", "__y", "__s", "__a", "__b"];
  const build = (text) => {
    const fill = (n) => Array.isArray(n) ? n.map(fill) : n && typeof n === "object"
      ? (names.includes(n.name) && n.kind === "variable" ? args[names.indexOf(n.name)] : Object.fromEntries(Object.entries(n).map(([k, v]) => [k, fill(v)])))
      : n;
    return fill(parse(tokenize("print " + text))[0].value);
  };
  const corner = ([px, py, pz]) => {
    const a = "(__a * 0.0174533)", b = "(__b * 0.0174533)";
    const X = `(${px} * cos(${a}) + ${pz} * sin(${a}))`, Z = `(${pz} * cos(${a}) - ${px} * sin(${a}))`;
    const Y = `(${py} * cos(${b}) - ${Z} * sin(${b}))`, deep = `(${py} * sin(${b}) + ${Z} * cos(${b}))`;
    return [build(`__x + ${X} * __s * 2 / (4 + ${deep})`), build(`__y + ${Y} * __s * 2 / (4 + ${deep})`)];
  };
  return edges.map(([i, j]) => ({ shape: "line", args: [...corner(points[i]), ...corner(points[j])], style, line }));
}

// ---- 3D physics built into Ibrion. Written in Ibrion, so it works the same in terminal, web and Android.
// A solid is [x, z, width, height, depth], standing on the ground.
const PHYSICS3D = {
  floor3d: `fn floor3d(solids, x, z) {
  let top = 0
  for b in solids {
    if abs(x - b[0]) < b[2] / 2 + 0.3 and abs(z - b[1]) < b[4] / 2 + 0.3 and b[3] > top {
      top = b[3]
    }
  }
  return top
}`,
  blocked3d: `fn blocked3d(solids, x, y, z) {
  for b in solids {
    if abs(x - b[0]) < b[2] / 2 + 0.3 and abs(z - b[1]) < b[4] / 2 + 0.3 and y + 0.1 < b[3] {
      return true
    }
  }
  return false
}`,
  bounce3d: `fn bounce3d(speed, keep) {
  if abs(speed) < 0.05 {
    return 0
  }
  return 0 - speed * keep
}`,
  hit3d: `fn hit3d(x, y, z, tx, ty, tz, reach) {
  return abs(x - tx) < reach and abs(z - tz) < reach and abs(y - ty) < 1
}`,
};
// add only the physics functions a program calls and does not define itself
function physics3dFor(tokens) {
  const wanted = Object.keys(PHYSICS3D).filter((name) =>
    tokens.some((t, i) => t.value === name && tokens[i + 1] && tokens[i + 1].type === "(") &&
    !tokens.some((t, i) => t.type === "fn" && tokens[i + 1] && tokens[i + 1].value === name));
  return wanted.flatMap((name) => parse(tokenize(PHYSICS3D[name] + "\n")));
}

function parse(tokens) {
  let pos = 0;
  let cloudUrl = "", cloudKey = ""; // set by cloud.connect("address", "publishable key")
  // [FIXED] Clamp peek offset to last token so reading past EOF never returns undefined
  const peek = (o = 0) => tokens[Math.min(pos + o, tokens.length - 1)];
  const next = () => tokens[Math.min(pos++, tokens.length - 1)];
  const check = (type) => peek().type === type;
  const expect = (type, hint = "") => {
    const t = next();
    if (t.type !== type) {
      throw new IbrionError(`Expected '${type}' but got '${t.type}'${hint ? ` (${hint})` : ""}`, t.line);
    }
    return t;
  };
  const skipNewlines = () => { while (check("newline")) next(); };
  // Words that only matter in one place (screens, loops). Everywhere else they can be ordinary variable names.
  const SOFT = new Set(["where", "text", "row", "column", "tap", "on", "input", "state"]);
  const isSoft = (t) => SOFT.has(t.type) && t.type === t.value;
  // a name: a normal name, or one of the soft words
  const expectName = (hint = "") => {
    if (isSoft(peek())) return next().value;
    return expect("name", hint).value;
  };
  // After a dot and for map keys, any word is fine, even a reserved one: location.get(), { text: "hi" }, student.where
  const expectWord = (hint = "") => {
    const t = peek();
    if (t.type === "name" || (typeof t.value === "string" && t.type === t.value && /^[a-zA-Z_]/.test(t.value))) { next(); return t.value; }
    return expect("name", hint).value;
  };
  // "text" and "none" are also keywords (a widget and a value), but they are valid type names too
  const isTypeWord = (t) => t.type === "text" || (t.type === "name" && ["number", "bool", "list", "map", "any"].includes(t.value));
  const expectTypeName = () => (check("text") || check("none")) ? next().value : expect("name", "expected a type name").value;

  // The file header: `I ibrion I`, or with options: `I ibrion bare and share I`.
  // The first group is the language (plus optional `bare`); every later group is one option joined by `and`.
  // Options: bare, strict, share.  Example: I ibrion bare and strict and share I
  function parseHeader() {
    const header = { found: false, bare: false, strict: false, shared: false, line: peek().line };
    if (!(check("name") && peek().value === "I" && peek(1).type === "name" && peek(1).value === "ibrion")) return header;
    header.found = true;
    next(); // opening I
    const groups = [[]];
    while (!(check("name") && peek().value === "I")) {
      if (check("newline") || check("eof")) throw new IbrionError("The header must end with I, like: I ibrion I", header.line);
      const t = next();
      if (t.type === "and") { groups.push([]); continue; }
      const word = t.type === "name" ? t.value : t.type;
      if (!["ibrion", "bare", "strict", "share"].includes(word)) {
        throw new IbrionError(`Unknown header word '${word}'. Use: ibrion, bare, strict, share.`, t.line);
      }
      groups[groups.length - 1].push(word);
    }
    next(); // closing I
    groups.forEach((g, gi) => {
      if (g.length === 0) throw new IbrionError("The header has an empty spot around 'and'. Write: I ibrion bare and share I", header.line);
      if (gi === 0) {
        if (g[0] !== "ibrion" || g.length > 2 || (g.length === 2 && g[1] !== "bare" && g[1] !== "strict")) {
          throw new IbrionError("The header must start with 'ibrion' (or 'ibrion bare'). Join other options with 'and'.", header.line);
        }
      } else if (g.length !== 1 || g[0] === "ibrion") {
        throw new IbrionError("Put one option between each 'and', like: I ibrion and share I", header.line);
      }
      for (const w of g) {
        if (w === "ibrion") continue;
        const flag = w === "bare" ? "bare" : w === "strict" ? "strict" : "shared";
        if (header[flag]) throw new IbrionError(`'${w}' is written twice in the header`, header.line);
        header[flag] = true;
      }
    });
    return header;
  }

  function parseProgram() {
    const stmts = [];
    skipNewlines();
    const header = parseHeader();
    stmts.header = header; // other files read this to see if the file can be imported
    if (header.found) {
      if (header.bare) stmts.push({ kind: "bare", line: header.line });
      if (header.strict) stmts.push({ kind: "strict", line: header.line });
      skipNewlines();
    } else if (check("bare")) { stmts.push({ kind: "bare", line: next().line }); skipNewlines(); } // older style, still accepted
    if (check("strict")) { stmts.push({ kind: "strict", line: next().line }); skipNewlines(); }
    while (!check("eof")) {
      const top = parseTopLevel();
      if (top) stmts.push(top);
      skipNewlines();
    }
    linkWidgets();
    // `share` in the header: everything can be imported, except names marked `private`
    if (header.shared) for (const s of stmts) if ((s.kind === "fn" || s.kind === "declare") && !s.private) s.shared = true;
    return stmts;
  }

  function parseTopLevel() {
    const line = peek().line;
    if (check("bare")) throw new IbrionError("'bare' must be the first line of the file", line);
    if (check("strict")) throw new IbrionError("'strict' must come at the top of the file (after 'bare' if there is one)", line);
    if (check("app") && peek(1).type === "string") {
      next();
      const title = expect("string", "expected app name in quotes");
      // [FIXED] Reconstruct interpolated/text parts cleanly instead of `p.value` (which is undefined on `{expr}` parts)
      const titleText = title.parts.map(p => p.kind === "text" ? p.value : `{${p.value}}`).join("");
      return { kind: "app", title: titleText, line };
    }
    if (check("import")) {
      next();
      // 'import pkg boxmaps' loads an installed package; 'import utils' loads utils.box next to this file
      let isPkg = false;
      if (check("name") && peek().value === "pkg" && peek(1).type === "name") { next(); isPkg = true; }
      const parts = [expect("name", isPkg ? "expected a package name after 'import pkg'" : "expected a module name after 'import'").value];
      while (check(".")) { next(); parts.push(expect("name").value); }
      return { kind: "import", parts, alias: parts[parts.length - 1], pkg: isPkg, module: null, line };
    }
    if (check("table")) return parseTable();
    if (check("routes")) return parseRoutes();
    if (check("needs")) return parseNeeds();
    if (check("screen")) return parseScreen();
    if (check("name") && peek().value === "tabs" && peek(1).type === "{") return parseTabs();
    if (check("name") && peek().value === "widget" && peek(1).type === "name" && peek(2).type === "(") return parseWidgetDef();
    return parseStatement();
  }

  // needs camera "To scan receipts", location, notifications
  function parseNeeds() {
    const line = peek().line;
    expect("needs");
    const items = [];
    while (true) {
      const dLine = peek().line;
      const device = expect("name", "write 'needs camera, location' (a reason in quotes is optional)").value;
      let reason = null;
      if (check("string")) reason = next().parts.map(p => p.kind === "text" ? p.value : `{${p.value}}`).join("");
      items.push({ device, reason, line: dLine });
      if (check(",")) { next(); continue; }
      break;
    }
    return { kind: "needs", items, line };
  }

  // routes {
  //   home: Home
  //   settings: Settings
  // }
  function parseRoutes() {
    const line = peek().line;
    expect("routes");
    expect("{", "write 'routes {' and list one route per line");
    skipNewlines();
    const entries = [];
    while (!check("}") && !check("eof")) {
      const rLine = peek().line;
      const routeName = expect("name", "expected a route name").value;
      expect(":", "write each route as name: ScreenName");
      const screen = expect("name", "expected a screen name").value;
      entries.push({ name: routeName, screen, line: rLine });
      if (check(",")) next();
      skipNewlines();
    }
    expect("}");
    if (entries.length === 0) throw new IbrionError("'routes' needs at least one route", line);
    return { kind: "routes", entries, line };
  }

  function parseTable() {
    const line = peek().line;
    expect("table");
    const name = expect("name", "expected a table name").value;
    expect("{");
    skipNewlines();
    const fields = [];
    while (!check("}") && !check("eof")) {
      const fname = expect("name", "expected a field name").value;
      expect(":", "write each field as name: type");
      fields.push({ name: fname, type: expectTypeName() });
      skipNewlines();
    }
    expect("}");
    if (fields.length === 0) throw new IbrionError(`Table '${name}' needs at least one field`, line);
    return { kind: "table", name, fields, line };
  }

  function parseScreen() {
    const line = peek().line;
    expect("screen");
    const name = expect("name", "expected screen name").value;
    const params = [];
    if (check("(")) {
      next();
      while (!check(")") && !check("eof")) {
        const pn = expect("name", "expected a parameter name").value;
        expect(":", "write each screen parameter as name: type");
        params.push({ name: pn, type: expectTypeName() });
        if (check(",")) next(); else break;
      }
      expect(")");
    }
    expect("{");
    skipNewlines();
    const states = [];
    const widgets = [];
    while (!check("}") && !check("eof")) {
      if (check("state") || check("saved") || (check("name") && peek().value === "manual" && peek(1).type === "state")) {
        const isManual = check("name");
        if (isManual) next();
        const isSaved = check("saved");
        const sLine = next().line;
        if (isSaved) expect("state", "write 'saved state name = value'");
        const sName = expectName();
        let declaredType = null;
        if (check(":")) { next(); declaredType = expectTypeName(); }
        expect("=");
        states.push({ name: sName, declaredType, saved: isSaved, manual: isManual, value: parseExpression(), line: sLine });
      } else if (check("name") && peek().value === "swipe" && ["left", "right", "up", "down"].includes(peek(1).value)) {
        const at = next().line, dir = next().value;
        widgets.push({ kind: "swipeWidget", dir, action: parseBlock(), line: at });
      } else if (check("on") && peek(1).value === "bottom") {
        const at = next().line;
        next();
        widgets.push({ kind: "bottomWidget", action: parseBlock(), line: at });
      } else if (check("name") && peek().value === "receive" && peek(1).type !== "(") {
        const at = next().line, room = parseExpression();
        if (!check("name") || next().value !== "as") throw new IbrionError('write: receive "room" as message { ... }', at);
        const as = expect("name", 'write: receive "room" as message { ... }').value;
        if (!cloudUrl) throw new IbrionError('write cloud.connect("address", "publishable key") first', at);
        widgets.push({ kind: "receiveWidget", room, as, action: parseBlock(), key: cloudKey, address: cloudUrl, line: at });
      } else if (check("name") && peek().value === "every" && peek(1).type === "number") {
        // every 1 { ... }  runs again and again while this screen is open
        const at = next().line, secs = next().value;
        if (!(secs >= 0.014)) throw new IbrionError("'every' needs at least 0.014 seconds, for example: every 1 { }", at);
        widgets.push({ kind: "timerWidget", seconds: secs, action: parseBlock(), line: at });
      } else {
        widgets.push(parseWidget());
      }
      skipNewlines();
    }
    expect("}");
    return { kind: "screen", name, params, states, widgets, line };
  }

  // widget ItemRow(name: text, price: number) { ...widgets }   used on a screen as  ItemRow("Soap", 500)
  const widgetDefs = new Map(), widgetUses = [];
  let usesInDef = null;
  // tabs { Home "Home"  Settings "Settings" }  a bar at the bottom of those screens
  function parseTabs() {
    const line = next().line;
    next();
    skipNewlines();
    const entries = [];
    while (!check("}") && !check("eof")) {
      const screen = expect("name", "write tabs as  ScreenName \"Label\"").value;
      const lab = expect("string", "write the tab's label in quotes after the screen name");
      entries.push({ screen, label: lab.parts.map(p => p.value).join("") });
      if (check(",")) next();
      skipNewlines();
    }
    expect("}");
    return { kind: "tabs", entries, line };
  }
  function parseWidgetDef() {
    const line = next().line;
    const name = next().value;
    if (widgetDefs.has(name)) throw new IbrionError(`The widget '${name}' is already defined`, line);
    expect("(");
    const params = [];
    while (!check(")") && !check("eof")) {
      const pn = expect("name", "expected a parameter name").value;
      expect(":", "write each widget parameter as name: type");
      params.push({ name: pn, type: expectTypeName() });
      if (check(",")) next(); else break;
    }
    expect(")");
    expect("{");
    skipNewlines();
    const body = [];
    usesInDef = [];
    while (!check("}") && !check("eof")) { body.push(parseWidget()); skipNewlines(); }
    expect("}");
    widgetDefs.set(name, { name, params, body, uses: usesInDef, line });
    usesInDef = null;
    return null;
  }
  function linkWidgets() {
    const visit = (def, path) => {
      for (const n of def.uses) {
        if (path.includes(n)) throw new IbrionError(`The widget '${n}' uses itself`, def.line);
        if (widgetDefs.has(n)) visit(widgetDefs.get(n), [...path, n]);
      }
    };
    for (const d of widgetDefs.values()) visit(d, [d.name]);
    for (const u of widgetUses) {
      const d = widgetDefs.get(u.name);
      if (!d) throw new IbrionError(`Unknown widget '${u.name}'. Define it with: widget ${u.name}(...) { ... }`, u.line);
      if (u.args.length !== d.params.length) throw new IbrionError(`'${u.name}' needs ${d.params.length} value(s), got ${u.args.length}`, u.line);
      u.params = d.params;
      u.body = d.body;
    }
  }

  // ---- styles: words after a widget on the same line, like:  text "Hi" size 24 bold color blue
  const STYLE_WORDS = new Set(["size", "bold", "color", "background", "padding", "gap", "center", "left", "right", "width", "height", "margin", "radius", "font", "border", "shadow", "gradient", "x", "y", "animate"]);
  const BOX = ["width", "height", "margin", "radius", "border", "shadow", "gradient", "x", "y", "animate"];   // these work on every widget
  const STYLE_ALLOWED = {
    canvas: ["background", "width", "height", "margin", "radius", "border", "shadow"],
    shape: ["color"],
    checkbox: ["size", "color", "font", "width", "height", "margin", "radius"],
    switch: ["size", "color", "font", "width", "height", "margin", "radius"],
    dropdown: ["size", "color", "background", "font", "padding", "width", "height", "margin", "radius"],
    image: ["padding", "background", ...BOX],
    text: ["size", "bold", "color", "background", "padding", "center", "left", "right", "font", ...BOX],
    button: ["size", "bold", "color", "background", "padding", "font", ...BOX],
    layout: ["padding", "gap", "background", "center", "left", "right", ...BOX],
    input: ["size", "bold", "color", "background", "padding", "center", "left", "right", "font", ...BOX],
    list: ["padding", "gap", "background", ...BOX]
  };
  // calc(...) in a style mixes sizes:  calc(100aw - 2b)   calc(10ah / 2)   calc(2 * (1aw + 4))
  // A size is  b + aw + ah  (a plain number counts as b). Sizes can be added, subtracted, multiplied or divided by a plain number.
  function parseStyleCalc() {
    const ct = next();   // the word calc
    expect("(", "write calc(...), for example: size calc(50aw - 2b)");
    const L = (b, aw, ah) => ({ len: true, b, aw, ah });
    const num = (v) => ({ len: false, v });
    const asLen = (x) => (x.len ? x : L(x.v, 0, 0));
    const fail = (msg, line) => { throw new IbrionError(msg, line); };
    function add(a, b, sign, line) {
      if (!a.len && !b.len) return num(a.v + sign * b.v);
      const x = asLen(a), y = asLen(b);
      return L(x.b + sign * y.b, x.aw + sign * y.aw, x.ah + sign * y.ah);
    }
    function mul(a, b, line) {
      if (a.len && b.len) fail("calc cannot multiply two sizes (like 2aw * 3ah). Multiply a size by a plain number instead", line);
      if (!a.len && !b.len) return num(a.v * b.v);
      const s = a.len ? a : b, k = (a.len ? b : a).v;
      return L(s.b * k, s.aw * k, s.ah * k);
    }
    function div(a, b, line) {
      if (b.len) fail("calc cannot divide by a size. Divide by a plain number instead", line);
      if (b.v === 0) fail("Cannot divide by zero", line);
      if (!a.len) return num(a.v / b.v);
      return L(a.b / b.v, a.aw / b.v, a.ah / b.v);
    }
    function addExpr() {
      let l = mulExpr();
      while (check("+") || check("-")) { const t = next(); l = add(l, mulExpr(), t.type === "+" ? 1 : -1, t.line); }
      return l;
    }
    function mulExpr() {
      let l = unaryExpr();
      while (check("*") || check("/") || check("÷") || check("×")) {
        const t = next();
        const r = unaryExpr();
        l = (t.type === "*" || t.type === "×") ? mul(l, r, t.line) : div(l, r, t.line);
      }
      return l;
    }
    function unaryExpr() {
      if (check("-")) { next(); return mul(num(-1), unaryExpr(), ct.line); }
      if (check("+")) { next(); return unaryExpr(); }
      const base = primaryExpr();
      if (check("**")) {
        const t = next();
        const e = unaryExpr();
        if (base.len || e.len) fail("calc can only use ** with plain numbers, not sizes", t.line);
        const r = Math.pow(base.v, e.v);
        if (Number.isNaN(r)) fail("That power has no real answer", t.line);
        return num(r);
      }
      return base;
    }
    function primaryExpr() {
      const t = peek();
      if (check("number")) { next(); return t.unit === "aw" ? L(0, t.value, 0) : t.unit === "ah" ? L(0, 0, t.value) : t.unit === "b" ? L(t.value, 0, 0) : num(t.value); }
      if (check("(")) { next(); const v = addExpr(); expect(")"); return v; }
      if (check("name") && Object.prototype.hasOwnProperty.call(CALC_CONSTANTS, t.value)) { next(); return num(CALC_CONSTANTS[t.value]); }
      fail(`calc in a style can only use numbers, sizes (like 2b, 50aw, 10ah), the constants ${Object.keys(CALC_CONSTANTS).join(", ")}, and + - * / ÷ × **`, t.line);
    }
    const r = addExpr();
    expect(")");
    const v = asLen(r);
    const round = (x) => Math.round(x * 1e6) / 1e6;
    const terms = { b: round(v.b), aw: round(v.aw), ah: round(v.ah) };
    const used = Object.keys(terms).filter((k) => terms[k] !== 0);
    if (used.length === 0) return { value: 0, unit: "b" };
    if (used.length === 1) return { value: terms[used[0]], unit: used[0] };   // a single unit works like a plain size
    return { calc: terms };
  }

  function parseStyle(widgetKind) {
    let style = null;
    const fontSize = () => peek().value === "font" && peek(1).type === "-" && peek(2).value === "size";
    while (fontSize() || (check("name") && (STYLE_WORDS.has(peek().value) || ["fontsize", "font_size"].includes(peek().value)))) {
      let word;
      const tok = peek();
      if (fontSize()) { next(); next(); next(); word = "size"; }   // font-size, fontsize and font_size mean size
      else { word = next().value; if (word === "fontsize" || word === "font_size") word = "size"; }
      if (!STYLE_ALLOWED[widgetKind].includes(word)) {
        throw new IbrionError(`'${word}' cannot be used on a ${widgetKind === "layout" ? "column or row" : widgetKind} yet. It works on: ${STYLE_ALLOWED[widgetKind].join(", ")}`, tok.line);
      }
      style = style || {};
      const colorValue = () => {
        if (check("hexColor")) return next().value;
        const c = expect("name", `write a color after '${word}'`);
        if (!Object.prototype.hasOwnProperty.call(STYLE_COLORS, c.value)) throw new IbrionError(`Unknown color '${c.value}'. The colors are: ${Object.keys(STYLE_COLORS).join(", ")}`, c.line);
        return c.value;
      };
      if (word === "border") {
        const n = expect("number", "write the thickness, for example: border 2 green");
        style.border = { value: n.value, unit: n.unit || "b" };
        style.borderColor = check("hexColor") || (check("name") && Object.prototype.hasOwnProperty.call(STYLE_COLORS, peek().value)) ? colorValue() : "gray";
      }
      else if (word === "gradient") { const a = colorValue(); if (check(",")) next(); style.gradient = [a, colorValue()]; }
      else if (word === "animate") {
        const a = expect("name", "write: animate fade, pulse, bounce, spin or slide");
        if (!["fade", "pulse", "bounce", "spin", "slide"].includes(a.value)) throw new IbrionError("Animations are fade, pulse, bounce, spin and slide", a.line);
        style.animate = a.value;
      }
      else if (word === "bold") style.bold = true;
      else if (word === "font") {
        if (check("string")) style.font = next().parts.map(p => p.value).join("").replace(/[^\p{L}\p{N} ]/gu, "");
        else {
          const f = expect("name", "write a font after 'font': serif, sans, mono, cursive, or a name in quotes");
          if (!["serif", "sans", "mono", "cursive"].includes(f.value)) throw new IbrionError("Unknown font '" + f.value + "'. Use serif, sans, mono, cursive, or a name in quotes", f.line);
          style.font = f.value;
        }
      }
      else if (word === "center" || word === "left" || word === "right") style.align = word;
      else if (word === "color" || word === "background") {
        if (check("hexColor")) { style[word] = next().value; continue; }
        const c = expect("name", `write a color name after '${word}', for example: ${word} blue`);
        if (!Object.prototype.hasOwnProperty.call(STYLE_COLORS, c.value)) {
          throw new IbrionError(`Unknown color '${c.value}'. The colors are: ${Object.keys(STYLE_COLORS).join(", ")}`, c.line);
        }
        style[word] = c.value;
      } else if (check("calc")) {   // size calc(50aw - 2b)
        style[word] = parseStyleCalc();
      } else { // size, padding, gap: a number; 19 and 19b mean the same
        if (check("-")) throw new IbrionError(`'${word}' cannot be negative`, peek().line);
        const n = expect("number", `write a number after '${word}', for example: ${word} 16`);
        let unit = n.unit || "b";
        if (!n.unit && check("name") && ["b", "aw", "ah"].includes(peek().value)) unit = next().value;   // "19 b" works too
        if (n.value < 0) throw new IbrionError(`'${word}' cannot be negative`, n.line);
        style[word] = { value: n.value, unit };
      }
    }
    return style;
  }

  function parseWidget() {
    const line = peek().line;
    if (check("name") && ["checkbox", "switch", "dropdown"].includes(peek().value) && peek(1).type === "name") {
      const control = next().value;
      const varName = expectName();
      let label = null, options = null;
      if (control === "dropdown") options = parseExpression();
      else if (check("string") || check("name") && !STYLE_WORDS.has(peek().value)) label = parseExpression();
      return { kind: "choiceWidget", control, varName, label, options, style: parseStyle(control), line };
    }
    if (check("name") && peek().value === "link" && ["string", "name"].includes(peek(1).type)) {
      next();
      const label = parseExpression(), url = parseExpression();
      return { kind: "linkWidget", label, url, style: parseStyle("text"), line };
    }
    if (check("name") && peek().value === "box" && (peek(1).type === "{" || STYLE_WORDS.has(peek(1).value))) {
      next();
      const style = parseStyle("layout");
      expect("{");
      skipNewlines();
      const children = [];
      while (!check("}") && !check("eof")) { children.push(parseWidget()); skipNewlines(); }
      expect("}");
      return { kind: "layout", layout: "box", children, style, line };
    }
    if (check("name") && peek().value === "canvas" && (peek(1).type === "{" || STYLE_WORDS.has(peek(1).value))) {
      next();
      const style = parseStyle("canvas");
      expect("{");
      skipNewlines();
      const need = { circle: 3, rect: 4, line: 4, label: 3, sprite: 5, triangle: 6, polygon: 6, world: 4, figure: 4 };
      // what can stand inside canvas { } : shapes, sprites, for loops and if
      const canvasBody = () => {
        const items = [];
        skipNewlines();
        while (!check("}") && !check("eof")) {
          const t = next(), shape = t.value;
          if (shape === "for") {
            let varName = expect("name", "write: for enemy in enemies { ... }").value, indexName = null;
            if (check(",")) { next(); indexName = varName; varName = expect("name", "write: for i, enemy in enemies { ... }").value; }
            expect("in");
            const start = parseExpression();
            let end = null;
            if (check("to") || check(",")) { next(); end = parseExpression(); }
            expect("{");
            if (indexName && end) throw new IbrionError("'for a, b in ...' goes over a list, text or map. For counting write: for i in 1 to 5", t.line);
            items.push({ shape: "for", varName, indexName, start, end, items: canvasBody(), line: t.line });
          } else if (shape === "if") {
            const branches = [];
            let other = null;
            const cond = parseExpression();
            expect("{");
            branches.push({ cond, items: canvasBody() });
            for (;;) {
              const save = pos;
              skipNewlines();
              if (check("elif")) { next(); const c = parseExpression(); expect("{"); branches.push({ cond: c, items: canvasBody() }); }
              else if (check("else")) { next(); expect("{"); other = canvasBody(); break; }
              else { pos = save; break; }
            }
            items.push({ shape: "if", branches, other, line: t.line });
          } else {
            if (shape === "camera") {
              const args = [parseExpression()];
              expect(",");
              args.push(parseExpression());
              items.push({ shape, args, line: t.line });
              skipNewlines();
              continue;
            }
            if (shape === "cube" || shape === "pyramid") {   // 3D: turned into ordinary lines, so web and Android draw the same
              const args = [parseExpression()];
              while (check(",")) { next(); args.push(parseExpression()); }
              if (args.length !== 5) throw new IbrionError(`'${shape}' needs x, y, size, turn, tilt`, t.line);
              items.push(...lines3d(shape, args, parseStyle("shape"), t.line));
              skipNewlines();
              continue;
            }
            if (!Object.prototype.hasOwnProperty.call(need, shape)) throw new IbrionError("A canvas draws circle, rect, line, label, sprite, cube or pyramid, and can use for and if", t.line);
            const args = [parseExpression()];
            while (check(",")) { next(); args.push(parseExpression()); }
            if (shape === "polygon" ? args.length < 6 || args.length % 2 : args.length !== need[shape]) throw new IbrionError(`'${shape}' needs ${need[shape]} values separated by commas`, t.line);
            const item = { shape, args, style: parseStyle("shape"), line: t.line };
            while (shape === "sprite" && check("name") && (peek().value === "frame" || peek().value === "rotate")) {
              if (next().value === "rotate") item.rotate = parseExpression();
              else {
                item.frame = parseExpression();
                if (!check("name") || next().value !== "of") throw new IbrionError("write: frame number of count", t.line);
                item.frames = parseExpression();
              }
            }
            items.push(item);
          }
          skipNewlines();
        }
        expect("}");
        return items;
      };
      const shapes = canvasBody();
      return { kind: "canvasWidget", shapes, style, line };
    }
    if (check("name") && peek().value === "darkmode" && peek(1).type !== "(") {
      next();
      return { kind: "darkWidget", value: parseExpression(), line };
    }
    if (check("name") && peek(1).type === "(") {
      const name = next().value;
      next();
      const args = [];
      while (!check(")") && !check("eof")) { args.push(parseExpression()); if (check(",")) next(); else break; }
      expect(")");
      const use = { kind: "useWidget", name, args, params: null, body: null, line };
      widgetUses.push(use);
      if (usesInDef) usesInDef.push(name);
      return use;
    }
    if (check("column") || check("row")) {
      const layout = next().type;
      const style = parseStyle("layout");
      expect("{");
      skipNewlines();
      const children = [];
      while (!check("}") && !check("eof")) {
        children.push(parseWidget());
        skipNewlines();
      }
      expect("}");
      return { kind: "layout", layout, children, style, line };
    }
    if (check("text")) {
      next();
      const content = parseExpression();
      return { kind: "textWidget", content, style: parseStyle("text"), line };
    }
    if (check("input")) {
      next();
      const varName = expect("name", "write 'input variableName'").value;
      let placeholder = null, hidden = false, required = false, multiline = false;
      let style = null;
      for (;;) {   // options and style words can come in any order:  input name size 20 placeholder "Name" required
        if (check("name") && ["placeholder", "hidden", "required", "multiline"].includes(peek().value)) {
          const opt = next().value;
          if (opt === "hidden") hidden = true;
          else if (opt === "required") required = true;
          else if (opt === "multiline") multiline = true;
          else placeholder = parseExpression();
        } else if (check("name") && STYLE_WORDS.has(peek().value)) {
          style = { ...(style || {}), ...parseStyle("input") };
        } else break;
      }
      if (hidden && multiline) throw new IbrionError("A hidden input cannot also be multiline", line);
      return { kind: "inputWidget", varName, placeholder, hidden, required, multiline, style, line };
    }
    if (check("button")) {
      next();
      const label = parseExpression();
      const style = parseStyle("button");
      expect("on", "expected 'on tap { ... }' after button label");
      if (check("name") && peek().value === "press") {
        next();
        const press = parseBlock();
        let release = [];
        const save = pos;
        skipNewlines();
        if (check("on") && peek(1).value === "release") { next(); next(); release = parseBlock(); }
        else pos = save;
        return { kind: "holdWidget", label, style, action: press, release, line };
      }
      expect("tap");
      return { kind: "buttonWidget", label, style, action: parseBlock(), line };
    }
    if (check("name") && peek().value === "joystick" && peek(1).type !== "(") {
      next();
      const xName = expect("name", "write: joystick x, y").value;
      expect(",");
      const yName = expect("name", "write: joystick x, y").value;
      return { kind: "joystickWidget", xName, yName, line };
    }
    if (check("name") && peek().value === "scene3d" && (peek(1).type === "{" || STYLE_WORDS.has(peek(1).value))) {
      next();
      const style = parseStyle("canvas");
      expect("{");
      let cam = null, sun = null;
      const word = (w, hint) => { const t = next(); if (t.value !== w) throw new IbrionError(hint, t.line); };
      const nums = (n, hint) => { const a = []; for (let i = 0; i < n; i++) { if (i) expect(",", hint); a.push(parseExpression()); } return a; };
      // what can stand inside scene3d { }: camera, light, models, and for / if around models
      const sceneBody = (top) => {
        const items = [];
        skipNewlines();
        while (!check("}") && !check("eof")) {
          const t = next();
          if (t.value === "camera3d" && top) {
            const h = "write: camera3d x, y, z lookAt x, y, z";
            const eye = nums(3, h); word("lookAt", h); cam = eye.concat(nums(3, h));
          } else if (t.value === "light" && top) {
            word("sun", "write: light sun 45, 60"); sun = nums(2, "write: light sun 45, 60");
          } else if (t.value === "model") {
            const h = 'write: model "models/player.glb", x, y, z rotate yaw';
            const path = parseExpression(); expect(",", h);
            const at = nums(3, h);
            let yaw = null;
            if (check("name") && peek().value === "rotate") { next(); yaw = parseExpression(); }
            items.push({ shape: "model", path, at, yaw });
          } else if (t.value === "for") {
            let varName = expect("name", "write: for friend in friends { model ... }").value, indexName = null;
            if (check(",")) { next(); indexName = varName; varName = expect("name", "write: for i, friend in friends { model ... }").value; }
            expect("in");
            const start = parseExpression();
            let end = null;
            if (check("to") || check(",")) { next(); end = parseExpression(); }
            expect("{");
            if (indexName && end) throw new IbrionError("'for a, b in ...' goes over a list, text or map. For counting write: for i in 1 to 5", t.line);
            items.push({ shape: "for", varName, indexName, start, end, items: sceneBody(false), line: t.line });
          } else if (t.value === "if") {
            const branches = [];
            let other = null;
            const cond = parseExpression();
            expect("{");
            branches.push({ cond, items: sceneBody(false) });
            for (;;) {
              const save = pos;
              skipNewlines();
              if (check("elif")) { next(); const c = parseExpression(); expect("{"); branches.push({ cond: c, items: sceneBody(false) }); }
              else if (check("else")) { next(); expect("{"); other = sceneBody(false); break; }
              else { pos = save; break; }
            }
            items.push({ shape: "if", branches, other, line: t.line });
          } else throw new IbrionError(top ? "Inside scene3d use camera3d, light sun, model, for or if" : "Inside for or if in scene3d use model, for or if", t.line);
          skipNewlines();
        }
        expect("}");
        return items;
      };
      const models = sceneBody(true);
      return { kind: "scene3dWidget", style, cam, sun, models, line };
    }
    if (check("name") && peek().value === "webview" && peek(1).type !== "{") {
      next();
      const src = parseExpression();
      return { kind: "webviewWidget", src, style: parseStyle("image"), line };
    }
    if (check("name") && peek().value === "image") {
      next();
      const src = parseExpression();
      let alt = null;
      if (check("name") && peek().value === "alt") { next(); alt = parseExpression(); }
      const style = parseStyle("image");
      if (!alt && check("name") && peek().value === "alt") { next(); alt = parseExpression(); }
      let action = null;
      if (check("on")) { next(); expect("tap"); action = parseBlock(); }
      return { kind: "imageWidget", src, alt, style, action, line };
    }
    if (check("name") && peek().value === "callvideo" && peek(1).type !== "(") {
      next();
      return { kind: "callViewWidget", line };
    }
    if (check("name") && peek().value === "audio" && peek(1).type !== "(") {
      next();
      return { kind: "audioWidget", src: parseExpression(), line };
    }
    if (check("name") && peek().value === "video" && peek(1).type !== "(") {
      next();
      const src = parseExpression();
      let autoplay = false, loop = false;
      while (check("name") && (peek().value === "autoplay" || peek().value === "loop")) {
        if (next().value === "loop") loop = true; else autoplay = true;
      }
      return { kind: "videoWidget", src, autoplay, loop, line };
    }
    if (check("name") && (peek().value === "list" || (peek().value === "pager" && peek(1).type !== "("))) {
      const pager = next().value === "pager";
      const items = parseExpression();
      let listStyle = parseStyle("list");
      if (!check("name") || peek().value !== "as") return { kind: "listWidget", items, itemName: null, children: [], style: listStyle, line };
      next();
      const itemName = expect("name", "write 'list items as item { ... }'").value;
      const more = parseStyle("list");
      if (more) listStyle = { ...(listStyle || {}), ...more };
      let sideways = false;
      if (check("name") && peek().value === "sideways") { next(); sideways = true; }
      expect("{");
      skipNewlines();
      const children = [];
      while (!check("}") && !check("eof")) { children.push(parseWidget()); skipNewlines(); }
      expect("}");
      return { kind: "listWidget", items, itemName, children, sideways, pager, style: listStyle, line };
    }
    if (check("if")) {
      next();
      const branches = [];
      const readBody = () => {
        expect("{");
        skipNewlines();
        const body = [];
        while (!check("}") && !check("eof")) { body.push(parseWidget()); skipNewlines(); }
        expect("}");
        return body;
      };
      branches.push({ cond: parseExpression(), body: readBody() });
      const peekBranch = () => { const save = pos; skipNewlines(); if (check("elif") || check("else")) return true; pos = save; return false; };
      while (peekBranch() && check("elif")) { next(); branches.push({ cond: parseExpression(), body: readBody() }); }
      let elseBody = null;
      if (check("else")) { next(); elseBody = readBody(); }
      return { kind: "ifWidget", branches, elseBody, line };
    }
    if (check("on")) {
      next();
      const target = expect("name", "write 'on web', 'on android' or 'on ios'").value;
      if (!["web", "android", "ios"].includes(target)) throw new IbrionError(`Unknown platform '${target}'. Use web, android or ios`, line);
      expect("{");
      skipNewlines();
      const children = [];
      while (!check("}") && !check("eof")) { children.push(parseWidget()); skipNewlines(); }
      expect("}");
      return { kind: "platformWidget", target, children, line };
    }
    if (check("tagOpen")) return parseTagWidget();
    throw new IbrionError(`Unexpected token '${peek().type}' inside screen`, line);
  }

  // ---- tag form: <column> ... </column>
  function exprFromSource(src, line) {
    const sub = parse(tokenize(src + "\n", line));
    if (sub.length !== 1 || sub[0].kind !== "exprStmt") throw new IbrionError(`Invalid expression inside the tag: ${src}`, line);
    return sub[0].value;
  }
  function attrValue(a, line) {
    if (a.kind === "str") return { kind: "string", parts: a.parts, line };
    if (a.kind === "expr") return exprFromSource(a.src, a.line || line);
    throw new IbrionError(`'${a.name}' needs a value`, line);
  }
  function closeTag(name) {
    const c = next();
    if (c.type !== "tagClose" || c.name !== name) throw new IbrionError(`Expected </${name}>`, c.line);
  }
  function parseTagWidget() {
    const t = next();
    const line = t.line;
    const attr = (n) => t.attrs.find(a => a.name === n);
    if (t.name === "column" || t.name === "row") {
      const children = [];
      if (!t.selfClosing) {
        skipNewlines();
        while (!check("tagClose") && !check("eof")) { children.push(parseWidget()); skipNewlines(); }
        closeTag(t.name);
      }
      return { kind: "layout", layout: t.name, children, line };
    }
    if (t.name === "text") {
      const body = next();
      if (body.type !== "tagText") throw new IbrionError("<text> needs its words between the tags: <text>Hello</text>", line);
      closeTag("text");
      return { kind: "textWidget", content: { kind: "string", parts: body.parts, line }, line };
    }
    if (t.name === "button") {
      const body = next();
      if (body.type !== "tagText") throw new IbrionError("<button> needs a label between the tags: <button onTap={ ... }>Add</button>", line);
      closeTag("button");
      const tap = attr("onTap");
      if (!tap || tap.kind !== "expr") throw new IbrionError("<button> needs onTap={ ... } with the code to run", line);
      return { kind: "buttonWidget", label: { kind: "string", parts: body.parts, line }, action: parse(tokenize(tap.src + "\n", tap.line)), line };
    }
    if (t.name === "input") {
      const bind = attr("bind");
      if (!bind || bind.kind !== "expr" || !/^\s*[A-Za-z_][A-Za-z0-9_]*\s*$/.test(bind.src)) throw new IbrionError("<input> needs bind={stateName}", line);
      const ph = attr("placeholder");
      return { kind: "inputWidget", varName: bind.src.trim(), placeholder: ph ? attrValue(ph, line) : null, hidden: !!attr("hidden"), required: !!attr("required"), line };
    }
    if (t.name === "image") {
      const src = attr("src");
      if (!src) throw new IbrionError("<image> needs src=\"...\"", line);
      const alt = attr("alt");
      return { kind: "imageWidget", src: attrValue(src, line), alt: alt ? attrValue(alt, line) : null, line };
    }
    if (t.name === "list") {
      const items = attr("items");
      if (!items) throw new IbrionError("<list> needs items={...}", line);
      const asA = attr("as");
      const itemName = asA && asA.kind === "str" ? asA.parts.map(p => p.value).join("") : null;
      const children = [];
      if (!t.selfClosing) {
        skipNewlines();
        while (!check("tagClose") && !check("eof")) { children.push(parseWidget()); skipNewlines(); }
        closeTag("list");
      }
      return { kind: "listWidget", items: attrValue(items, line), itemName, children, line };
    }
    throw new IbrionError(`Unknown tag <${t.name}>. Use column, row, text, button, input, image or list`, line);
  }

  function parseBlock() {
    expect("{");
    skipNewlines();
    const stmts = [];
    while (!check("}") && !check("eof")) {
      stmts.push(parseStatement());
      skipNewlines();
    }
    expect("}");
    return stmts;
  }

  // x += 2 is read as  x = x + (2)   (also -= *= /= %=)
  function expandCompound() {
    const ops = ["+=", "-=", "*=", "/=", "%="];
    let k = pos, depth = 0;
    for (; k < tokens.length; k++) {
      const t = tokens[k].type;
      if (t === "[" || t === "(") depth++;
      else if (t === "]" || t === ")") depth--;
      else if (depth === 0 && ops.includes(t)) break;
      else if (depth === 0 && !["name", ".", "number", "string"].includes(t) && !(k === pos && isSoft(tokens[k]))) return;
    }
    if (k >= tokens.length || k === pos) return;
    const start = pos, target = tokens.slice(start, k), op = tokens[k];
    pos = k + 1;
    parseExpression();
    const value = tokens.slice(k + 1, pos);
    const mk = (type) => ({ type, line: op.line });
    tokens.splice(start, pos - start, ...target, mk("="), ...target.map(t => ({ ...t })), mk(op.type[0]), mk("("), ...value, mk(")"));
    pos = start;
  }
  function parseStatement() {
    // outside a screen, `input name` asks on one line and keeps the answer in `name`
    if (peek().value === "input" && peek(1).type === "name" && peek(1).line === peek().line) {
      const t = next(), nameTok = next();
      return { kind: "declare", name: nameTok.value, fixed: false, declaredType: null, explicit: false, line: t.line,
        value: { kind: "inputCall", question: { kind: "string", parts: [{ kind: "text", value: nameTok.value + "?" }], line: t.line }, line: t.line } };
    }
    expandCompound();
    const line = peek().line;
    if (isSoft(peek()) && ["=", ".", "[", ":"].includes(peek(1).type)) tokens[pos] = { ...peek(), type: "name" }; // text = 5, where.x = 1
    if (check("share")) {
      next();
      const inner = parseStatement();
      if (inner.kind !== "fn" && inner.kind !== "declare") {
        throw new IbrionError("'share' can only go before a function or a variable", line);
      }
      if (inner.private) throw new IbrionError(`'${inner.name}' cannot be both 'share' and 'private'`, line);
      inner.shared = true;
      return inner;
    }
    if (check("private")) {
      next();
      const inner = parseStatement();
      if (inner.kind !== "fn" && inner.kind !== "declare") {
        throw new IbrionError("'private' can only go before a function or a variable", line);
      }
      if (inner.shared) throw new IbrionError(`'${inner.name}' cannot be both 'share' and 'private'`, line);
      inner.private = true; // stays hidden from other files, even when the header says 'share'
      return inner;
    }
    if (check("try")) {
      next();
      const body = parseBlock();
      let errName = null, catchBody = null, finallyBody = null;
      let save = pos;
      skipNewlines();
      if (check("catch")) {
        next();
        if (check("name")) errName = next().value; // the name is optional: catch { ... }
        catchBody = parseBlock();
        save = pos;
        skipNewlines();
      }
      if (check("finally")) { next(); finallyBody = parseBlock(); } else pos = save; // finally always runs, error or not
      if (!catchBody && !finallyBody) throw new IbrionError("A 'try' block needs a 'catch' or a 'finally' block after it", line);
      return { kind: "try", body, errName, catchBody, finallyBody, line };
    }
    if (check("collect") || (check("request") && isTypeWord(peek(1)))) {
      const mode = next().type; // "collect" or "request"
      const type = expectTypeName();
      const name = expectName(`write '${mode} text name "question"'`);
      let question = null;
      const nextIsOption = () => check("name") && (peek().value === "hidden" || peek().value === "required");
      if (!check("newline") && !check("}") && !check("eof") && !nextIsOption()) question = parseExpression();
      let hidden = mode === "request"; // typing is hidden for request (passwords)
      let required = false;           // `required`: the answer cannot be empty and cannot be skipped
      while (nextIsOption()) { if (next().value === "hidden") hidden = true; else required = true; }
      return { kind: "ask", mode, type, name, question, hidden, required, line };
    }
    if (check("notify")) { next(); return { kind: "notify", device: "notifications", value: parseExpression(), line }; } // a phone notification
    if (check("name") && peek().value === "sound" && ["string", "name"].includes(peek(1).type)) {
      next();
      return { kind: "sound", value: parseExpression(), line };
    }
    if (check("toast") || check("show")) { next(); return { kind: "toast", value: parseExpression(), line }; } // "show" is a second name for "toast"
    if (check("save")) {
      next();
      const table = expect("name", "expected a table name after 'save'").value;
      return { kind: "save", table, value: parseExpression(), line };
    }
    if (check("go")) {
      next();
      const target = expect("name", "expected a screen name after 'go'").value;
      const args = [];
      if (check("(")) {
        next();
        while (!check(")") && !check("eof")) {
          const an = expect("name", "write values as go Details(id: 5)").value;
          expect(":", "write values as go Details(id: 5)");
          args.push({ name: an, value: parseExpression() });
          if (check(",")) next(); else break;
        }
        expect(")");
      }
      return { kind: "go", target, args, line };
    }
    if (check("back")) { next(); return { kind: "back", line }; }
    if (check("on") && peek(1).type === "name") {
      next();
      const target = next().value;
      if (!["web", "android", "ios"].includes(target)) throw new IbrionError(`Unknown platform '${target}'. Use web, android or ios`, line);
      return { kind: "platform", target, body: parseBlock(), line };
    }
    if (check("update") || check("delete")) {
      const mode = next().type;
      const table = expect("name", `write '${mode} TableName where ...'`).value;
      if (!check("where")) throw new IbrionError(`Say which rows: '${mode} ${table} where ...'. To change every row, write 'where true'`, line);
      next();
      const where = parseExpression();
      let values = null;
      if (mode === "update") {
        if (!check("{")) throw new IbrionError(`Write the new values after the condition: update ${table} where ... { field: value }`, line);
        values = parsePrimary();
      }
      return { kind: mode, table, where, values, line };
    }
    if (check("break")) { next(); return { kind: "break", line }; }
    if (check("continue")) { next(); return { kind: "continue", line }; }
    if (check("fail")) { next(); return { kind: "fail", value: parseExpression(), line }; }
    if (check("let")) {
      next();
      if (isSoft(peek())) tokens[pos] = { ...peek(), type: "name" }; // let text = 5
      const nameTok = expect("name");
      let declaredType = null;
      if (check(":")) { next(); declaredType = expectTypeName(); }
      expect("=");
      return {
        kind: "declare", name: nameTok.value, fixed: !!nameTok.fixed,
        declaredType, value: parseExpression(), explicit: true, line
      };
    }
    if (check("if")) return parseIf();
    if (check("while")) {
      next();
      const cond = parseExpression();
      return { kind: "while", cond, body: parseBlock(), line };
    }
    if (check("for")) return parseFor();
    if (check("fn")) return parseFn();
    if (check("return")) {
      next();
      const value = (check("newline") || check("}") || check("eof")) ? null : parseExpression();
      return { kind: "return", value, line };
    }
    if (check("print")) {
      next();
      if (check("(") && !peek().spaced) { // print(x) with no space is the function form
        next();
        const value = parseExpression();
        expect(")");
        if (!check("newline") && !check("}") && !check("eof")) {
          throw new IbrionError("print(...) gives back nothing, so it cannot be used in a calculation. To print a sum, write a space: print (1 + 2) * 3", line);
        }
        return { kind: "print", value, line };
      }
      let value = parseExpression(); // print (1 + 2) * 3 with a space: the whole expression is printed
      while (check(",")) { // print a, b, c shows the values with a space between them
        const cl = next().line;
        const sep = { kind: "string", parts: [{ kind: "text", value: " " }], line: cl };
        value = { kind: "binary", op: "+", left: { kind: "binary", op: "+", left: value, right: sep, line: cl }, right: parseExpression(), line: cl };
      }
      return { kind: "print", value, line };
    }
    if (check("name")) {
      const save = pos;
      const nameTok = next();
      let declaredType = null;
      if (check(":")) { next(); declaredType = expectTypeName(); }
      if (check("=")) {
        next();
        return {
          kind: "declare", name: nameTok.value, fixed: !!nameTok.fixed,
          declaredType, value: parseExpression(), explicit: false, line: nameTok.line
        };
      }
      pos = save;
    }
    const expr = parseExpression();
    if (check("=") && (expr.kind === "member" || expr.kind === "index")) {
      next();
      return { kind: "setField", target: expr, value: parseExpression(), line };
    }
    return { kind: "exprStmt", value: expr, line };
  }

  function parseIf() {
    const line = peek().line;
    expect("if");
    const cond = parseExpression();
    const then = parseBlock();
    const elifs = [];
    let elseBody = null;
    skipNewlinesBeforeBranch();
    while (check("elif")) {
      next();
      const c = parseExpression();
      elifs.push({ cond: c, body: parseBlock() });
      skipNewlinesBeforeBranch();
    }
    if (check("else")) {
      next();
      if (check("if")) throw new IbrionError("Use 'elif' instead of 'else if'", peek().line);
      elseBody = parseBlock();
    }
    return { kind: "if", cond, then, elifs, elseBody, line };
  }

  function skipNewlinesBeforeBranch() {
    const save = pos;
    skipNewlines();
    if (!check("elif") && !check("else")) pos = save;
  }

  function parseFor() {
    const line = peek().line;
    expect("for");
    let varName = expectName();
    let indexName = null;
    if (check(",")) { next(); indexName = varName; varName = expectName(); } // for i, x in list: i is the position, x the item
    expect("in");
    const startExpr = parseExpression();
    if (indexName && (check("to") || check(","))) throw new IbrionError("'for a, b in ...' goes over a list, text or map. For counting write: for i in 1 to 5", line);
    if (check("to") || check(",")) {
      next();
      const endExpr = parseExpression();
      let step = null;
      if (check("name") && peek().value === "step") { next(); step = parseExpression(); }
      return { kind: "forRange", varName, start: startExpr, end: endExpr, step, body: parseBlock(), line };
    }
    return { kind: "forIn", varName, indexName, iterable: startExpr, body: parseBlock(), line };
  }

  function parseFn() {
    const line = peek().line;
    expect("fn");
    const name = expect("name").value;
    expect("(");
    const params = [];
    while (!check(")") && !check("eof")) { // [FIXED] Guard against EOF in unclosed parameter list
      const p = expectName();
      let type = null;
      if (check(":")) { next(); type = expectTypeName(); }
      let def = null;
      if (check("=")) { next(); def = parseExpression(); } // fn greet(name, hi = "Hello")
      else if (params.some(q => q.default)) throw new IbrionError(`'${p}' needs a default value too: inputs with a default value must come last`, line);
      params.push({ name: p, type, default: def });
      if (check(",")) next();
      else break; // [FIXED] Stop loop if no comma follows parameter
    }
    expect(")");
    let returnType = null;
    if (check("->")) { next(); returnType = expectTypeName(); }
    return { kind: "fn", name, params, returnType, body: parseBlock(), line };
  }

  // ---- Expressions ----
  function parseExpression() { return parseOr(); }
  function parseOr() {
    let left = parseAnd();
    while (check("or")) { const line = next().line; left = { kind: "logic", op: "or", left, right: parseAnd(), line }; }
    return left;
  }
  function parseAnd() {
    let left = parseNot();
    while (check("and")) { const line = next().line; left = { kind: "logic", op: "and", left, right: parseNot(), line }; }
    return left;
  }
  function parseNot() {
    if (check("not")) { const line = next().line; return { kind: "not", value: parseNot(), line }; }
    return parseComparison();
  }
  function parseComparison() {
    let left = parseAdd();
    while (true) {
      if (["==", "!=", "<", ">", "<=", ">="].includes(peek().type)) {
        const tok = next();
        left = { kind: "binary", op: tok.type, left, right: parseAdd(), line: tok.line };
      } else if (check("in") || (check("not") && peek(1).type === "in")) {
        // 2 in [1, 2]   "a" in "cat"   "key" in map   and   x not in list  (the same as contains(...))
        const negate = check("not");
        if (negate) next();
        const line = next().line;
        const call = { kind: "call", callee: { kind: "variable", name: "contains", line }, args: [parseAdd(), left], line };
        left = negate ? { kind: "not", value: call, line } : call;
      } else break;
    }
    return left;
  }
  function parseAdd() {
    let left = parseMul();
    while (check("+") || check("-")) {
      const tok = next();
      left = { kind: "binary", op: tok.type, left, right: parseMul(), line: tok.line };
    }
    return left;
  }
  // calc(...) turns on the maths-class symbols:  **  (power)   ÷  (divide)   ×  (times)   and the constants pi, e, tau, phi
  let calcDepth = 0;
  const calcOnly = (tok) => new IbrionError(`'${tok.type}' only works inside calc(...), for example: calc(2 ${tok.type} 3)`, tok.line);
  function parseMul() {
    let left = parseUnary();
    while (check("*") || check("/") || check("%") || check("÷") || check("×")) {
      const tok = next();
      if (calcDepth === 0 && (tok.type === "÷" || tok.type === "×")) throw calcOnly(tok);
      const op = tok.type === "÷" ? "/" : tok.type === "×" ? "*" : tok.type;
      left = { kind: "binary", op, left, right: parseUnary(), line: tok.line };
    }
    return left;
  }
  // ** binds tighter than a minus sign in front: -2 ** 2 is -4, like in maths. It groups from the right: 2 ** 3 ** 2 is 2 ** 9.
  function parsePow() {
    const base = parseCall();
    if (check("**")) {
      const tok = next();
      if (calcDepth === 0) throw calcOnly(tok);
      return { kind: "binary", op: "**", left: base, right: parseUnary(), line: tok.line };
    }
    return base;
  }
  function parseUnary() {
    if (check("-")) { const line = next().line; return { kind: "neg", value: parseUnary(), line }; }
    return parsePow();
  }
  function parseCall() {
    let node = parsePrimary();
    while (true) {
      if (check("(")) {
        const line = next().line;
        const args = [];
        skipNewlines(); // the arguments may continue on the next lines
        while (!check(")") && !check("eof")) { // [FIXED] Guard against EOF in unclosed call args
          args.push(parseExpression());
          skipNewlines();
          if (check(",")) { next(); skipNewlines(); }
          else break;
        }
        expect(")");
        const calleeNode = node;
        node = { kind: "call", callee: node, args, line };
        if (calleeNode.kind === "member" && calleeNode.object.kind === "variable") {
          const key = calleeNode.object.name + "." + calleeNode.prop;
          if (key === "camera.take" || key === "location.get" || key === "gallery.pick" || key === "camera.recordVideo" || key === "microphone.start" || key === "microphone.stop" || key === "contacts.list") {
            if (args.length > 0) throw new IbrionError(`${key}() takes no arguments`, line);
            node = { kind: "device", device: calleeNode.object.name, action: calleeNode.prop, line };
          }
        }
      } else if (check(".")) {
        const line = next().line;
        node = { kind: "member", object: node, prop: expectWord(), line };
      } else if (check("[")) {
        const line = next().line;
        const indexExpr = parseExpression();
        expect("]");
        node = { kind: "index", object: node, index: indexExpr, line };
      } else break;
    }
    return node;
  }
  // x = if a > 1 { "big" } elif a == 1 { "one" } else { "small" }
  function parseIfValue() {
    const line = next().line; // if / elif
    const cond = parseExpression();
    expect("{"); skipNewlines();
    const thenValue = parseExpression();
    skipNewlines(); expect("}");
    const save = pos;
    skipNewlines();
    let elseValue;
    if (check("elif")) elseValue = parseIfValue();
    else if (check("else")) {
      next(); expect("{"); skipNewlines();
      elseValue = parseExpression();
      skipNewlines(); expect("}");
    } else {
      pos = save;
      throw new IbrionError("An 'if' that gives a value needs an 'else', like: x = if a { 1 } else { 2 }", line);
    }
    return { kind: "ifValue", cond, thenValue, elseValue, line };
  }

  function parsePrimary() {
    const t = peek();
    if (check("if")) return parseIfValue();
    if (check("number")) {
      next();
      if (t.unit) throw new IbrionError(`'${t.value}${t.unit}' is a size, so it can only be used in a style, like: text "Hi" size ${t.value}${t.unit}`, t.line);
      return { kind: "literal", value: t.value, line: t.line };
    }
    if (check("true")) { next(); return { kind: "literal", value: true, line: t.line }; }
    if (check("false")) { next(); return { kind: "literal", value: false, line: t.line }; }
    if (check("none")) { next(); return { kind: "literal", value: null, line: t.line }; }
    if (check("string")) { next(); return { kind: "string", parts: t.parts, line: t.line }; }
    if (check("request")) {
      next();
      const device = expect("name", "write 'request camera' (or microphone, location, notifications)").value;
      return { kind: "permission", device, line: t.line };
    }
    // mesh.start(name) / send(text) / messages() / peers(): offline messages between nearby phones (Android)
    if (check("name") && peek().value === "mesh" && peek(1).type === ".") {
      next(); next();
      const method = next().value;
      const need = { start: 1, send: 1, messages: 0, peers: 0 };
      if (!Object.prototype.hasOwnProperty.call(need, method)) throw new IbrionError("mesh has start, send, messages and peers", t.line);
      expect("(");
      const args = need[method] ? [parseExpression()] : [];
      expect(")");
      return { kind: "send", op: "mesh_" + method, args, line: t.line };
    }
    // cloud.connect / signup / login / logout / save / find / update / delete (Supabase)
    if (check("name") && peek().value === "cloud" && peek(1).type === ".") {
      next(); next();
      const method = next().value;
      const need = { connect: 2, signup: 2, login: 2, logout: 0, upload: 1, save: 2, find: 1, update: 3, delete: 2, send: 2, sendCode: 1, verifyCode: 2, call: 1, videoCall: 1, hangup: 0, callStatus: 0, myId: 0, listen: 1, answer: 0, caller: 0, enablePush: 0 };
      if (!Object.prototype.hasOwnProperty.call(need, method)) throw new IbrionError(`cloud has no '${method}'. Use connect, signup, login, logout, upload, save, find, update, delete, send, sendCode, verifyCode, call, videoCall, listen, answer, caller, hangup, callStatus, myId or enablePush`, t.line);
      expect("(");
      const args = [];
      while (!check(")") && !check("eof")) { args.push(parseExpression()); if (!check(",")) break; next(); }
      expect(")");
      if (method === "find" ? args.length < 1 || args.length > 4 : args.length !== need[method]) throw new IbrionError(`cloud.${method} needs ${need[method]} value(s)`, t.line);
      if (method === "connect") {
        const fixed = args.map((a) => a.kind === "string" && a.parts.every((p) => p.kind === "text") ? a.parts.map((p) => p.value).join("") : null);
        if (fixed.includes(null)) throw new IbrionError("cloud.connect needs two pieces of text written in quotes", t.line);
        if (/^sb_secret_/.test(fixed[1])) throw new IbrionError("Never put a secret key in an app. Use the publishable key", t.line);
        cloudUrl = fixed[0].replace(/\/+$/, ""); cloudKey = fixed[1];
        return { kind: "literal", value: null, line: t.line };
      }
      if (!cloudUrl && method !== "hangup" && method !== "callStatus" && method !== "myId" && method !== "answer" && method !== "caller") throw new IbrionError('write cloud.connect("address", "publishable key") first', t.line);
      if (method === "call" || method === "videoCall" || method === "hangup" || method === "callStatus" || method === "myId" || method === "listen" || method === "answer" || method === "caller" || method === "enablePush") return { kind: "send", op: method, args, key: cloudKey, address: cloudUrl, line: t.line };
      if (method === "send") return { kind: "send", room: args[0], data: args[1], key: cloudKey, address: cloudUrl, line: t.line };
      return { kind: "get", cloud: method, args, url: { kind: "literal", value: cloudUrl, line: t.line }, key: cloudKey, address: cloudUrl, line: t.line };
    }
    // post "url" data   ('post' is only special when an address follows it)
    if (check("name") && peek().value === "post" && ["string", "name"].includes(peek(1).type) && peek(1).line === peek().line) {
      const t = next();
      const url = parseAdd();
      if (check("newline") || check("}") || check("eof")) throw new IbrionError("write what to send after the address: post \"url\" { name: \"Ade\" }", t.line);
      return { kind: "get", url, body: parseExpression(), line: t.line };
    }
    if (check("get")) {
      next();
      return { kind: "get", url: parseAdd(), line: t.line };
    }
    if (check("find")) {
      next();
      const table = expect("name", "expected a table name after 'find'").value;
      let where = null;
      if (check("where")) { next(); where = parseExpression(); }
      let orderBy = null, desc = false;
      if (check("name") && peek().value === "order" && peek(1).type === "name" && peek(1).value === "by") {
        next(); next();
        orderBy = expect("name", "write: order by fieldname").value;
        if (check("name") && (peek().value === "desc" || peek().value === "asc")) desc = next().value === "desc";
      }
      return { kind: "find", table, where, orderBy, desc, line: t.line };
    }
    if (check("calc")) {
      const ct = next();
      expect("(", "write calc(...), for example: calc(2 + 3 * 4)");
      skipNewlines();
      calcDepth++;
      let inner;
      try { inner = parseExpression(); } finally { calcDepth--; }
      skipNewlines();
      expect(")");
      return inner;
    }
    if (check("input") && peek(1).type === "(") {
      next(); next();
      const question = check(")") ? null : parseExpression();
      expect(")");
      return { kind: "inputCall", question, line: t.line };
    }
    if (check("name")) { next(); return calcDepth > 0 ? { kind: "variable", name: t.value, line: t.line, inCalc: true } : { kind: "variable", name: t.value, line: t.line }; }
    if (check("(")) { next(); const e = parseExpression(); expect(")"); return e; }
    if (check("[")) {
      const line = next().line;
      const items = [];
      skipNewlines();
      while (!check("]") && !check("eof")) { // [FIXED] Support multi-line lists and guard against EOF
        items.push(parseExpression());
        skipNewlines();
        if (check(",")) { next(); skipNewlines(); }
        else break;
      }
      expect("]");
      return { kind: "list", items, line };
    }
    if (check("{")) {
      const line = next().line;
      const pairs = [];
      skipNewlines();
      while (!check("}") && !check("eof")) { // [FIXED] Support multi-line maps and guard against EOF
        const key = expectWord();
        expect(":");
        skipNewlines();
        const val = parseExpression();
        pairs.push({ key, val });
        skipNewlines();
        if (check(",")) { next(); skipNewlines(); }
        else break;
      }
      expect("}");
      return { kind: "map", pairs, line };
    }
    if (isSoft(t)) { next(); return { kind: "variable", name: t.value, line: t.line }; }
    const missed = tokens.slice(0, pos + 1).reverse().find(k => k.line === t.line && tokens.braceWords && tokens.braceWords.has(k.type));
    if (missed) throw new IbrionError(`'${missed.type}' here means the special word. To use your variable, write {${missed.type}}`, t.line);
    throw new IbrionError(`Unexpected token '${t.type}'`, t.line);
  }

  const program = parseProgram();
  // the expression inside "{...}" is left alone
  if (program.length === 1 && program[0].kind === "exprStmt") return program;
  return physics3dFor(tokens).concat(program);
}

// ============================================================
// 3. M2: GRADUAL TYPE CHECKER & STATIC ANALYZER
// ============================================================
// terminal programs have no buttons, so requests may be written anywhere in them
let terminalRequests = false, terminalUser = { token: "", uid: "" }, cloudSource = "";
// run one request in a second Node process and wait for it; the cloud code is the same as the web build's
function terminalRequest(job) {
  if (job.cloud && !cloudSource) {
    const probe = parse(tokenize('cloud.connect("https://x.supabase.co", "k")\nscreen H {\n  button "x" on tap {\n    try {\n      cloud.logout()\n    } catch e {\n    }\n  }\n}\n'));
    const before = terminalRequests;
    typecheck(probe);
    terminalRequests = before;
    cloudSource = /let __token = "", __uid = "";[\s\S]*?return data;\n\s*}\n/.exec(compileToWeb(probe))[0];
  }
  const script = `const job = JSON.parse(require("fs").readFileSync(0, "utf8"));
${job.cloud ? cloudSource : ""}
(async () => {
  try {
    let result;
    if (job.cloud) { __token = job.user.token; __uid = job.user.uid; result = await __cloud(job.base, job.key, job.cloud, job.args); }
    else {
      const r = await fetch(job.url, job.body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(job.body) });
      if (!r.ok) throw new Error("Request failed (" + r.status + ")");
      result = await r.text();
      try { result = JSON.parse(result); } catch (e) {}
    }
    process.stdout.write(JSON.stringify({ result: result, user: job.cloud ? { token: __token, uid: __uid } : null }));
  } catch (e) { process.stdout.write(JSON.stringify({ error: e.message })); }
})();`;
  const out = JSON.parse(require("child_process").execFileSync(process.execPath, ["-e", script], { input: JSON.stringify(Object.assign({ user: terminalUser }, job)), encoding: "utf8", timeout: 30000, maxBuffer: 1 << 26 }));
  if (out.error) throw new IbrionError(out.error);
  if (out.user) terminalUser = out.user;
  return out.result === undefined ? null : out.result;
}
function typecheck(statements, warnings = [], isModule = false) {
  if (statements.length > 0 && statements[0].kind === "bare") checkBare(statements);
  const allFnNames = new Set(findNodes(statements, "fn").map(f => f.name)); // so a function can be called above where it is written
    const globalEnv = { vars: new Map(), funcs: new Map(), parent: null };
  const screenNames = new Set();
  const screenDefs = new Map();
  for (const st of statements) {
    if (st.kind !== "screen") continue;
    if (screenNames.has(st.name)) throw new IbrionError(`Screen '${st.name}' is declared twice`, st.line);
    screenNames.add(st.name);
    screenDefs.set(st.name, st);
  }
  // routes { } names every screen in one place; the first route is the start screen
  const routeMap = new Map();   // route name -> screen name
  const routedScreens = new Set();
  let hasRoutes = false;
  for (const st of statements) {
    if (st.kind === "tabs") {
      for (const e of st.entries) {
        const sc = statements.find(x => x.kind === "screen" && x.name === e.screen);
        if (!sc) throw new IbrionError(`There is no screen called '${e.screen}' for this tab`, st.line);
        if (sc.params && sc.params.length) throw new IbrionError(`The tab screen '${e.screen}' cannot need values`, st.line);
      }
    }
    if (st.kind !== "routes") continue;
    if (hasRoutes) throw new IbrionError("Only one 'routes' list is allowed", st.line);
    hasRoutes = true;
    for (const r of st.entries) {
      if (routeMap.has(r.name)) throw new IbrionError(`Route '${r.name}' is listed twice`, r.line);
      if (!screenNames.has(r.screen)) throw new IbrionError(`Route '${r.name}' points to '${r.screen}', but there is no screen with that name`, r.line);
      if (screenNames.has(r.name) && r.name !== r.screen) throw new IbrionError(`Route name '${r.name}' is also a screen name, but it points to '${r.screen}'. Pick a different route name`, r.line);
      routeMap.set(r.name, r.screen);
      routedScreens.add(r.screen);
    }
  }
  if (hasRoutes) {
    const first = routeMap.values().next().value;
    if (screenDefs.get(first) && screenDefs.get(first).params.length) throw new IbrionError(`The first route is the start screen, so '${first}' cannot take parameters`, screenDefs.get(first).line);
    for (const st of statements) {
      if (st.kind === "screen" && !routedScreens.has(st.name)) {
        throw new IbrionError(`Screen '${st.name}' is not listed in 'routes'. Add a route for it`, st.line);
      }
    }
  }
  const strict = statements.some(st => st.kind === "strict");
  const tableDefs = new Map();
  const FIELD_TYPES = ["number", "text", "bool", "list", "map", "any"];
  for (const st of statements) {
    if (st.kind !== "table") continue;
    if (tableDefs.has(st.name)) throw new IbrionError(`Table '${st.name}' is declared twice`, st.line);
    const seen = new Set();
    for (const f of st.fields) {
      if (seen.has(f.name)) throw new IbrionError(`Table '${st.name}' has field '${f.name}' twice`, st.line);
      seen.add(f.name);
      if (!FIELD_TYPES.includes(f.type)) throw new IbrionError(`Unknown type '${f.type}' for field '${f.name}' of table '${st.name}'`, st.line);
    }
    tableDefs.set(st.name, st);
  }
  function getTable(name, line) {
    const t = tableDefs.get(name);
    if (!t) throw new IbrionError(`Unknown table '${name}'`, line);
    return t;
  }
  function checkRecord(node, table, env) {
    for (const p of node.pairs) {
      const f = table.fields.find(x => x.name === p.key);
      if (!f) throw new IbrionError(`Table '${table.name}' has no field '${p.key}'`, node.line);
      const vt = inferExpr(p.val, env);
      if (!isCompatible(f.type, vt)) throw new IbrionError(`Field '${f.name}' of '${table.name}' expects ${f.type}, got ${vt}`, node.line);
    }
    for (const f of table.fields) {
      if (f.name === "id" && f.type === "number") continue; // filled in automatically
      if (!node.pairs.some(p => p.key === f.name)) throw new IbrionError(`Missing field '${f.name}' for table '${table.name}'`, node.line);
    }
  }
  const DEVICES = ["camera", "microphone", "location", "notifications", "contacts"];
  // needs: every device feature the app uses must be listed once at the top
  const neededDevices = new Map(); // device -> line
  for (const st of statements) {
    if (st.kind !== "needs") continue;
    for (const it of st.items) {
      if (!DEVICES.includes(it.device)) throw new IbrionError(`Unknown device feature '${it.device}'. Use one of: ${DEVICES.join(", ")}`, it.line);
      if (neededDevices.has(it.device)) throw new IbrionError(`'${it.device}' is listed twice in 'needs'`, it.line);
      neededDevices.set(it.device, it.line);
    }
  }
  if (!isModule) {
    const usedDevices = new Map(); // device -> where it was first used
    const scan = (stmts) => {
      for (const kind of ["permission", "device", "notify"]) {
        for (const n of findNodes(stmts, kind)) {
          if (!usedDevices.has(n.device)) {
            const what = kind === "permission" ? `request ${n.device}` : kind === "device" ? `${n.device}.${n.action}()` : "notify";
            usedDevices.set(n.device, { line: n.line, what });
          }
        }
      }
      for (const imp of findNodes(stmts, "import")) if (imp.module) scan(imp.module.stmts);
    };
    scan(statements);
    for (const [device, used] of usedDevices) {
      if (DEVICES.includes(device) && !neededDevices.has(device)) {
        throw new IbrionError(`'${used.what}' is used, but '${device}' is not listed. Add this at the top of the app: needs ${device}`, used.line);
      }
    }
    for (const [device, line] of neededDevices) {
      if (!usedDevices.has(device)) warnings.push(`[Line ${line}] '${device}' is listed in 'needs' but never used`);
    }
  }
  const askVars = new Map();
  for (const a of findAskNodes(statements)) {
    if (!["text", "number", "bool"].includes(a.type)) throw new IbrionError(`'${a.mode}' can ask for text, number or bool, not ${a.type}`, a.line);
    const prev = askVars.get(a.name);
    if (prev && (prev.type !== a.type || prev.mode !== a.mode)) throw new IbrionError(`'${a.name}' is already used by '${prev.mode} ${prev.type}'. Use a different name.`, a.line);
    askVars.set(a.name, { type: a.type, mode: a.mode });
    globalEnv.vars.set(a.name, { type: a.type, fixed: false }); // collected and requested values are available everywhere
  }
  function insideFlag(env, flag) { for (let e = env; e; e = e.parent) if (e[flag]) return true; return false; }
  function insideLoop(env) { for (let e = env; e; e = e.parent) { if (e.inLoop) return true; if (e.isFn || e.inHandler) return false; } return false; }
  function insideScreen(env) { for (let e = env; e; e = e.parent) if (e.inScreen) return true; return false; }
  function newEnv(parent) { return { vars: new Map(), funcs: new Map(), parent }; }
  function lookupVar(env, name) {
    let e = env;
    while (e) { if (e.vars.has(name)) return e.vars.get(name); e = e.parent; }
    return null;
  }
  function lookupFunc(env, name) {
    let e = env;
    while (e) { if (e.funcs.has(name)) return e.funcs.get(name); e = e.parent; }
    return null;
  }
  function isCompatible(expected, actual) {
    if (!expected || expected === "any" || !actual || actual === "any") return true;
    return expected === actual;
  }

  function checkBlock(stmts, env, expectedReturnType = null) {
    for (const s of stmts) checkStmt(s, env, expectedReturnType);
  }

  function checkStmt(s, env, expectedReturnType) {
    switch (s.kind) {
      case "app": break;
      case "bare": break;
      case "routes": case "tabs": break;
      case "sound": inferExpr(s.value, env); break;
      case "needs": break;
      case "strict": break;
      case "screen": {
        const screenEnv = newEnv(env); screenEnv.inScreen = true;
        for (const prm of s.params || []) screenEnv.vars.set(prm.name, { type: prm.type || "any", fixed: true });
        for (const st of s.states) {
          const valType = inferExpr(st.value, screenEnv);
          if (strict && !st.declaredType) throw new IbrionError(`This file is 'strict', so state '${st.name}' needs a type. Write: state ${st.name}: ${valType && valType !== "any" ? valType : "number"} = ...`, st.line);
          if (st.declaredType && !isCompatible(st.declaredType, valType)) {
            throw new IbrionError(`State '${st.name}' expects ${st.declaredType}, got ${valType}.`, st.line);
          }
          screenEnv.vars.set(st.name, { type: st.declaredType || (valType === "none" ? "any" : valType) || "any", fixed: false }); // starting as none leaves the type open
        }
        // "live" states: they start from find, and no button gives them a different value.
        // They are read again after save / update / delete on that table.
        const plain = (v) => JSON.stringify(v, (k, x) => (k === "line" || k === "liveTables" ? undefined : x));
        const sets = findNodes(s.widgets, "declare");
        for (const st of s.states) {
          const tables = [...new Set(findNodes(st.value, "find").map(f => f.table))];
          const own = sets.filter(d => d.name === st.name);
          st.liveTables = tables.length && !st.manual && !st.saved && own.every(d => plain(d.value) === plain(st.value)) ? tables : null;
        }
        function checkWidgets(widgets, wenv) {
          for (const w of widgets) {
            if (w.kind === "layout") checkWidgets(w.children, wenv);
            else if (w.kind === "textWidget") inferExpr(w.content, wenv);
            else if (w.kind === "inputWidget") {
              const st = s.states.find(x => x.name === w.varName);
              if (!st) throw new IbrionError(`'${w.varName}' is not a state of this screen. Add: state ${w.varName} = ""`, w.line);
              if (st.manual) throw new IbrionError(`An input box needs a normal state, but '${w.varName}' is a manual state`, w.line);
              const sv = screenEnv.vars.get(w.varName);
              if (!isCompatible("text", sv.type)) throw new IbrionError(`An input box needs a text state, but '${w.varName}' is ${sv.type}`, w.line);
              if (w.hidden && st.saved) throw new IbrionError(`A hidden input box cannot use a saved state ('${w.varName}'), so passwords are never stored`, w.line);
              if (w.placeholder) inferExpr(w.placeholder, wenv);
            }
            else if (w.kind === "buttonWidget") {
              inferExpr(w.label, wenv);
              const handlerEnv = newEnv(wenv);
              handlerEnv.inHandler = true;
              checkBlock(w.action, handlerEnv, null);
            }
            else if (w.kind === "choiceWidget") {
              const want = w.control === "dropdown" ? "text" : "bool";
              const st = s.states.find(x => x.name === w.varName);
              if (!st) throw new IbrionError(`'${w.control} ${w.varName}' needs a state of this screen:  state ${w.varName} = ${want === "bool" ? "false" : '""'}`, w.line);
              const vt = wenv && inferExpr({ kind: "variable", name: w.varName, line: w.line }, wenv);
              if (!isCompatible(want, vt)) throw new IbrionError(`'${w.control}' needs a ${want} state, but '${w.varName}' is ${vt}`, w.line);
              if (w.label) inferExpr(w.label, wenv);
              if (w.options && !isCompatible("list", inferExpr(w.options, wenv))) throw new IbrionError("'dropdown' needs a list of choices, for example [\"Lagos\", \"Kano\"]", w.line);
            }
            else if (w.kind === "darkWidget") {
              if (!isCompatible("bool", inferExpr(w.value, wenv))) throw new IbrionError("'darkmode' needs true or false", w.line);
            }
            else if (w.kind === "linkWidget") { inferExpr(w.label, wenv); if (!isCompatible("text", inferExpr(w.url, wenv))) throw new IbrionError("A link needs a text address", w.line); }
            else if (w.kind === "canvasWidget") {
              const checkShapes = (items, cenv) => {
                for (const sh of items) {
                  if (sh.shape === "for") {
                    const a = inferExpr(sh.start, cenv), b = sh.end ? inferExpr(sh.end, cenv) : "number";
                    if (sh.end && (!isCompatible("number", a) || !isCompatible("number", b))) throw new IbrionError("a range needs numbers", sh.line);
                    const inner = newEnv(cenv);
                    inner.vars.set(sh.varName, { type: sh.end ? "number" : "any", fixed: false });
                    if (sh.indexName) inner.vars.set(sh.indexName, { type: "any", fixed: false });
                    checkShapes(sh.items, inner);
                  } else if (sh.shape === "if") {
                    sh.branches.forEach((br) => { inferExpr(br.cond, cenv); checkShapes(br.items, cenv); });
                    if (sh.other) checkShapes(sh.other, cenv);
                  } else sh.args.forEach((a, k) => {
                    const at = inferExpr(a, cenv);
                    const words = (sh.shape === "label" && k === 2) || (sh.shape === "sprite" && k === 0) || ((sh.shape === "world" || sh.shape === "figure") && k === 0);
                    if (!words && !isCompatible("number", at)) throw new IbrionError(`'${sh.shape}' needs numbers, got ${at}`, sh.line);
                  });
                  for (const extra of [sh.rotate, sh.frame, sh.frames]) {
                    if (extra && !isCompatible("number", inferExpr(extra, cenv))) throw new IbrionError("'frame' and 'rotate' need numbers", sh.line);
                  }
                }
              };
              checkShapes(w.shapes, wenv);
            }
            else if (w.kind === "receiveWidget") {
              inferExpr(w.room, wenv);
              const roomEnv = newEnv(wenv);
              roomEnv.inHandler = true;
              roomEnv.vars.set(w.as, { type: "any", fixed: false });
              checkBlock(w.action, roomEnv, null);
            }
            else if (w.kind === "bottomWidget") {
              const endEnv = newEnv(wenv);
              endEnv.inHandler = true;
              checkBlock(w.action, endEnv, null);
            }
            else if (w.kind === "swipeWidget") {
              const swipeEnv = newEnv(wenv);
              swipeEnv.inHandler = true;
              checkBlock(w.action, swipeEnv, null);
            }
            else if (w.kind === "timerWidget") {
              const timerEnv = newEnv(wenv);
              timerEnv.inHandler = true;
              checkBlock(w.action, timerEnv, null);
            }
            else if (w.kind === "holdWidget") {
              inferExpr(w.label, wenv);
              for (const block of [w.action, w.release]) {
                const holdEnv = newEnv(wenv);
                holdEnv.inHandler = true;
                checkBlock(block, holdEnv, null);
              }
            }
            else if (w.kind === "joystickWidget") {
              for (const n of [w.xName, w.yName]) {
                const t = inferExpr({ kind: "variable", name: n, line: w.line }, wenv);
                if (!isCompatible("number", t)) throw new IbrionError(`'joystick' needs number states, '${n}' is ${t}`, w.line);
              }
            }
            else if (w.kind === "scene3dWidget") {
              const need = (e, type) => { const got = inferExpr(e, wenv); if (!isCompatible(type, got)) throw new IbrionError(`scene3d needs a ${type} here, got ${got}`, w.line); };
              (w.cam || []).concat(w.sun || []).forEach((e) => need(e, "number"));
              const checkModels = (items, senv) => {
                for (const m of items) {
                  if (m.shape === "for") {
                    const a = inferExpr(m.start, senv), b = m.end ? inferExpr(m.end, senv) : "number";
                    if (m.end && (!isCompatible("number", a) || !isCompatible("number", b))) throw new IbrionError("a range needs numbers", m.line);
                    const inner = newEnv(senv);
                    inner.vars.set(m.varName, { type: m.end ? "number" : "any", fixed: false });
                    if (m.indexName) inner.vars.set(m.indexName, { type: "any", fixed: false });
                    checkModels(m.items, inner);
                  } else if (m.shape === "if") {
                    m.branches.forEach((br) => { inferExpr(br.cond, senv); checkModels(br.items, senv); });
                    if (m.other) checkModels(m.other, senv);
                  } else {
                    const need2 = (e, type) => { const got = inferExpr(e, senv); if (!isCompatible(type, got)) throw new IbrionError(`scene3d needs a ${type} here, got ${got}`, w.line); };
                    need2(m.path, "text"); m.at.concat(m.yaw ? [m.yaw] : []).forEach((e) => need2(e, "number"));
                  }
                }
              };
              checkModels(w.models, wenv);
            }
            else if (w.kind === "webviewWidget") {
              const at = inferExpr(w.src, wenv);
              if (!isCompatible("text", at)) throw new IbrionError(`A webview needs a text address, got ${at}`, w.line);
            }
            else if (w.kind === "imageWidget") {
              const it = inferExpr(w.src, wenv);
              if (!isCompatible("text", it)) throw new IbrionError(`An image needs a text address, got ${it}`, w.line);
              if (w.alt) inferExpr(w.alt, wenv);
              if (w.action) {
                const tapEnv = newEnv(wenv);
                tapEnv.inHandler = true;
                checkBlock(w.action, tapEnv, null);
              }
            }
            else if (w.kind === "audioWidget") {
              const at = inferExpr(w.src, wenv);
              if (!isCompatible("text", at)) throw new IbrionError(`Audio needs a text address, got ${at}`, w.line);
            }
            else if (w.kind === "videoWidget") {
              const vt = inferExpr(w.src, wenv);
              if (!isCompatible("text", vt)) throw new IbrionError(`A video needs a text address, got ${vt}`, w.line);
            }
            else if (w.kind === "listWidget") {
              const lt = inferExpr(w.items, wenv);
              if (!isCompatible("list", lt)) throw new IbrionError(`'list' needs a list, got ${lt}`, w.line);
              if (w.itemName) {
                const le = newEnv(wenv);
                le.vars.set(w.itemName, { type: "any", fixed: true });
                checkWidgets(w.children, le);
              }
            }
            else if (w.kind === "ifWidget") {
              for (const b of w.branches) { inferExpr(b.cond, wenv); checkWidgets(b.body, wenv); }
              if (w.elseBody) checkWidgets(w.elseBody, wenv);
            }
            else if (w.kind === "platformWidget") checkWidgets(w.children, wenv);
            else if (w.kind === "useWidget") {
              const inner = newEnv(env);   // a widget sees its own inputs and global names, not the screen's states
              inner.inScreen = true;       // go and back work inside a widget too
              w.args.forEach((a, k) => {
                const at = inferExpr(a, wenv), p = w.params[k];
                if (!isCompatible(p.type, at)) throw new IbrionError(`'${w.name}' expects ${p.type} for '${p.name}', got ${at}`, w.line);
              });
              for (const p of w.params) inner.vars.set(p.name, { type: p.type, fixed: false });
              checkWidgets(w.body, inner);
            }
          }
        }
        checkWidgets(s.widgets, screenEnv);
        break;
      }
      case "try": {
        const tryEnv = newEnv(env);
        tryEnv.inTry = !!s.catchBody; // a request is only "safe" if a catch block can answer its failure
        checkBlock(s.body, tryEnv, expectedReturnType);
        if (s.catchBody) {
          const catchEnv = newEnv(env);
          if (s.errName) catchEnv.vars.set(s.errName, { type: "text", fixed: false });
          checkBlock(s.catchBody, catchEnv, expectedReturnType);
        }
        if (s.finallyBody) checkBlock(s.finallyBody, newEnv(env), expectedReturnType);
        break;
      }
      case "toast":
      case "notify": inferExpr(s.value, env); break;
      case "ask":
        if (s.question && !isCompatible("text", inferExpr(s.question, env))) throw new IbrionError(`The question for '${s.mode}' must be text`, s.line);
        break;
      case "table": break;
      case "save": {
        const table = getTable(s.table, s.line);
        const vt = inferExpr(s.value, env);
        if (s.value.kind === "map") checkRecord(s.value, table, env);
        else if (s.value.kind === "list") s.value.items.forEach(it => { if (it.kind === "map") checkRecord(it, table, env); });
        else if (!["map", "list", "any"].includes(vt)) throw new IbrionError(`'save ${s.table}' needs a map or a list of maps, got ${vt}`, s.line);
        break;
      }
      case "go": {
        if (!insideScreen(env)) throw new IbrionError("'go' can only be used inside a screen", s.line);
        if (hasRoutes && routeMap.has(s.target)) s.screen = routeMap.get(s.target);        // 'go home' -> Home
        else if (screenNames.has(s.target)) s.screen = s.target;                              // 'go Home' still works
        else throw new IbrionError(`Unknown screen '${s.target}'` + (hasRoutes ? ` (known routes: ${[...routeMap.keys()].join(", ")})` : ""), s.line);
        // values passed with go Details(id: 5) must match the screen's parameters
        const target = screenDefs.get(s.screen);
        const params = (target && target.params) || [];
        const given = s.args || [];
        for (const a of given) {
          const prm = params.find(x => x.name === a.name);
          if (!prm) throw new IbrionError(`Screen '${s.screen}' has no parameter '${a.name}'` + (params.length ? ` (it takes: ${params.map(x => x.name).join(", ")})` : " (it takes none)"), s.line);
          const at = inferExpr(a.value, env);
          if (!isCompatible(prm.type, at)) throw new IbrionError(`Parameter '${a.name}' of '${s.screen}' expects ${prm.type}, got ${at}`, s.line);
        }
        for (const prm of params) {
          if (!given.some(a => a.name === prm.name)) throw new IbrionError(`Screen '${s.screen}' needs '${prm.name}'. Write: go ${s.target}(${prm.name}: ...)`, s.line);
        }
        break;
      }
      case "platform": checkBlock(s.body, newEnv(env), expectedReturnType); break;
      case "update":
      case "delete": {
        const table = getTable(s.table, s.line);
        const fe = newEnv(env);
        for (const f of table.fields) fe.vars.set(f.name, { type: f.type, fixed: false });
        inferExpr(s.where, fe);
        if (s.kind === "update") {
          for (const pr of s.values.pairs) {
            const f = table.fields.find(x => x.name === pr.key);
            if (!f) throw new IbrionError(`Table '${s.table}' has no field '${pr.key}'`, s.line);
            if (pr.key === "id") throw new IbrionError("The id of a row cannot be changed", s.line);
            const vt = inferExpr(pr.val, fe);
            if (!isCompatible(f.type, vt)) throw new IbrionError(`Field '${pr.key}' of '${s.table}' expects ${f.type}, got ${vt}`, s.line);
          }
        }
        break;
      }
      case "back":
        if (!insideScreen(env)) throw new IbrionError("'back' can only be used inside a screen", s.line);
        break;
      case "import": {
        if (env.vars.has(s.alias)) throw new IbrionError(`'${s.alias}' is already declared, cannot import a module with that name.`, s.line);
        if (!s.module) throw new IbrionError(`Cannot load '${s.parts.join(".")}' here. Imports are loaded when you run a file: node ibrion.js file.box`, s.line);
        const modEnv = typecheck(s.module.stmts, warnings, true);
        const exp = { funcs: new Map(), vars: new Map(), privateNames: new Set() };
        for (const m of s.module.stmts) {
          if ((m.kind === "fn" || m.kind === "declare") && !m.shared) exp.privateNames.add(m.name);
          if (!m.shared) continue;
          if (m.kind === "fn") exp.funcs.set(m.name, m);
          else if (m.kind === "declare") exp.vars.set(m.name, modEnv.vars.get(m.name));
        }
        env.vars.set(s.alias, { type: "module", fixed: true, exports: exp, name: s.alias });
        break;
      }
      case "declare": {
        const valType = inferExpr(s.value, env);
        const existing = lookupVar(env, s.name);
        if (s.explicit && env.vars.has(s.name)) {
          throw new IbrionError(`'${s.name}' is already declared. Remove 'let' to change it.`, s.line);
        }
        if (existing && !s.explicit) {
          if (existing.fixed) throw new IbrionError(`'${s.name}' is fixed (marked with '!') and cannot change.`, s.line);
          if (s.fixed) throw new IbrionError(`'${s.name}' is already declared. You cannot re-declare it with '!'.`, s.line);
          if (!isCompatible(existing.type, valType)) {
            throw new IbrionError(`Type mismatch: '${s.name}' is ${existing.type}, cannot assign ${valType}.`, s.line);
          }
          return;
        }
        const varType = s.declaredType || (valType === "none" ? "any" : valType) || "any"; // starting as none leaves the type open
        if (s.declaredType && !isCompatible(s.declaredType, valType)) {
          throw new IbrionError(`Type mismatch: expected ${s.declaredType} for '${s.name}', got ${valType}.`, s.line);
        }
        if (strict && !s.declaredType) throw new IbrionError(`This file is 'strict', so '${s.name}' needs a type. Write: ${s.name}: ${valType && valType !== "any" ? valType : "number"} = ...`, s.line);
        env.vars.set(s.name, { type: varType, fixed: s.fixed });
        break;
      }
      case "print":
      case "exprStmt":
        if (s.kind === "exprStmt" && s.value.kind === "binary" && ["==", "!=", "<", ">", "<=", ">="].includes(s.value.op)) {
          const nm = s.value.left.kind === "variable" ? s.value.left.name : "x";
          throw new IbrionError(`A comparison cannot stand alone as a statement. Did you mean '${nm}! = ...' (a fixed value) or '${nm} = ...' (change it)? A comparison like '${nm} ${s.value.op} ...' belongs inside 'if' or 'while'.`, s.line);
        }
        inferExpr(s.value, env);
        break;
      case "break":
      case "continue":
        if (!insideLoop(env)) throw new IbrionError(`'${s.kind}' can only be used inside a loop`, s.line);
        break;
      case "fail": {
        const ft = inferExpr(s.value, env);
        if (!isCompatible("text", ft)) throw new IbrionError(`'fail' needs a text message, got ${ft}`, s.line);
        break;
      }
      case "setField": {
        // find the variable at the start of  a.b[0].c = ...  and refuse to change a fixed one
        let root = s.target;
        while (root.kind === "member" || root.kind === "index") root = root.object;
        if (root.kind === "variable") {
          const rv = lookupVar(env, root.name);
          if (rv && rv.fixed) throw new IbrionError(`'${root.name}' is fixed (marked with '!'), so its contents cannot change either.`, s.line);
        }
        const objT = inferExpr(s.target.object, env);
        const valT = inferExpr(s.value, env);
        if (s.target.kind === "member") {
          if (s.target.prop === "length") throw new IbrionError("'.length' cannot be changed", s.line);
          if (!isCompatible("map", objT)) throw new IbrionError(`Cannot change '.${s.target.prop}' of ${objT}. Only a map has named fields you can change.`, s.line);
        } else {
          const idxT = inferExpr(s.target.index, env);
          if (objT === "text") throw new IbrionError("Text cannot be changed by position. Build a new text instead.", s.line);
          if (objT === "map") {
            if (!isCompatible("text", idxT)) throw new IbrionError(`A map key must be text, got ${idxT}.`, s.line);
          } else {
            if (!isCompatible("list", objT)) throw new IbrionError(`Cannot change a position of ${objT}. Only a list or a map can be changed with [ ].`, s.line);
            if (objT !== "any" && !isCompatible("number", idxT)) throw new IbrionError(`A list position must be a number, got ${idxT}.`, s.line);
          }
        }
        break;
      }
      case "if": {
        inferExpr(s.cond, env);
        checkBlock(s.then, newEnv(env), expectedReturnType);
        for (const el of s.elifs) { inferExpr(el.cond, env); checkBlock(el.body, newEnv(env), expectedReturnType); }
        if (s.elseBody) checkBlock(s.elseBody, newEnv(env), expectedReturnType);
        break;
      }
      case "while": {
        inferExpr(s.cond, env);
        const wEnv = newEnv(env); wEnv.inLoop = true;
        checkBlock(s.body, wEnv, expectedReturnType);
        break;
      }
      case "forRange": {
        if (s.step && !isCompatible("number", inferExpr(s.step, env))) throw new IbrionError("'step' needs a number", s.line);
        const startT = inferExpr(s.start, env), endT = inferExpr(s.end, env);
        if (!isCompatible("number", startT) || !isCompatible("number", endT)) {
          throw new IbrionError("Range bounds must be numbers.", s.line);
        }
        const loopEnv = newEnv(env);
        loopEnv.inLoop = true;
        loopEnv.vars.set(s.varName, { type: "number", fixed: false });
        checkBlock(s.body, loopEnv, expectedReturnType);
        break;
      }
      case "forIn": {
        const iterT = inferExpr(s.iterable, env);
        const okTypes = s.indexName ? ["list", "text", "map"] : ["list", "text"];
        if (!okTypes.some(t => isCompatible(t, iterT))) throw new IbrionError(`Cannot loop over '${iterT}'; expected ${s.indexName ? "a list, text or map" : "a list or text"}.`, s.line);
        const loopEnv = newEnv(env);
        loopEnv.inLoop = true;
        loopEnv.vars.set(s.varName, { type: "any", fixed: false });
        if (s.indexName) loopEnv.vars.set(s.indexName, { type: "any", fixed: false });
        checkBlock(s.body, loopEnv, expectedReturnType);
        break;
      }
      case "fn": {
        if (env.funcs.has(s.name) && env.funcs.get(s.name) !== s) throw new IbrionError(`Function '${s.name}' is already declared. Use a different name.`, s.line);
        env.funcs.set(s.name, s);
        const fnEnv = newEnv(env);
        fnEnv.isFn = true;
        if (strict) {
          for (const p of s.params) if (!p.type) throw new IbrionError(`This file is 'strict', so parameter '${p.name}' of '${s.name}' needs a type. Write: ${p.name}: number`, s.line);
          if (!s.returnType) throw new IbrionError(`This file is 'strict', so '${s.name}' needs a return type. Write: fn ${s.name}(...) -> number (or -> none)`, s.line);
        }
        for (const p of s.params) {
          if (p.default) { // a default may use the inputs written before it: fn area(w, h = w)
            const dt = inferExpr(p.default, fnEnv);
            if (!isCompatible(p.type, dt)) throw new IbrionError(`The default value of '${p.name}' in '${s.name}' should be ${p.type}, got ${dt}`, s.line);
          }
          fnEnv.vars.set(p.name, { type: p.type || "any", fixed: false });
        }
        checkBlock(s.body, fnEnv, s.returnType);
        if (s.returnType && !["none", "any"].includes(s.returnType) && !alwaysReturns(s.body)) {
          throw new IbrionError(`Function '${s.name}' says it returns ${s.returnType}, but not every path returns a value. Add a return at the end.`, s.line);
        }
        break;
      }
      case "return": {
        const retType = s.value ? inferExpr(s.value, env) : "none";
        if (expectedReturnType && !isCompatible(expectedReturnType, retType)) {
          throw new IbrionError(`Return type mismatch: expected ${expectedReturnType}, got ${retType}.`, s.line);
        }
        break;
      }
    }
  }

  function inferExpr(node, env) {
    switch (node.kind) {
      case "inputCall":
        if (insideFlag(env, "inScreen") || insideFlag(env, "inHandler")) throw new IbrionError("On a screen use an input box:  input name placeholder \"...\"   ( input(\"...\") is for terminal programs )", node.line);
        if (node.question) inferExpr(node.question, env);
        return "text";
      case "literal":
        if (typeof node.value === "number") return "number";
        if (typeof node.value === "boolean") return "bool";
        return "none";
      case "string":
        for (const p of node.parts) {
          if (p.kind === "expr") {
            const subAst = parse(tokenize(p.value + "\n", p.line || node.line, { words: p.words }));
            if (subAst.length !== 1 || subAst[0].kind !== "exprStmt") {
              throw new IbrionError(`Invalid expression inside '{...}': ${p.value}`, p.line || node.line);
            }
            inferExpr(subAst[0].value, env);
          }
        }
        return "text";
      case "device": {
        if (!insideFlag(env, "inHandler")) throw new IbrionError(`'${node.device}.${node.action}()' can only be used inside a button's 'on tap' block for now`, node.line);
        return "any"; // a photo (text) or a place { lat, lng }; none if the person said no
      }
      case "send": if (node.op) { node.args.forEach((a) => inferExpr(a, env)); return node.op === "callStatus" || node.op === "myId" || node.op === "caller" || node.op === "mesh_messages" || node.op === "mesh_peers" ? "text" : "any"; }
        inferExpr(node.room, env); inferExpr(node.data, env); return "any";
      case "permission": {
        if (!DEVICES.includes(node.device)) throw new IbrionError(`Unknown device feature '${node.device}'. Use one of: ${DEVICES.join(", ")}`, node.line);
        if (!insideFlag(env, "inHandler")) throw new IbrionError(`'request ${node.device}' can only be used inside a button's 'on tap' block for now`, node.line);
        return "bool";
      }
      case "get": {
        if (!terminalRequests && !insideFlag(env, "inHandler")) throw new IbrionError("'get' can only be used inside a button's 'on tap' block for now", node.line);
        if (node.cloud) {
          node.args.forEach((a) => inferExpr(a, env));
          if (!insideFlag(env, "inTry")) warnings.push(`[Line ${node.line}] This request can fail (weak or no connection). Wrap it in: try { ... } catch e { ... }`);
          return "any";
        }
        const ut = inferExpr(node.url, env);
        if (!isCompatible("text", ut)) throw new IbrionError(`'${node.body ? "post" : "get"}' needs a text address, got ${ut}`, node.line);
        if (node.body) inferExpr(node.body, env);
        if (!insideFlag(env, "inTry")) warnings.push(`[Line ${node.line}] This request can fail (weak or no connection). Wrap it in: try { ... } catch e { ... }`);
        return "any";
      }
      case "find": {
        const table = getTable(node.table, node.line);
        if (node.where) {
          const fe = newEnv(env);
          for (const f of table.fields) fe.vars.set(f.name, { type: f.type, fixed: false });
          inferExpr(node.where, fe);
        }
        if (node.orderBy && node.orderBy !== "id" && !table.fields.some(f => f.name === node.orderBy)) {
          throw new IbrionError(`Table '${node.table}' has no field '${node.orderBy}' to order by`, node.line);
        }
        return "list";
      }
      case "list": node.items.forEach(it => inferExpr(it, env)); return "list";
      case "map": node.pairs.forEach(p => inferExpr(p.val, env)); return "map";
      case "variable": {
        const v = lookupVar(env, node.name);
        if (!v && !lookupFunc(env, node.name)) {
          if (node.inCalc && Object.prototype.hasOwnProperty.call(CALC_CONSTANTS, node.name)) return "number";   // pi, e, tau, phi
          if (BUILTINS[node.name]) return "fn";
          if (allFnNames.has(node.name)) return "fn"; // a function used as a value above where it is written
          const names = new Set(Object.keys(BUILTINS));
          for (let e = env; e; e = e.parent) { e.vars.forEach((_, k) => names.add(k)); e.funcs.forEach((_, k) => names.add(k)); }
          const guess = closestName(node.name, names);
          throw new IbrionError(`Unknown variable '${node.name}'.` + (guess ? ` Did you mean '${guess}'?` : ""), node.line);
        }
        return v ? v.type : "fn";
      }
      case "neg": {
        const t = inferExpr(node.value, env);
        if (!isCompatible("number", t)) throw new IbrionError(`Cannot negate '${t}'`, node.line);
        return "number";
      }
      case "not": inferExpr(node.value, env); return "bool";
      case "ifValue": {
        inferExpr(node.cond, env);
        const a = inferExpr(node.thenValue, env), b = inferExpr(node.elseValue, env);
        return a === b ? a : "any";
      }
      case "logic": inferExpr(node.left, env); inferExpr(node.right, env); return "bool";
      case "binary": {
        const l = inferExpr(node.left, env), r = inferExpr(node.right, env);
        if (["-", "*", "/", "%", "**"].includes(node.op)) {
          if (!isCompatible("number", l) || !isCompatible("number", r)) {
            throw new IbrionError(`Operator '${node.op}' requires numbers, got '${l}' and '${r}'`, node.line);
          }
          return "number";
        }
        if (node.op === "+") {
          if (l === "text" || r === "text") return "text";
          if (l === "number" && r === "number") return "number";
          if (l === "list" && r === "list") return "list";
          if (l === "any" || r === "any") return "any";
          throw new IbrionError(`Cannot add '${l}' and '${r}'`, node.line);
        }
        return "bool";
      }
      case "member": {
        if (node.object.kind === "variable") {
          const mv = lookupVar(env, node.object.name);
          if (mv && mv.type === "module") {
            if (mv.exports.vars.has(node.prop)) return mv.exports.vars.get(node.prop).type;
            if (mv.exports.funcs.has(node.prop)) return "fn";
            if (mv.exports.privateNames.has(node.prop)) throw new IbrionError(`'${node.prop}' in module '${mv.name}' is private`, node.line);
            throw new IbrionError(`Module '${mv.name}' does not share '${node.prop}'`, node.line);
          }
        }
        inferExpr(node.object, env);
        return node.prop === "length" ? "number" : "any";
      }
      case "index":
        inferExpr(node.object, env); inferExpr(node.index, env);
        return "any";
      case "call": {
        if (node.callee.kind === "member" && node.callee.prop === "add") {
          const objT = inferExpr(node.callee.object, env);
          if (!isCompatible("list", objT)) throw new IbrionError("'.add()' can only be used on a list", node.line);
          if (node.args.length !== 1) throw new IbrionError("'.add()' expects 1 argument", node.line);
          inferExpr(node.args[0], env);
          return "none";
        }
        if (node.callee.kind === "member" && node.callee.prop === "insert") {
          const objT = inferExpr(node.callee.object, env);
          if (!isCompatible("list", objT)) throw new IbrionError("'.insert()' can only be used on a list", node.line);
          if (node.args.length !== 2) throw new IbrionError("'.insert()' expects 2 arguments: the position and the value", node.line);
          const pt = inferExpr(node.args[0], env);
          if (!isCompatible("number", pt)) throw new IbrionError(`'.insert()' needs a number position, got ${pt}`, node.line);
          inferExpr(node.args[1], env);
          return "none";
        }
        if (node.callee.kind === "member" && node.callee.prop === "remove") {
          const objT = inferExpr(node.callee.object, env);
          if (!isCompatible("list", objT) && !isCompatible("map", objT)) throw new IbrionError("'.remove()' can only be used on a list or a map", node.line);
          if (node.args.length !== 1) throw new IbrionError("'.remove()' expects 1 argument: the position (list) or the key (map)", node.line);
          const pt = inferExpr(node.args[0], env);
          const want = objT === "map" ? "text" : objT === "list" ? "number" : null; // an untyped value may be either
          if (want && !isCompatible(want, pt)) throw new IbrionError(`'.remove()' needs a ${want} ${want === "text" ? "key" : "position"}, got ${pt}`, node.line);
          return "any";
        }
        if (node.callee.kind === "variable" && BUILTINS[node.callee.name] && !lookupFunc(env, node.callee.name) && !lookupVar(env, node.callee.name)) {
          const b = BUILTINS[node.callee.name];
          const lo = b.minArgs === undefined ? b.args : b.minArgs;
          if (node.args.length < lo || node.args.length > b.args) {
            throw new IbrionError(`'${node.callee.name}' expects ${lo === b.args ? b.args : lo + " to " + b.args} argument(s), got ${node.args.length}`, node.line);
          }
          const at = node.args.map(a => inferExpr(a, env));
          if (b.types) {
            at.forEach((t, i) => {
              if (!isCompatible(b.types[i], t)) throw new IbrionError(`'${node.callee.name}' needs ${b.types[i] === "text" ? "text" : "a " + b.types[i]} here, got ${t}`, node.line);
            });
          }
          if (node.callee.name === "len" && !["list", "text", "map", "any"].includes(at[0])) throw new IbrionError(`'len' needs a list, text or map, got ${at[0]}`, node.line);
          if (node.callee.name === "number" && !["text", "number", "any"].includes(at[0])) throw new IbrionError(`'number' turns text into a number, got ${at[0]}`, node.line);
          return b.ret;
        }
        if (node.callee.kind === "member" && node.callee.object.kind === "variable") {
          const mv = lookupVar(env, node.callee.object.name);
          if (mv && mv.type === "module") {
            const prop = node.callee.prop;
            const fn = mv.exports.funcs.get(prop);
            if (!fn) {
              if (mv.exports.vars.has(prop)) throw new IbrionError(`'${mv.name}.${prop}' is a value, not a function`, node.line);
              if (mv.exports.privateNames.has(prop)) throw new IbrionError(`'${prop}' in module '${mv.name}' is private`, node.callee.line);
              throw new IbrionError(`Module '${mv.name}' does not share '${prop}'`, node.callee.line);
            }
            const required = fn.params.filter(q => !q.default).length;
            if (node.args.length < required || node.args.length > fn.params.length) {
              throw new IbrionError(`Function '${fn.name}' expects ${required === fn.params.length ? required : required + " to " + fn.params.length} argument(s), got ${node.args.length}`, node.line);
            }
            node.args.forEach((arg, idx) => {
              const argType = inferExpr(arg, env);
              const exp = fn.params[idx].type;
              if (!isCompatible(exp, argType)) {
                throw new IbrionError(`Argument '${fn.params[idx].name}' of '${fn.name}' expects ${exp}, got ${argType}`, node.line);
              }
            });
            return fn.returnType || "any";
          }
        }
        if (node.callee.kind === "variable") {
          const fn = lookupFunc(env, node.callee.name);
          if (fn) {
            const required = fn.params.filter(q => !q.default).length;
            if (node.args.length < required || node.args.length > fn.params.length) {
              throw new IbrionError(`Function '${fn.name}' expects ${required === fn.params.length ? required : required + " to " + fn.params.length} argument(s), got ${node.args.length}`, node.line);
            }
            node.args.forEach((arg, idx) => {
              const argType = inferExpr(arg, env);
              const exp = fn.params[idx].type;
              if (!isCompatible(exp, argType)) {
                throw new IbrionError(`Argument '${fn.params[idx].name}' of '${fn.name}' expects ${exp}, got ${argType}`, node.line);
              }
            });
            return fn.returnType || "any";
          }
        }
        if (node.callee.kind === "variable" && !lookupVar(env, node.callee.name) && !lookupFunc(env, node.callee.name) && !BUILTINS[node.callee.name] && !allFnNames.has(node.callee.name)) {
          // calling something that was never defined: say so before the program runs
          const names = new Set(Object.keys(BUILTINS));
          allFnNames.forEach(n => names.add(n));
          for (let e = env; e; e = e.parent) { e.vars.forEach((_, k) => names.add(k)); e.funcs.forEach((_, k) => names.add(k)); }
          const guess = closestName(node.callee.name, names);
          throw new IbrionError(`Unknown function '${node.callee.name}'.` + (guess ? ` Did you mean '${guess}'?` : ""), node.line);
        }
        node.args.forEach(a => inferExpr(a, env));
        return "any";
      }
      default: return "any";
    }
  }

  checkBlock(statements, globalEnv);
  return globalEnv;
}

// ============================================================
// 4. M1: TREE-WALK INTERPRETER (Runs Terminal Scripts)
// ============================================================
// Reads one line typed in the terminal (Node only; the playground passes its own input function)
function readLineSync() {
  const buf = Buffer.alloc(1);
  const bytes = [];   // decoded together, so letters such as ẹ and ọ stay whole
  while (true) {
    let n = 0;
    try { n = fs.readSync(0, buf, 0, 1); } catch (e) { if (e.code === "EAGAIN") continue; if (e.code === "EOF") break; throw e; }
    if (n === 0) { if (!bytes.length) return null; break; }
    if (buf[0] === 10) break;
    if (buf[0] !== 13) bytes.push(buf[0]);
  }
  return Buffer.from(bytes).toString("utf8");
}
function defaultInput(question) {
  process.stdout.write(question + " ");
  return readLineSync();
}

function headsUpText(o, i, line) {
  const size = o.length;
  const what = typeof o === "string" ? "text" : "list";
  const unit = what === "text" ? "letter(s)" : "item(s)";
  const has = size === 0 ? `your ${what} is empty` : `your ${what} has ${size} ${unit}`;
  return `Heads up (line ${line}): ${has}, so there's nothing at position ${i}. Positions start at 0.`;
}

function run(statements, outputFn = console.log, inputFn = defaultInput) {
  const notedLines = new Set(); // one gentle note per line, so a loop does not flood the screen
  const globalScope = { vars: new Map(), fixed: new Set(), parent: null };
  const MODULE = Symbol("boxmodule");
  const PRIVATE = Symbol("boxprivate");
  for (const a of findAskNodes(statements)) globalScope.vars.set(a.name, null);
  function convertAnswer(type, raw, line) {
    if (raw === null || raw === undefined) return null;
    const text = String(raw);
    if (type === "number") {
      const n = Number(text.trim());
      if (text.trim() === "" || Number.isNaN(n)) throw new IbrionError(`'${text}' is not a number`, line);
      return n;
    }
    if (type === "bool") {
      const t = text.trim().toLowerCase();
      if (["yes", "y", "true", "1"].includes(t)) return true;
      if (["no", "n", "false", "0"].includes(t)) return false;
      throw new IbrionError(`'${text}' is not yes or no`, line);
    }
    return text;
  }
  const tables = new Map();
  for (const st of statements) if (st.kind === "table") tables.set(st.name, { fields: st.fields, rows: [], nextId: 1 });
  function typeName(v) {
    if (v === null || v === undefined) return "none";
    if (Array.isArray(v)) return "list";
    if (typeof v === "string") return "text";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number") return "number";
    return "map";
  }
  function saveRow(t, name, item, line) {
    if (typeName(item) !== "map") throw new IbrionError(`'save ${name}' needs a map or a list of maps, got ${typeName(item)}`, line);
    const row = {};
    for (const f of t.fields) {
      let v = item[f.name];
      if (v === undefined && f.name === "id" && f.type === "number") v = t.nextId;
      if (v === undefined) throw new IbrionError(`Missing field '${f.name}' for table '${name}'`, line);
      if (f.type !== "any" && typeName(v) !== f.type) throw new IbrionError(`Field '${f.name}' of '${name}' expects ${f.type}, got ${typeName(v)}`, line);
      row[f.name] = v;
    }
    if (typeof row.id === "number" && row.id >= t.nextId) t.nextId = row.id + 1;
    t.rows.push(row);
  }
  const moduleCache = new Map();
  function newScope(parent) { return { vars: new Map(), fixed: new Set(), parent }; }
  function lookup(scope, name) {
    let s = scope;
    while (s) { if (s.vars.has(name)) return s; s = s.parent; }
    return null;
  }
  function getVar(scope, name, line) {
    const s = lookup(scope, name);
    if (!s) throw new IbrionError(`Unknown variable '${name}'`, line);
    return s.vars.get(name);
  }
  function declareVar(scope, name, value, fixed, explicitLet, line) {
    if (explicitLet && scope.vars.has(name)) {
      throw new IbrionError(`'${name}' is already declared. Remove 'let' to change it.`, line);
    }
    if (scope.vars.has(name) && scope.fixed.has(name)) {
      throw new IbrionError(`'${name}' is fixed and cannot change.`, line);
    }
    if (!explicitLet) {
      const existingScope = lookup(scope, name);
      if (existingScope) {
        if (existingScope.fixed.has(name)) throw new IbrionError(`'${name}' is fixed and cannot change.`, line);
        if (fixed) throw new IbrionError(`'${name}' is already declared. Cannot re-declare with '!'.`, line);
        existingScope.vars.set(name, value);
        return;
      }
    }
    scope.vars.set(name, value);
    if (fixed) scope.fixed.add(name);
  }

  function execBlock(stmts, scope) {
    // functions can be used above the place where they are written (like in a web build)
    for (const s of stmts) if (s.kind === "fn") scope.vars.set(s.name, { kind: "function", node: s, closure: scope });
    for (const s of stmts) {
      const result = execStatement(s, scope);
      if (result && (result.kind === "return" || result.kind === "break" || result.kind === "continue")) return result;
    }
    return null;
  }

  function execStatement(s, scope) {
    switch (s.kind) {
      case "app":
      case "screen":
      case "routes":
      case "tabs":
      case "bare":
      case "sound": // there is no sound in a terminal
        return null;
      case "try": {
        let result = null, pending = null;
        try {
          result = execBlock(s.body, newScope(scope));
        } catch (err) {
          if (!(err instanceof IbrionError) || !s.catchBody) pending = err; // without a catch block the error goes on after finally
          else {
            try {
              const catchScope = newScope(scope);
              if (s.errName) catchScope.vars.set(s.errName, err.detail);
              result = execBlock(s.catchBody, catchScope);
            } catch (err2) { pending = err2; }
          }
        }
        if (s.finallyBody) {
          const fin = execBlock(s.finallyBody, newScope(scope)); // finally runs no matter what
          if (fin) return fin;
        }
        if (pending) throw pending;
        return result;
      }
      case "notify":
        outputFn("[notification] " + toDisplay(evalExpr(s.value, scope)));
        return null;
      case "ask": {
        const question = s.question ? toDisplay(evalExpr(s.question, scope)) : `Enter ${s.name}:`;
        let raw = inputFn(question, { hidden: s.hidden, mode: s.mode, required: !!s.required });
        if (s.required) {
          while (raw !== null && raw !== undefined && String(raw).trim() === "") {
            outputFn(`'${s.name}' is required. Please answer.`);
            raw = inputFn(question, { hidden: s.hidden, mode: s.mode, required: true });
          }
          if (raw === null || raw === undefined) throw new IbrionError(`'${s.name}' is required, but no answer was given`, s.line);
        }
        globalScope.vars.set(s.name, convertAnswer(s.type, raw, s.line));
        return null;
      }
      case "toast":
        outputFn("[toast] " + toDisplay(evalExpr(s.value, scope)));
        return null;
      case "platform": return null; // web / android / ios blocks only run in those builds
      case "update":
      case "delete": {
        const t = tables.get(s.table);
        if (!t) throw new IbrionError(`Unknown table '${s.table}'`, s.line);
        const keep = [];
        for (const row of t.rows) {
          const rowScope = newScope(scope);
          for (const f of t.fields) rowScope.vars.set(f.name, row[f.name]);
          const hit = truthy(evalExpr(s.where, rowScope));
          if (s.kind === "delete") { if (!hit) keep.push(row); continue; }
          if (!hit) continue;
          const nv = {};
          for (const pr of s.values.pairs) {
            const v = evalExpr(pr.val, rowScope);
            const f = t.fields.find(x => x.name === pr.key);
            if (f.type !== "any" && typeName(v) !== f.type) throw new IbrionError(`Field '${pr.key}' of '${s.table}' expects ${f.type}, got ${typeName(v)}`, s.line);
            nv[pr.key] = v;
          }
          Object.assign(row, nv);
        }
        if (s.kind === "delete") t.rows = keep;
        return null;
      }
      case "break": return { kind: "break" };
      case "continue": return { kind: "continue" };
      case "fail": throw new IbrionError(toDisplay(evalExpr(s.value, scope)), s.line);
      case "strict": return null;
      case "table": return null;
      case "save": {
        const t = tables.get(s.table);
        if (!t) throw new IbrionError(`Unknown table '${s.table}'`, s.line);
        const value = evalExpr(s.value, scope);
        for (const item of (Array.isArray(value) ? value : [value])) saveRow(t, s.table, item, s.line);
        return null;
      }
      case "go":
      case "back":
        throw new IbrionError(`'${s.kind}' can only be used inside a screen`, s.line);
      case "import": {
        let exportsObj = moduleCache.get(s.module.path);
        if (!exportsObj) {
          const modScope = { vars: new Map(), fixed: new Set(), parent: null };
          execBlock(s.module.stmts, modScope);
          exportsObj = { [MODULE]: s.alias, [PRIVATE]: new Set() };
          for (const m of s.module.stmts) {
            if (m.kind !== "fn" && m.kind !== "declare") continue;
            if (m.shared) exportsObj[m.name] = modScope.vars.get(m.name);
            else exportsObj[PRIVATE].add(m.name);
          }
          moduleCache.set(s.module.path, exportsObj);
        }
        scope.vars.set(s.alias, exportsObj);
        return null;
      }
      case "declare":
        declareVar(scope, s.name, evalExpr(s.value, scope), s.fixed, s.explicit, s.line);
        return null;
      case "print":
        outputFn(toDisplay(evalExpr(s.value, scope)));
        return null;
      case "exprStmt":
        evalExpr(s.value, scope);
        return null;
      case "needs":
        return null;
      case "setField": {
        const obj = evalExpr(s.target.object, scope);
        const val = evalExpr(s.value, scope);
        if (s.target.kind === "member") {
          if (obj === null || obj === undefined) throw new IbrionError(`Cannot change '.${s.target.prop}' of none`, s.line);
          if (typeof obj !== "object" || Array.isArray(obj) || obj[MODULE] !== undefined) throw new IbrionError(`Cannot change '.${s.target.prop}' here, it is not a map`, s.line);
          obj[s.target.prop] = val;
        } else {
          const idx = evalExpr(s.target.index, scope);
          if (obj !== null && typeof obj === "object" && !Array.isArray(obj) && obj.kind !== "function" && obj[MODULE] === undefined) {
            if (typeof idx !== "string") throw new IbrionError(`A map key must be text, got ${typeName(idx)}`, s.line);
            obj[idx] = val;
            return null;
          }
          if (!Array.isArray(obj)) throw new IbrionError("Only a list or a map can be changed with [ ]", s.line);
          if (!Number.isInteger(idx) || idx < 0 || idx >= obj.length) throw new IbrionError(`Position ${idx} is outside the list (it has ${obj.length} item(s), positions 0 to ${obj.length - 1})`, s.line);
          obj[idx] = val;
        }
        return null;
      }
      case "if": {
        if (truthy(evalExpr(s.cond, scope))) return execBlock(s.then, newScope(scope));
        for (const e of s.elifs) {
          if (truthy(evalExpr(e.cond, scope))) return execBlock(e.body, newScope(scope));
        }
        if (s.elseBody) return execBlock(s.elseBody, newScope(scope));
        return null;
      }
      case "while":
        while (truthy(evalExpr(s.cond, scope))) {
          const r = execBlock(s.body, newScope(scope));
          if (r) { if (r.kind === "break") break; if (r.kind === "continue") continue; return r; }
        }
        return null;
      case "forRange": {
        const size = s.step ? Math.abs(evalExpr(s.step, scope)) || 1 : 1;
        const start = evalExpr(s.start, scope), end = evalExpr(s.end, scope);
        if (typeof start !== "number" || typeof end !== "number" || Number.isNaN(start) || Number.isNaN(end)) {
          throw new IbrionError("Range bounds must be valid numbers", s.line);
        }
        const step = start <= end ? size : -size;
        for (let v = start; step > 0 ? v <= end : v >= end; v += step) {
          const loopScope = newScope(scope);
          loopScope.vars.set(s.varName, v);
          const r = execBlock(s.body, loopScope);
          if (r) { if (r.kind === "break") break; if (r.kind === "continue") continue; return r; }
        }
        return null;
      }
      case "forIn": {
        const iterable = evalExpr(s.iterable, scope);
        // [FIXED] Guard against non-iterable values in `for .. in`
        const isMap = iterable !== null && typeof iterable === "object" && !Array.isArray(iterable) && iterable.kind !== "function";
        if (!Array.isArray(iterable) && typeof iterable !== "string" && !(s.indexName && isMap)) {
          throw new IbrionError(s.indexName ? "Can only loop with 'for a, b in' over a list, text or map" : "Can only loop with 'for .. in' over a list or text", s.line);
        }
        const pairs = s.indexName
          ? (isMap ? Object.entries(iterable) : Array.from(iterable).map((x, i) => [i, x]))
          : Array.from(iterable).map(x => [null, x]);
        for (const [k, v] of pairs) {
          const loopScope = newScope(scope);
          loopScope.vars.set(s.varName, v);
          if (s.indexName) loopScope.vars.set(s.indexName, k);
          const r = execBlock(s.body, loopScope);
          if (r) { if (r.kind === "break") break; if (r.kind === "continue") continue; return r; }
        }
        return null;
      }
      case "fn":
        scope.vars.set(s.name, { kind: "function", node: s, closure: scope });
        return null;
      case "return":
        return { kind: "return", value: s.value ? evalExpr(s.value, scope) : null };
    }
  }

  function truthy(v) { return v !== false && v !== null && v !== undefined; }

  function evalExpr(node, scope) {
    switch (node.kind) {
      case "inputCall": {
        const q = node.question ? toDisplay(evalExpr(node.question, scope)) : "";
        const raw = inputFn(q, { hidden: false, mode: "input", required: false });
        return raw === null || raw === undefined ? "" : String(raw);
      }
      case "literal": return node.value;
      case "string": {
        let out = "";
        for (const p of node.parts) {
          // [FIXED] Pass `p.line || node.line` so interpolation errors point to the right line
          if (p.kind === "text") out += p.value;
          else out += toDisplay(evalExprFromSource(p.value, scope, p.line || node.line, p.words));
        }
        return out;
      }
      case "variable":
        if (node.inCalc && !lookup(scope, node.name) && Object.prototype.hasOwnProperty.call(CALC_CONSTANTS, node.name)) return CALC_CONSTANTS[node.name];
        return getVar(scope, node.name, node.line);
      case "neg": {
        const v = evalExpr(node.value, scope);
        if (typeof v !== "number") throw new IbrionError(`Cannot negate '${typeName(v)}'`, node.line);
        return -v;
      }
      case "not": return !truthy(evalExpr(node.value, scope));
      case "logic": {
        const l = evalExpr(node.left, scope);
        if (node.op === "and") return truthy(l) ? evalExpr(node.right, scope) : l;
        return truthy(l) ? l : evalExpr(node.right, scope);
      }
      case "binary": {
        const a = evalExpr(node.left, scope), b = evalExpr(node.right, scope);
        switch (node.op) {
          case "+":
            if (typeof a === "string" || typeof b === "string") return toDisplay(a) + toDisplay(b);
            if (Array.isArray(a) && Array.isArray(b)) return a.concat(b); // [1] + [2] is [1, 2]
            if (typeof a !== "number" || typeof b !== "number") throw new IbrionError(`Cannot add '${typeName(a)}' and '${typeName(b)}'`, node.line);
            return a + b;
          case "**": {
            if (typeof a !== "number" || typeof b !== "number") throw new IbrionError(`Operator '**' requires numbers, got '${typeName(a)}' and '${typeName(b)}'`, node.line);
            const pw = Math.pow(a, b);
            if (Number.isNaN(pw)) throw new IbrionError("That power has no real answer", node.line);
            return pw;
          }
          case "-": case "*": case "/": case "%":
            if (typeof a !== "number" || typeof b !== "number") throw new IbrionError(`Operator '${node.op}' requires numbers, got '${typeName(a)}' and '${typeName(b)}'`, node.line);
            if ((node.op === "/" || node.op === "%") && b === 0) throw new IbrionError("Cannot divide by zero", node.line);
            return node.op === "-" ? a - b : node.op === "*" ? a * b : node.op === "/" ? a / b : a % b;
          case "==": return __deepEq(a, b);
          case "!=": return !__deepEq(a, b);
          case "<": return a < b;
          case ">": return a > b;
          case "<=": return a <= b;
          case ">=": return a >= b;
        }
        break;
      }
      case "permission": throw new IbrionError(`'request ${node.device}' needs a phone or a browser, it does not work in terminal programs`, node.line);
      case "device": throw new IbrionError(`'${node.device}.${node.action}()' needs a phone or a browser, it does not work in terminal programs`, node.line);
      case "send":
        if (node.op === "myId") return terminalUser.uid;
        throw new IbrionError("live rooms, calls, mesh and notifications need a web or Android screen", node.line);
      case "get":
        return terminalRequest(node.cloud
          ? { cloud: node.cloud, base: node.address, key: node.key, args: node.args.map((a) => evalExpr(a, scope)) }
          : { url: evalExpr(node.url, scope), body: node.body ? evalExpr(node.body, scope) : undefined });
      case "find": {
        const t = tables.get(node.table);
        if (!t) throw new IbrionError(`Unknown table '${node.table}'`, node.line);
        const found = [];
        for (const row of t.rows) {
          if (node.where) {
            const rowScope = newScope(scope);
            for (const f of t.fields) rowScope.vars.set(f.name, row[f.name]);
            if (!truthy(evalExpr(node.where, rowScope))) continue;
          }
          found.push({ ...row });
        }
        if (node.orderBy) {
          const by = node.orderBy;
          found.sort((x, y) => (node.desc ? -1 : 1) * __cmp(x[by], y[by]));
        }
        return found;
      }
      case "list": return node.items.map(it => evalExpr(it, scope));
      case "map": {
        const obj = {};
        for (const p of node.pairs) obj[p.key] = evalExpr(p.val, scope);
        return obj;
      }
      case "member": {
        const obj = evalExpr(node.object, scope);
        if (obj === null || obj === undefined) throw new IbrionError(`Cannot read '.${node.prop}' of none`, node.line);
        if (obj[MODULE] !== undefined && !(node.prop in obj)) {
          if (obj[PRIVATE] && obj[PRIVATE].has(node.prop)) throw new IbrionError(`'${node.prop}' in module '${obj[MODULE]}' is private`, node.line);
          throw new IbrionError(`Module '${obj[MODULE]}' does not share '${node.prop}'`, node.line);
        }
        if (node.prop === "length" && (Array.isArray(obj) || typeof obj === "string")) return obj.length;
        return obj[node.prop] !== undefined ? obj[node.prop] : null;
      }
      case "index": {
        const obj = evalExpr(node.object, scope);
        const idx = evalExpr(node.index, scope);
        if (Array.isArray(obj) || typeof obj === "string") {
          if (typeof idx !== "number") return null; // only numbers pick a position (so list["length"] is not a back door)
          if (Number.isInteger(idx) && (idx < 0 || idx >= obj.length) && !notedLines.has(node.line)) {
            notedLines.add(node.line);
            (outputFn === console.log ? console.error : outputFn)(headsUpText(obj, idx, node.line));
          }
          return obj[idx] !== undefined ? obj[idx] : null;
        }
        if (obj !== null && typeof obj === "object" && obj.kind !== "function" && obj[MODULE] === undefined) {
          if (typeof idx !== "string") return null; // a map is read with a text key: m["name"]
          return Object.prototype.hasOwnProperty.call(obj, idx) ? obj[idx] : null;
        }
        throw new IbrionError("Can only index into a list, text or map", node.line);
      }
      case "ifValue": return truthy(evalExpr(node.cond, scope)) ? evalExpr(node.thenValue, scope) : evalExpr(node.elseValue, scope);
      case "call": {
        if (node.callee.kind === "member" && node.callee.prop === "insert") {
          const arr = evalExpr(node.callee.object, scope);
          if (!Array.isArray(arr)) throw new IbrionError("'.insert()' can only be used on a list", node.line);
          const at = evalExpr(node.args[0], scope);
          if (!Number.isInteger(at) || at < 0 || at > arr.length) throw new IbrionError(`Position ${at} is outside the list (it has ${arr.length} item(s))`, node.line);
          arr.splice(at, 0, evalExpr(node.args[1], scope));
          return null;
        }
        if (node.callee.kind === "member" && node.callee.prop === "remove") {
          const arr = evalExpr(node.callee.object, scope);
          if (arr !== null && typeof arr === "object" && !Array.isArray(arr) && arr.kind !== "function" && arr[MODULE] === undefined) {
            const key = evalExpr(node.args[0], scope); // a map: remove by key, give back the old value
            if (typeof key !== "string") throw new IbrionError(`A map key must be text, got ${typeName(key)}`, node.line);
            if (!Object.prototype.hasOwnProperty.call(arr, key)) return null;
            const old = arr[key];
            delete arr[key];
            return old;
          }
          if (!Array.isArray(arr)) throw new IbrionError("'.remove()' can only be used on a list or a map", node.line);
          const at = evalExpr(node.args[0], scope);
          if (!Number.isInteger(at) || at < 0 || at >= arr.length) throw new IbrionError(`Position ${at} is outside the list (it has ${arr.length} item(s))`, node.line);
          return arr.splice(at, 1)[0];
        }
        if (node.callee.kind === "variable" && BUILTINS[node.callee.name] && !lookup(scope, node.callee.name)) {
          const bargs = node.args.map(a => evalExpr(a, scope));
          const v = bargs[0];
          if (node.callee.name === "len") {
            if (Array.isArray(v) || typeof v === "string") return v.length;
            if (v && typeof v === "object") return Object.keys(v).length;
            throw new IbrionError("'len' needs a list, text or map", node.line);
          }
          if (node.callee.name === "str") return toDisplay(v);
          if (node.callee.name === "number") {
            if (typeof v === "number") return v;
            if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
            throw new IbrionError(`Cannot turn ${toDisplay(v)} into a number`, node.line);
          }
          if (node.callee.name === "refresh") throw new IbrionError("'refresh()' only works inside an app screen", node.line);
          if (STD[node.callee.name]) {
            try {
              // the person's functions become plain JavaScript functions, so map / filter / reduce can call them
              const jsArgs = bargs.map(a => (a && typeof a === "object" && a.kind === "function") ? ((...xs) => callUser(a, xs)) : a);
              return STD[node.callee.name].fn.apply(null, jsArgs);
            } catch (e) {
              if (e instanceof IbrionError) throw e;
              throw new IbrionError(e.message, node.line);
            }
          }
        }
        if (node.callee.kind === "member" && node.callee.prop === "add") {
          const arr = evalExpr(node.callee.object, scope);
          if (!Array.isArray(arr)) throw new IbrionError("'.add()' can only be used on a list", node.line);
          arr.push(evalExpr(node.args[0], scope));
          return null;
        }
        const callee = evalExpr(node.callee, scope);
        const args = node.args.map(a => evalExpr(a, scope));
        if (!callee || typeof callee !== "object" || callee.kind !== "function") {
          throw new IbrionError("Attempted to call something that is not a function", node.line);
        }
        return callUser(callee, args);
      }
    }
  }

  // runs one of the person's functions; a missing input takes its default value (or none)
  function callUser(callee, args) {
    const fnScope = newScope(callee.closure);
    callee.node.params.forEach((p, i) => {
      let v = args[i];
      if (v === undefined) v = p.default ? evalExpr(p.default, fnScope) : null;
      fnScope.vars.set(p.name, v);
    });
    const r = execBlock(callee.node.body, fnScope);
    return r ? r.value : null;
  }

  function evalExprFromSource(exprSrc, scope, line, words) {
    const toks = tokenize(exprSrc + "\n", line, { words });
    const fakeParsed = parse(toks);
    if (fakeParsed.length === 1 && fakeParsed[0].kind === "exprStmt") return evalExpr(fakeParsed[0].value, scope);
    throw new IbrionError(`Invalid expression inside '{...}': ${exprSrc}`, line);
  }

  function toDisplay(v) { return __show(v); }

  try {
    execBlock(statements, globalScope);
  } catch (e) {
    // a function that calls itself forever would otherwise show a raw JavaScript error
    if (e instanceof RangeError) throw new IbrionError("Too many calls inside each other. Is a function calling itself forever?");
    throw e;
  }
}

// ============================================================
// 5. M3: REACTIVE WEB COMPILER (Compiles Screens to HTML)
// ============================================================
function compileToWeb(statements) {
  let appTitle = "Ibrion App";
  const sharedCode = [];
  const screens = [];
  let routesStmt = null;
  let needsStmt = null;
  const declaredScopes = [new Set()];
  const isWebVarDeclared = (name) => declaredScopes.some(s => s.has(name));
  // Imported files are part of the program too: gather them so their names, tables and questions are known
  const moduleList = [];
  (function gather(stmts) {
    for (const st of stmts) {
      if (st.kind === "import" && st.module && !moduleList.includes(st.module.stmts)) { moduleList.push(st.module.stmts); gather(st.module.stmts); }
    }
  })(statements);
  const everything = [statements, ...moduleList];
  const tableDefs = new Map();
  for (const st of everything.flat()) if (st.kind === "table") tableDefs.set(st.name, st);
  // names the program defines itself (these win over built-in functions like len)
  let manualNames = new Set(); // manual states of the screen being emitted: widgets show a snapshot taken at refresh()
  let listDepth = 0;           // > 0 while emitting the template of a 'list ... as item' widget
  const userNames = new Set([...findNodes(everything, "fn").map(f => f.name), ...findNodes(everything, "declare").map(d => d.name)]);
  // A function that asks, requests or fetches has to wait for the answer, so it becomes async, and so does
  // every function that calls it. Calls to them are awaited.
  const asyncFnNames = new Set();
  const calleeName = (c) => c.callee.kind === "variable" ? c.callee.name : c.callee.kind === "member" ? c.callee.prop : null;
  const allFns = findNodes(everything, "fn");
  for (let changed = true; changed;) {
    changed = false;
    for (const f of allFns) {
      if (asyncFnNames.has(f.name)) continue;
      const waits = findNodes(f.body, "ask").length || findNodes(f.body, "get").length || findNodes(f.body, "permission").length || findNodes(f.body, "device").length ||
        findNodes(f.body, "call").some(c => asyncFnNames.has(calleeName(c)));
      if (waits) { asyncFnNames.add(f.name); changed = true; }
    }
  }
  // collect / request values are program-wide variables (declared once, before anything runs)
  const askNames = new Map();
  for (const a of findAskNodes(everything)) { askNames.set(a.name, a.mode); declaredScopes[0].add(a.name); }
  const askGlobals = [...askNames].map(([n, mode]) =>
    `let ${n} = null;` + (mode === "request" ? ` __temp[${JSON.stringify("g:" + n)}] = function () { ${n} = null; };` : "")).join("\n");
  let inHandlerEmit = false; // true while writing a button's tap block (manual states show their live value there)
  // Where the code being written will run: "top" (the start of the file), "fn" (inside a function),
  // "handler" (a button tap) can wait for answers. "render" (drawing the screen) cannot.
  let asyncCtx = "render";
  let topAwaitCount = 0;
  function waitFor(code, what, line) {
    if (asyncCtx === "render") {
      throw new IbrionError(`'${what}' cannot be used where the screen is drawn (in a text, a button label, a state value or a list). Use it in a button's tap block, in a function, or at the top of the file.`, line);
    }
    if (asyncCtx === "top") topAwaitCount++;
    return `(await ${code})`;
  }
  function inSync(fn) { const saved = asyncCtx; asyncCtx = "render"; try { return fn(); } finally { asyncCtx = saved; } }
  const emittedModules = new Map(); // module path -> the name it was first imported as
  if (statements.some(s => s.kind === "bare")) throw new IbrionError("A file marked 'bare' cannot be built as a web app");
  for (const s of statements) {
    if (s.kind === "app") appTitle = s.title;
    else if (s.kind === "screen") screens.push(s);
    else if (s.kind === "routes") routesStmt = s;
    else if (s.kind === "needs") needsStmt = s;
    else sharedCode.push(s);
  }

  // [FIXED] Escape HTML special characters in <title> so quotes/tags cannot break HTML structure
  const safeTitle = String(appTitle)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  // The text inside "{...}" is Ibrion, not JavaScript, so compile it like any other expression
  function emitInterpolation(part, node) {
    const sub = parse(tokenize(part.value + "\n", part.line || node.line, { words: part.words }));
    return emitExpr(sub[0].value);
  }

  function emitExpr(node) {
    switch (node.kind) {
      case "inputCall": return `String(window.prompt(${node.question ? emitExpr(node.question) : '""'}) || "")`;
      case "literal": return node.value === null ? "null" : JSON.stringify(node.value);
      case "string":
        return "`" + node.parts.map(p => p.kind === "text" ? p.value.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$/g, "\\$") : `\${__show(${emitInterpolation(p, node)})}`).join("") + "`";
      case "variable":
        if (node.inCalc && Object.prototype.hasOwnProperty.call(CALC_CONSTANTS, node.name) && !isWebVarDeclared(node.name)) return String(CALC_CONSTANTS[node.name]);
        return (manualNames.has(node.name) && !inHandlerEmit) ? "__m_" + node.name : node.name;
      case "neg": return `(-__nn(${emitExpr(node.value)}))`;
      // Ibrion: only false and none count as "no" (0 and "" count as "yes"), so use __t instead of JavaScript truthiness
      case "not": return `(!__t(${emitExpr(node.value)}))`;
      case "logic": return node.op === "and"
        ? `(__t(__l = ${emitExpr(node.left)}) ? ${emitExpr(node.right)} : __l)`
        : `(__t(__l = ${emitExpr(node.left)}) ? __l : ${emitExpr(node.right)})`;
      case "binary":
        if (["+", "-", "*", "/", "%", "**"].includes(node.op)) return `__ar("${node.op}", ${emitExpr(node.left)}, ${emitExpr(node.right)})`;
        if (node.op === "==") return `__deepEq(${emitExpr(node.left)}, ${emitExpr(node.right)})`; // by value, and 1 == "1" is false
        if (node.op === "!=") return `(!__deepEq(${emitExpr(node.left)}, ${emitExpr(node.right)}))`;
        return `(${emitExpr(node.left)} ${node.op} ${emitExpr(node.right)})`;
      case "send": if (node.op === "call" || node.op === "videoCall") return `__call(${JSON.stringify(node.address)}, ${JSON.stringify(node.key)}, ${emitExpr(node.args[0])}, ${node.op === "videoCall"})`;
        if (node.op === "myId") return "__myId()";
        if (node.op && node.op.startsWith("mesh_")) return node.op === "mesh_messages" ? '"Mesh works on Android only"' : node.op === "mesh_peers" ? '"0"' : "false";
        if (node.op === "enablePush") return `__enablePush(${JSON.stringify(node.address)}, ${JSON.stringify(node.key)})`;
        if (node.op === "listen") return `__listen(${JSON.stringify(node.address)}, ${JSON.stringify(node.key)}, ${emitExpr(node.args[0])})`;
        if (node.op) return { hangup: "__end()", callStatus: "__callStatus()", answer: "__answer()", caller: "__caller()" }[node.op];
        return `__send(${JSON.stringify(node.address)}, ${JSON.stringify(node.key)}, ${emitExpr(node.room)}, ${emitExpr(node.data)})`;
      case "permission": return waitFor(`__perm(${JSON.stringify(node.device)})`, `request ${node.device}`, node.line);
      case "device": return waitFor({ "camera.take": "__camera()", "camera.recordVideo": "__video_record()", "gallery.pick": "__gallery()", "location.get": "__location()", "microphone.start": "__micStart()", "microphone.stop": "__micStop()", "contacts.list": "__contacts()" }[`${node.device}.${node.action}`], `${node.device}.${node.action}()`, node.line);
      case "get": if (node.cloud) return waitFor(`__cloud(${JSON.stringify(node.address)}, ${JSON.stringify(node.key)}, "${node.cloud}", [${node.args.map(emitExpr).join(", ")}])`, "get", node.line);
        return waitFor(`__get(${emitExpr(node.url)}${node.body ? ", " + emitExpr(node.body) : ""})`, node.body ? "post" : "get", node.line);
      case "find": {
        const fields = tableDefs.get(node.table).fields.map(f => f.name);
        const pred = node.where
          ? `function (__r) { const { ${fields.join(", ")} } = __r; return ${inSync(() => emitExpr(node.where))}; }`
          : "function () { return true; }";
        return `__find(${JSON.stringify(node.table)}, ${pred}, ${JSON.stringify(node.orderBy || null)}, ${node.desc ? "true" : "false"})`;
      }
      case "list": return `[${node.items.map(emitExpr).join(", ")}]`;
      case "map": return `{${node.pairs.map(p => `${p.key}: ${emitExpr(p.val)}`).join(", ")}}`;
      case "member": return `__mem(${emitExpr(node.object)}, ${JSON.stringify(node.prop)})`;
      case "index": return `__idx(${emitExpr(node.object)}, ${emitExpr(node.index)}, ${node.line || 0})`;
      case "ifValue": return `(__t(${emitExpr(node.cond)}) ? ${emitExpr(node.thenValue)} : ${emitExpr(node.elseValue)})`;
      case "call":
        if (node.callee.kind === "member" && node.callee.prop === "add") {
          return `${emitExpr(node.callee.object)}.push(${emitExpr(node.args[0])})`;
        }
        if (node.callee.kind === "member" && node.callee.prop === "insert") {
          return `__insert(${emitExpr(node.callee.object)}, ${emitExpr(node.args[0])}, ${emitExpr(node.args[1])})`;
        }
        if (node.callee.kind === "member" && node.callee.prop === "remove") {
          return `__remove(${emitExpr(node.callee.object)}, ${emitExpr(node.args[0])})`;
        }
        if (node.callee.kind === "variable" && BUILTINS[node.callee.name] && !userNames.has(node.callee.name)) {
          return `__${node.callee.name}(${node.args.map(emitExpr).join(", ")})`;
        }
        {
          const calleeText = node.callee.kind === "member" ? `__fn(${emitExpr(node.callee)})` : emitExpr(node.callee);
          const callText = `${calleeText}(${node.args.map(emitExpr).join(", ")})`;
          const nm = calleeName(node);
          if (nm && asyncFnNames.has(nm) && !(node.callee.kind === "variable" && BUILTINS[nm] && !userNames.has(nm))) {
            return waitFor(callText, `${nm}(...)`, node.line);
          }
          return callText;
        }
    }
  }

  function emitStmt(s) {
    switch (s.kind) {
      case "sound": return `__sound(${emitExpr(s.value)});`;
      // [FIXED] `x = val` in Ibrion updates an existing variable or declares if new; emitting `let` on reassignment caused JS SyntaxError
      case "declare": {
        const already = isWebVarDeclared(s.name);
        if (s.explicit || !already) {
          declaredScopes[declaredScopes.length - 1].add(s.name);
          return `${s.fixed ? "const " : "let "}${s.name} = ${emitExpr(s.value)};`;
        }
        return `${s.name} = ${emitExpr(s.value)};`;
      }
      case "print": return `console.log(__show(${emitExpr(s.value)}));`;
      case "exprStmt": return `${emitExpr(s.value)};`;
      case "setField": {
        // the left side of `x.a = 1` or `list[0] = 1` is written to, so only its inner parts go through the safe helpers
        const t = s.target;
        const left = t.kind === "member" ? `${emitExpr(t.object)}.${t.prop}` : t.kind === "index" ? `${emitExpr(t.object)}[${emitExpr(t.index)}]` : emitExpr(t);
        return `${left} = ${emitExpr(s.value)};`;
      }
      case "if": {
        let code = `if (__t(${emitExpr(s.cond)})) {
${s.then.map(emitStmt).join("\n")}
}`;
        for (const el of s.elifs) code += ` else if (__t(${emitExpr(el.cond)})) {
${el.body.map(emitStmt).join("\n")}
}`;
        if (s.elseBody) code += ` else {
${s.elseBody.map(emitStmt).join("\n")}
}`;
        return code;
      }
      case "while": return `while (__t(${emitExpr(s.cond)})) {
${s.body.map(emitStmt).join("\n")}
}`;
      case "forRange": {
        const sExpr = emitExpr(s.start);
        const eExpr = emitExpr(s.end);
        const by = s.step ? `(Math.abs(${emitExpr(s.step)}) || 1)` : "1";
        return `for (let ${s.varName} = ${sExpr}; (${sExpr} <= ${eExpr} ? ${s.varName} <= ${eExpr} : ${s.varName} >= ${eExpr}); ${s.varName} += (${sExpr} <= ${eExpr} ? ${by} : -${by})) {
${s.body.map(emitStmt).join("\n")}
}`;
      }
      case "forIn":
        if (s.indexName) {
          return `for (const [${s.indexName}, ${s.varName}] of __entries(${emitExpr(s.iterable)})) {
${s.body.map(emitStmt).join("\n")}
}`;
        }
        return `for (const ${s.varName} of ${emitExpr(s.iterable)}) {
${s.body.map(emitStmt).join("\n")}
}`;
      case "fn": {
        declaredScopes[declaredScopes.length - 1].add(s.name);
        declaredScopes.push(new Set(s.params.map(p => p.name)));
        const savedCtx = asyncCtx;
        asyncCtx = "fn";
        const bodyJs = s.body.map(emitStmt).join("\n");
        asyncCtx = savedCtx;
        declaredScopes.pop();
        return `${asyncFnNames.has(s.name) ? "async " : ""}function ${s.name}(${s.params.map(p => p.default ? `${p.name} = ${emitExpr(p.default)}` : p.name).join(", ")}) {
${bodyJs}
}`;
      }
      case "return": return `return ${s.value ? emitExpr(s.value) : ""};`;
      case "platform": return s.target === "web" ? s.body.map(emitStmt).join("\n") : "";
      case "update":
      case "delete": {
        const fields = tableDefs.get(s.table).fields.map(f => f.name);
        const pred = `function (__r) { const { ${fields.join(", ")} } = __r; return ${inSync(() => emitExpr(s.where))}; }`;
        if (s.kind === "delete") return `__delete(${JSON.stringify(s.table)}, ${pred});`;
        return `__update(${JSON.stringify(s.table)}, ${pred}, function (__r) { const { ${fields.join(", ")} } = __r; return ${inSync(() => emitExpr(s.values))}; });`;
      }
      case "break": return "break;";
      case "continue": return "continue;";
      case "fail": return `throw new Error(${emitExpr(s.value)});`;
      case "try": {
        declaredScopes.push(new Set());
        const tryBody = s.body.map(emitStmt).join("\n");
        declaredScopes.pop();
        let code = `try {
${tryBody}
}`;
        if (s.catchBody) {
          declaredScopes.push(new Set(s.errName ? [s.errName] : []));
          const catchBody = s.catchBody.map(emitStmt).join("\n");
          declaredScopes.pop();
          code += ` catch (__err) {
${s.errName ? `const ${s.errName} = __show(__err && __err.message !== undefined ? __err.message : __err);` : ""}
${catchBody}
}`;
        }
        if (s.finallyBody) {
          declaredScopes.push(new Set());
          code += ` finally {
${s.finallyBody.map(emitStmt).join("\n")}
}`;
          declaredScopes.pop();
        }
        return code;
      }
      case "ask": {
        const q = s.question ? emitExpr(s.question) : JSON.stringify(`Enter ${s.name}:`);
        return `${s.name} = ${waitFor(`__ask(${JSON.stringify(s.type)}, ${q}, ${s.hidden ? "true" : "false"}, ${s.required ? "true" : "false"})`, s.mode, s.line)};`;
      }
      case "toast": return `__toast(${emitExpr(s.value)});`;
      case "notify": return `__notify(${emitExpr(s.value)});`;
      case "table": return `__defTable(${JSON.stringify(s.name)}, ${JSON.stringify(s.fields)});`;
      case "save": return `__saveRows(${JSON.stringify(s.table)}, ${emitExpr(s.value)});`;
      case "go": return `__persist(); __go(${JSON.stringify(s.screen || s.target)}, {${(s.args || []).map(a => `${a.name}: ${emitExpr(a.value)}`).join(", ")}}); return;`;
      case "back": return "__persist(); __back(); return;";
      case "import": {
        // An imported file becomes its own little closed box: its names stay inside, and only
        // the names it shares (not the private ones) are handed out.
        const mod = s.module;
        if (!mod) throw new IbrionError(`Cannot load '${s.parts.join(".")}' here. Imports are loaded when you build a file: node ibrion.js file.box --web`, s.line);
        if (emittedModules.has(mod.path)) return `const ${s.alias} = ${emittedModules.get(mod.path)};`;
        emittedModules.set(mod.path, s.alias);
        const savedScopes = declaredScopes.splice(0, declaredScopes.length, new Set()); // a module cannot see the importer's names
        const savedCtx = asyncCtx, savedHandler = inHandlerEmit;
        asyncCtx = "top"; inHandlerEmit = false;
        const before = topAwaitCount;
        const body = mod.stmts.map(emitStmt).join("\n");
        const needsWait = topAwaitCount > before;
        asyncCtx = savedCtx; inHandlerEmit = savedHandler;
        declaredScopes.splice(0, declaredScopes.length, ...savedScopes);
        const shared = mod.stmts.filter(m => m.shared && (m.kind === "fn" || m.kind === "declare")).map(m => `${m.name}: ${m.name}`);
        return `const ${s.alias} = ${needsWait ? "await " : ""}(${needsWait ? "async " : ""}function () {\n${body}\nreturn { ${shared.join(", ")} };\n})();`;
      }
      default: return "";
    }
  }

  let idCounter = 0; // one counter for DOM elements and handlers so names never clash
  let buttonHandlers = [];
  let screenInit = [];
  let screenTimers = [];
  let fastScreen = false; // a screen redrawn many times a second
  let currentScreen = "";

  // style words -> CSS on the element
  function webStyle(el, st, kind) {
    if (!st) return "";
    let o = "";
    if (st.size != null) o += `${el}.style.fontSize = "${cssLength(st.size)}"; `;
    if (st.bold) o += `${el}.style.fontWeight = "bold"; `;
    const css = (c) => STYLE_COLORS[c] || c;
    if (st.border) o += `${el}.style.border = "${cssLength(st.border)} solid ${css(st.borderColor)}"; `;
    if (st.shadow != null) o += `${el}.style.boxShadow = "0 ${cssLength(st.shadow)} ${cssLength({ value: st.shadow.value * 2, unit: st.shadow.unit })} rgba(0,0,0,0.35)"; `;
    if (st.gradient) o += `${el}.style.backgroundImage = "linear-gradient(135deg, ${css(st.gradient[0])}, ${css(st.gradient[1])})"; `;
    if (st.x != null || st.y != null) o += `${el}.style.position = "absolute"; ${el}.style.left = "${cssLength(st.x || { value: 0, unit: "b" })}"; ${el}.style.top = "${cssLength(st.y || { value: 0, unit: "b" })}"; `;
    if (st.animate) o += `${el}.style.animation = "ib-${st.animate} ${{ fade: "0.8s ease 1", slide: "0.6s ease 1", pulse: "1s ease-in-out infinite", bounce: "0.8s ease-in-out infinite", spin: "2s linear infinite" }[st.animate]}"; `;
    if (st.font) {
      const basic = { serif: "serif", sans: "sans-serif", mono: "monospace", cursive: "cursive" }[st.font];
      o += basic ? `${el}.style.fontFamily = "${basic}"; ` : `__font("${st.font}"); ${el}.style.fontFamily = "'${st.font}', sans-serif"; `;
    }
    if (st.color) o += `${el}.style.color = "${STYLE_COLORS[st.color] || st.color}"; `;
    if (st.background) o += `${el}.style.background = "${STYLE_COLORS[st.background] || st.background}"; `;
    if (st.width != null) o += `${el}.style.width = "${cssLength(st.width)}"; `;
    if (st.height != null) o += `${el}.style.height = "${cssLength(st.height)}"; `;
    if (kind === "image" && st.width != null && st.height != null) o += `${el}.style.objectFit = "cover"; `;
    if (st.margin != null) o += `${el}.style.margin = "${cssLength(st.margin)}"; `;
    if (st.radius != null) o += `${el}.style.borderRadius = "${cssLength(st.radius)}"; `;
    if (st.width != null || st.height != null) o += `${el}.style.boxSizing = "border-box"; `;
    if (st.padding != null) o += `${el}.style.padding = "${cssLength(st.padding)}"; `;
    if (st.gap != null) o += `${el}.style.gap = "${cssLength(st.gap)}"; `;
    if (st.align) {
      const css = { left: "flex-start", center: "center", right: "flex-end" }[st.align];
      if (kind === "text") o += `${el}.style.textAlign = "${st.align}"; `;
      else if (kind === "row") o += `${el}.style.justifyContent = "${css}"; `;
      else o += `${el}.style.alignItems = "${css}"; `;
    }
    return o ? o + "\n" : "";
  }

  function emitWidgetDOM(w, parentVar) {
    if (w.kind === "layout") {
      const elVar = `el_${idCounter++}`;
      const dir = w.layout === "row" ? "row" : "column";
      let out = `const ${elVar} = document.createElement("div");
`;
      out += `${elVar}.style.display = "flex"; ${elVar}.style.flexDirection = "${dir}"; ${elVar}.style.gap = "10px";
`;
      if (w.layout === "box") out += `${elVar}.style.display = "block"; ${elVar}.style.position = "relative"; ${elVar}.style.height = "40vh";\n`;
      out += webStyle(elVar, w.style, w.layout);
      for (const child of w.children) out += emitWidgetDOM(child, elVar);
      out += `${parentVar}.appendChild(${elVar});
`;
      return out;
    }
    if (w.kind === "textWidget") {
      const elVar = `txt_${idCounter++}`;
      return `const ${elVar} = document.createElement("p");
${elVar}.textContent = ${emitExpr(w.content)};
${webStyle(elVar, w.style, "text")}${parentVar}.appendChild(${elVar});
`;
    }
    if (w.kind === "inputWidget") {
      const n = idCounter++;
      const el = `inp_${n}`;
      if (w.hidden) screenInit.push(`__temp[${JSON.stringify("s:" + currentScreen + ":" + n)}] = function () { ${w.varName} = ""; };`);
      return `const ${el} = document.createElement("${w.multiline ? "textarea" : "input"}");
${w.multiline ? `${el}.rows = 4;` : `${el}.type = ${w.hidden ? '"password"' : '"text"'};`}
${w.placeholder ? `${el}.placeholder = ${emitExpr(w.placeholder)};\n` : ""}${el}.value = (${w.varName} === null || ${w.varName} === undefined) ? "" : ${w.varName};
${w.required ? `${el}.required = true; if (!${el}.value) ${el}.style.border = "1px solid #b00020";\n` : ""}
${webStyle(el, w.style, "text")}${el}.__ibKey = ${n};
__inputs[${n}] = ${el};
${el}.oninput = function () { ${w.varName} = ${el}.value; __persist(); render(); };
${parentVar}.appendChild(${el});
`;
    }
    if (w.kind === "linkWidget") {
      const el = `lnk_${idCounter++}`;
      return `const ${el} = document.createElement("a");
${el}.textContent = ${emitExpr(w.label)};
${el}.href = __safeUrl(${emitExpr(w.url)}); ${el}.target = "_blank"; ${el}.rel = "noopener";
${webStyle(el, w.style, "text")}${parentVar}.appendChild(${el});
`;
    }
    if (w.kind === "canvasWidget") {
      const el = `cv_${idCounter++}`;
      const color = (sh) => JSON.stringify(sh.style && sh.style.color ? STYLE_COLORS[sh.style.color] || sh.style.color : "#10B981");
      const draw = (items) => items.map((sh) => {
        if (sh.shape === "for") {
          const id = idCounter++;
          if (sh.indexName) return `for (const [${sh.indexName}, ${sh.varName}] of __entries(${emitExpr(sh.start)})) {\n${draw(sh.items)}\n}`;
          if (!sh.end) return `for (const ${sh.varName} of ${emitExpr(sh.start)}) {\n${draw(sh.items)}\n}`;
          return `for (let __i${id} = ${emitExpr(sh.start)}, __e${id} = ${emitExpr(sh.end)}, __s${id} = __i${id} <= __e${id} ? 1 : -1; __s${id} > 0 ? __i${id} <= __e${id} : __i${id} >= __e${id}; __i${id} += __s${id}) {\nconst ${sh.varName} = __i${id};\n${draw(sh.items)}\n}`;
        }
        if (sh.shape === "if") return sh.branches.map((br) => `if (${emitExpr(br.cond)}) {\n${draw(br.items)}\n}`).join(" else ") + (sh.other ? ` else {\n${draw(sh.other)}\n}` : "");
        if (sh.shape === "camera") return `${el}_t = __cam(${el}, ${sh.args.map(emitExpr).join(", ")});`;
        const extra = sh.shape === "sprite" ? `, { rotate: ${sh.rotate ? emitExpr(sh.rotate) : 0}, frame: ${sh.frame ? emitExpr(sh.frame) : 0}, frames: ${sh.frames ? emitExpr(sh.frames) : 1} }` : "";
        return `__shape(${el}_t, "${sh.shape}", [${sh.args.map(emitExpr).join(", ")}], ${color(sh)}${extra});`;
      }).join("\n");
      const shapes = draw(w.shapes);
      return `const ${el} = document.createElementNS("http://www.w3.org/2000/svg", "svg");\nlet ${el}_t = ${el};
${el}.setAttribute("viewBox", "0 0 100 100"); ${el}.style.width = "100%";
${shapes}
${webStyle(el, w.style, "canvas")}${parentVar}.appendChild(${el});
`;
    }
    if (w.kind === "buttonWidget" || w.kind === "timerWidget" || w.kind === "swipeWidget" || w.kind === "bottomWidget" || w.kind === "receiveWidget" || (w.kind === "imageWidget" && w.action)) {
      const handlerName = `onTap_${idCounter++}`;
      declaredScopes.push(new Set(w.kind === "receiveWidget" ? [w.as] : [])); // names first assigned inside this handler stay local to it
      inHandlerEmit = true;
      const savedCtx = asyncCtx;
      asyncCtx = "handler";
      const body = w.action.map(emitStmt).join("\n");
      asyncCtx = savedCtx;
      inHandlerEmit = false;
      declaredScopes.pop();
      const isAsync = /\bawait\b/.test(body);
      const handlerCode = `${isAsync ? "async " : ""}function ${handlerName}(${w.kind === "receiveWidget" ? w.as : ""}) {
${body}
__persist();
render();
}`;
      let local = "";
      // inside a list template the handler must see the loop variable, so it is defined right there
      if (listDepth > 0) local = handlerCode + "\n"; else buttonHandlers.push(handlerCode);
      if (w.kind === "bottomWidget") { screenTimers.push(`__atBottom = ${handlerName};`); return ""; }
      if (w.kind === "receiveWidget") { screenTimers.push(`__room(${JSON.stringify(w.address)}, ${JSON.stringify(w.key)}, ${emitExpr(w.room)}).on = ${handlerName};`); return ""; }
      if (w.kind === "swipeWidget") { screenTimers.push(`__swipes.${w.dir} = ${handlerName};`); return ""; }
      if (w.kind === "timerWidget") { screenTimers.push(`__every(${w.seconds}, ${handlerName});`); return ""; }
      if (w.kind === "imageWidget") {
        const img = `img_${idCounter++}`;
        return `${local}const ${img} = document.createElement("img");\n${img}.src = ${emitExpr(w.src)};\n${img}.alt = ${w.alt ? emitExpr(w.alt) : '""'};\n${img}.style.maxWidth = "100%";\n${img}.style.cursor = "pointer";\n${img}.onclick = ${handlerName};\n${webStyle(img, w.style, "image")}${parentVar}.appendChild(${img});\n`;
      }
      const elVar = `btn_${idCounter++}`;
      return `${local}const ${elVar} = document.createElement("button");
${elVar}.textContent = ${emitExpr(w.label)};
${fastScreen ? `${elVar}.onpointerdown = ${handlerName};\n${elVar}.onclick = (e) => { if (e.detail === 0) ${handlerName}(); };` : `${elVar}.onclick = ${handlerName};`}
${webStyle(elVar, w.style, "button")}${parentVar}.appendChild(${elVar});
`;
    }
    if (w.kind === "holdWidget" || w.kind === "joystickWidget") {
      const id = idCounter++;
      const make = (name, params, stmts) => {
        declaredScopes.push(new Set(params));
        inHandlerEmit = true;
        const saved = asyncCtx;
        asyncCtx = "handler";
        const body = stmts.map(emitStmt).join("\n");
        asyncCtx = saved;
        inHandlerEmit = false;
        declaredScopes.pop();
        return `${/\bawait\b/.test(body) ? "async " : ""}function ${name}(${params.join(", ")}) {\n${body}\n__persist();\nrender();\n}\n`;
      };
      if (w.kind === "joystickWidget") {
        const move = `function move_${id}(__x, __y) {\n${w.xName} = __x; ${w.yName} = __y;\n__persist();\nrender();\n}\n`;
        return `${move}__stick(${parentVar}, "j${id}", move_${id});\n`;
      }
      const defs = make(`press_${id}`, [], w.action) + make(`release_${id}`, [], w.release);
      const el = `hold_${id}`;
      return `${defs}const ${el} = document.createElement("button");\n${el}.textContent = ${emitExpr(w.label)};\n__hold(${el}, "h${id}:" + ${el}.textContent, press_${id}, release_${id});\n${webStyle(el, w.style, "button")}${parentVar}.appendChild(${el});\n`;
    }
    if (w.kind === "darkWidget") return `__dark(${emitExpr(w.value)});\n`;
    if (w.kind === "choiceWidget") {
      const id = idCounter++, box = `box_${id}`, el = `ch_${id}`, v = w.varName;
      const done = `__persist(); render();`;
      if (w.control === "dropdown") return `const ${el} = document.createElement("select");
for (const o of ${emitExpr(w.options)}) { const op = document.createElement("option"); op.value = String(o); op.textContent = String(o); ${el}.appendChild(op); }
${el}.value = ${v};
${el}.onchange = function () { ${v} = ${el}.value; ${done} };
${webStyle(el, w.style, "dropdown")}${parentVar}.appendChild(${el});
`;
      return `const ${box} = document.createElement("label");
const ${el} = document.createElement("input"); ${el}.type = "checkbox"; ${el}.checked = ${v};
${w.control === "switch" ? `${el}.className = "ib-switch";\n` : ""}${el}.onchange = function () { ${v} = ${el}.checked; ${done} };
const ${box}_t = document.createElement("span"); ${box}_t.textContent = ${w.label ? emitExpr(w.label) : '""'};
${box}.appendChild(${el}); ${box}.appendChild(${box}_t);
${webStyle(box, w.style, "checkbox")}${parentVar}.appendChild(${box});
`;
    }
    if (w.kind === "imageWidget") {
      const el = `img_${idCounter++}`;
      return `const ${el} = document.createElement("img");
${el}.src = ${emitExpr(w.src)};
${el}.alt = ${w.alt ? emitExpr(w.alt) : '""'};
${el}.style.maxWidth = "100%";
${webStyle(el, w.style, "image")}${parentVar}.appendChild(${el});
`;
    }
    if (w.kind === "scene3dWidget") {
      const el = `s3d_${idCounter++}`, list = (a, d) => a ? `[${a.map(emitExpr).join(", ")}]` : d;
      const build = (items) => items.map((m) => {
        if (m.shape === "for") {
          const id = idCounter++;
          if (m.indexName) return `for (const [${m.indexName}, ${m.varName}] of __entries(${emitExpr(m.start)})) {\n${build(m.items)}\n}`;
          if (!m.end) return `for (const ${m.varName} of ${emitExpr(m.start)}) {\n${build(m.items)}\n}`;
          return `for (let __i${id} = ${emitExpr(m.start)}, __e${id} = ${emitExpr(m.end)}, __s${id} = __i${id} <= __e${id} ? 1 : -1; __s${id} > 0 ? __i${id} <= __e${id} : __i${id} >= __e${id}; __i${id} += __s${id}) {\nconst ${m.varName} = __i${id};\n${build(m.items)}\n}`;
        }
        if (m.shape === "if") return m.branches.map((br) => `if (${emitExpr(br.cond)}) {\n${build(br.items)}\n}`).join(" else ") + (m.other ? ` else {\n${build(m.other)}\n}` : "");
        return `__models.push([${emitExpr(m.path)}, ${m.at.map(emitExpr).join(", ")}, ${m.yaw ? emitExpr(m.yaw) : "0"}]);`;
      }).join("\n");
      return `const ${el} = document.createElement("ib-scene3d");\n{ const __models = [];\n${build(w.models)}\n__scene3d(${el}, { cam: ${list(w.cam, "[0, 5, 10, 0, 1, 0]")}, sun: ${list(w.sun, "[45, 60]")}, models: __models }); }\n${webStyle(el, w.style, "canvas")}${parentVar}.appendChild(${el});\n`;
    }
    if (w.kind === "webviewWidget") {
      const el = `web_${idCounter++}`;
      return `const ${el} = document.createElement("iframe");\n__webview(${el}, ${emitExpr(w.src)});\n${webStyle(el, w.style, "image")}${parentVar}.appendChild(${el});\n`;
    }
    if (w.kind === "callViewWidget") return `__callView(${parentVar});\n`;
    if (w.kind === "audioWidget") {
      const id = idCounter++;
      return `__video(${parentVar}, ${id}, ${emitExpr(w.src)}, false, false, "audio");\n`;
    }
    if (w.kind === "videoWidget") {
      const id = idCounter++;
      return `__video(${parentVar}, ${id}, ${emitExpr(w.src)}, ${w.autoplay}, ${w.loop});\n`;
    }
    if (w.kind === "listWidget") {
      const el = `lst_${idCounter++}`;
      if (!w.itemName) {
        return `const ${el} = document.createElement("ul");
for (const __it of ${emitExpr(w.items)}) { const __li = document.createElement("li"); __li.textContent = __show(__it); ${el}.appendChild(__li); }
${webStyle(el, w.style, "list")}${parentVar}.appendChild(${el});
`;
      }
      listDepth++;
      let inner = "";
      for (const child of w.children) inner += emitWidgetDOM(child, w.sideways || w.pager ? `${el}_i` : el);
      listDepth--;
      if (w.pager) inner = `const ${el}_i = document.createElement("div");\n${el}_i.style.cssText = "height:100%;flex:none;scroll-snap-align:start;overflow:hidden";\n__page = ${el}.children.length + ":";\n${inner}__page = "";\n${el}.appendChild(${el}_i);\n`;
      if (w.sideways) inner = `const ${el}_i = document.createElement("div");\n${el}_i.style.flex = "0 0 140px";\n${inner}${el}.appendChild(${el}_i);\n`;
      return `const ${el} = document.createElement("div");
${el}.style.display = "flex"; ${el}.style.flexDirection = "${w.sideways ? "row" : "column"}"; ${el}.style.gap = "10px";${w.sideways ? `\n__rail(${el}, "${el}");` : ""}${w.pager ? `\n__pager(${el}, "${el}");` : ""}
${webStyle(el, w.style, "list")}for (const ${w.itemName} of ${emitExpr(w.items)}) {
${inner}}
${parentVar}.appendChild(${el});
`;
    }
    if (w.kind === "ifWidget") {
      let code = "";
      w.branches.forEach((b, idx) => {
        let inner = "";
        for (const child of b.body) inner += emitWidgetDOM(child, parentVar);
        code += `${idx === 0 ? "if" : " else if"} (__t(${emitExpr(b.cond)})) {\n${inner}}`;
      });
      if (w.elseBody) {
        let inner = "";
        for (const child of w.elseBody) inner += emitWidgetDOM(child, parentVar);
        code += ` else {\n${inner}}`;
      }
      return code + "\n";
    }
    if (w.kind === "useWidget") {
      const id = idCounter++;
      const outer = w.args.map((a, k) => `const __a${id}_${k} = ${emitExpr(a)};`).join(" ");
      const inside = w.params.map((p, k) => `let ${p.name} = __a${id}_${k};`).join(" ");
      declaredScopes.push(new Set(w.params.map(p => p.name)));
      listDepth++;   // buttons inside are defined here, so they can see the inputs
      let inner = "";
      for (const child of w.body) inner += emitWidgetDOM(child, parentVar);
      listDepth--;
      declaredScopes.pop();
      return `{\n${outer}\n{\n${inside}\n${inner}}\n}\n`;
    }
    if (w.kind === "platformWidget") {
      if (w.target !== "web") return "";
      let inner = "";
      for (const child of w.children) inner += emitWidgetDOM(child, parentVar);
      return inner;
    }
    return "";
  }

  // Each screen becomes a function that sets up its own state, handlers and render().
  // Going to a screen builds it fresh, so its state starts from its initial values.
  function emitScreen(screen) {
    buttonHandlers = [];
    screenInit = [];
    screenTimers = [];
    currentScreen = screen.name;
    fastScreen = JSON.stringify(screen.widgets).includes('"kind":"timerWidget","seconds":0.0');
    declaredScopes.push(new Set([...screen.states.map(st => st.name), ...(screen.params || []).map(p => p.name)]));
    const manual = screen.states.filter(st => st.manual).map(st => st.name);
    const keyOf = (st) => JSON.stringify(`${appTitle}:${screen.name}.${st.name}`);
    const stateInit = screen.states.map(st => st.saved
      ? `let ${st.name} = __load(${keyOf(st)}, ${emitExpr(st.value)});`
      : `let ${st.name} = ${emitExpr(st.value)};`).join("\n");
    const liveBody = screen.states.filter(st => st.liveTables).map(st =>
      `if (${JSON.stringify(st.liveTables)}.indexOf(__name) >= 0) ${st.name} = ${emitExpr(st.value)};`).join("\n");
    const persistBody = screen.states.filter(st => st.saved).map(st => `__save(${keyOf(st)}, ${st.name});`).join(" ");
    manualNames = new Set(manual);
    const dom = screen.widgets.map(w => emitWidgetDOM(w, "root")).join("\n");
    manualNames = new Set();
    declaredScopes.pop();
    const patching = /__webview\(|__scene3d\(/.test(dom) || (fastScreen || /__hold\(|__stick\(/.test(dom)) && !/createElement\("(input|select|textarea)"\)|__video\(|__callView\(/.test(dom);
    const paramInit = (screen.params || []).map(p => `let ${p.name} = __args.${p.name};`).join("\n");
    const snapshotInit = manual.map(n => `let __m_${n} = ${n};`).join("\n");
    const snapshotSync = manual.map(n => `__m_${n} = ${n};`).join(" ");
    return `${JSON.stringify(screen.name)}: function(root, __args) {
${paramInit}
${stateInit}
${snapshotInit}
function __persist() { ${persistBody} }
${screenInit.join("\n")}
${buttonHandlers.join("\n")}
${liveBody ? `__tableChanged = function (__name) {\n${liveBody}\n};` : ""}
function render() {
const __inputs = {};
let __fk = null, __s0 = 0, __s1 = 0;
const __ae = typeof document !== "undefined" ? document.activeElement : null;
if (__ae && __ae.__ibKey !== undefined) { __fk = __ae.__ibKey; __s0 = __ae.selectionStart; __s1 = __ae.selectionEnd; }
${patching ? `const __live = root;\n{\nconst root = document.createElement("div");\n${dom}\n__patch(__live, root);\n}` : `root.innerHTML = "";\n${dom}`}
if (__fk !== null && __inputs[__fk]) { __inputs[__fk].focus(); try { __inputs[__fk].setSelectionRange(__s0, __s1); } catch (e) {} }
}
__rerender = render;
__sync = function () { ${snapshotSync} };
render();
${screenTimers.join("\n")}
}`;
  }

  const screenDefs = screens.map(emitScreen);
  // Top-level code runs before the first screen is shown. If it asks the user something, the page script
  // becomes a module script, because only modules can wait at the top level.
  asyncCtx = "top";
  const sharedJs = sharedCode.map(emitStmt).join("\n");
  asyncCtx = "render";
  const scriptTag = topAwaitCount > 0 ? '<script type="module">' : "<script>";
  const startScreen = routesStmt ? JSON.stringify(routesStmt.entries[0].screen) : (screens.length ? JSON.stringify(screens[0].name) : null);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    label { display: flex; align-items: center; gap: 8px; font-size: 16px; }
    input[type=checkbox] { width: 20px; height: 20px; }
    input[type=checkbox].ib-switch { appearance: none; -webkit-appearance: none; width: 44px; height: 24px; border-radius: 12px; background: #94a3b8; position: relative; }
    input.ib-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; }
    input.ib-switch:checked { background: #10b981; }
    input.ib-switch:checked::after { left: 22px; }
    select { font-size: 16px; padding: 8px; border-radius: 6px; }
    #ib-tabs { position: fixed; left: 0; right: 0; bottom: 0; background: #e2e8f0; padding: 6px; gap: 6px; }
    #ib-tabs button { flex: 1; }
    #ib-tabs button.ib-on { font-weight: bold; border-bottom: 3px solid #10b981; }
    #app { padding-bottom: 70px; }
    a { font-size: 17px; }
    @keyframes ib-fade { from { opacity: 0; } }
    @keyframes ib-slide { from { transform: translateX(-100%); } }
    @keyframes ib-pulse { 50% { transform: scale(1.08); } }
    @keyframes ib-bounce { 50% { transform: translateY(-10px); } }
    @keyframes ib-spin { to { transform: rotate(360deg); } }
    body.ib-dark { background: #0f172a; color: #f1f5f9; }
    body.ib-dark input, body.ib-dark select, body.ib-dark button { background-color: #1e293b; color: #f1f5f9; border-color: #475569; }
    body.ib-dark #ib-tabs { background: #020617; }
    body { font-family: system-ui, sans-serif; padding: 24px; max-width: 480px; margin: auto; }
    button { padding: 10px 16px; font-size: 16px; border-radius: 8px; border: 1px solid #ccc; cursor: pointer; }
    button:hover { background: #f0f0f0; }
    p { font-size: 18px; margin: 6px 0; }
  </style>
</head>
<body>
  <div id="app"></div>
  ${scriptTag}
    function __load(key, def) {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) {
          const v = JSON.parse(raw);
          if (def === null || typeof v === typeof def) return v;
        }
      } catch (e) {}
      return def;
    }
    function __save(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    }
    ${RUNTIME_SHARED_JS}
    ${STD_JS}
    let __l; // holds the left side of and / or
    function __t(v) { return v !== false && v !== null && v !== undefined; }
    function __nn(v) {
      if (typeof v !== "number") throw new Error("Cannot negate '" + __typeName(v) + "'");
      return v;
    }
    function __ar(op, a, b) {
      if (op === "+") {
        if (typeof a === "string" || typeof b === "string") return __show(a) + __show(b);
        if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
        if (typeof a !== "number" || typeof b !== "number") throw new Error("Cannot add '" + __typeName(a) + "' and '" + __typeName(b) + "'");
        return a + b;
      }
      if (typeof a !== "number" || typeof b !== "number") throw new Error("Operator '" + op + "' requires numbers, got '" + __typeName(a) + "' and '" + __typeName(b) + "'");
      if ((op === "/" || op === "%") && b === 0) throw new Error("Cannot divide by zero");
      if (op === "**") { const pw = Math.pow(a, b); if (Number.isNaN(pw)) throw new Error("That power has no real answer"); return pw; }
      return op === "-" ? a - b : op === "*" ? a * b : op === "/" ? a / b : a % b;
    }
    function __mem(o, p) {
      if (o === null || o === undefined) throw new Error("Cannot read '." + p + "' of none");
      if (p === "length" && (Array.isArray(o) || typeof o === "string")) return o.length;
      return (typeof o === "object" && Object.prototype.hasOwnProperty.call(o, p) && o[p] !== undefined) ? o[p] : null;
    }
    const __noted = new Set();
    function __headsUp(o, i, line) {
      if (!line || __noted.has(line)) return;
      __noted.add(line);
      const what = typeof o === "string" ? "text" : "list";
      const unit = what === "text" ? "letter(s)" : "item(s)";
      const has = o.length === 0 ? "your " + what + " is empty" : "your " + what + " has " + o.length + " " + unit;
      const msg = "Heads up (line " + line + "): " + has + ", so there's nothing at position " + i + ". Positions start at 0.";
      console.warn(msg);
      if (typeof document === "undefined" || !document.body) return;
      const box = document.createElement("div");
      box.className = "ib-headsup";
      box.textContent = msg;
      box.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#fff3cd;color:#5c4400;padding:10px;border-radius:8px;font:14px sans-serif";
      box.onclick = function () { box.remove(); };
      document.body.appendChild(box);
      setTimeout(function () { box.remove(); }, 6000);
    }
    function __idx(o, i, line) {
      if (Array.isArray(o) || typeof o === "string") {
        if (typeof i !== "number") return null;
        if (Number.isInteger(i) && (i < 0 || i >= o.length)) __headsUp(o, i, line);
        const v = o[i];
        return v === undefined ? null : v;
      }
      if (o !== null && typeof o === "object") {
        if (typeof i !== "string") return null;
        return Object.prototype.hasOwnProperty.call(o, i) ? o[i] : null;
      }
      throw new Error("Can only index into a list, text or map");
    }
    function __fn(f) {
      if (typeof f !== "function") throw new Error("Attempted to call something that is not a function");
      return f;
    }
    function __len(v) {
      if (v === null || v === undefined) throw new Error("'len' needs a list, text or map");
      return (Array.isArray(v) || typeof v === "string") ? v.length : Object.keys(v).length;
    }
    function __str(v) { return __show(v); }
    function __number(v) {
      if (typeof v === "number") return v;
      if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) return Number(v);
      throw new Error("Cannot turn " + __show(v) + " into a number");
    }
    function __insert(list, at, value) {
      if (!Array.isArray(list)) throw new Error("'.insert()' can only be used on a list");
      if (!Number.isInteger(at) || at < 0 || at > list.length) throw new Error("Position " + at + " is outside the list (it has " + list.length + " item(s))");
      list.splice(at, 0, value);
      return null;
    }
    function __entries(v) {
      if (Array.isArray(v)) return v.map(function (x, i) { return [i, x]; });
      if (typeof v === "string") return Array.from(v).map(function (x, i) { return [i, x]; });
      if (v !== null && typeof v === "object") return Object.entries(v);
      throw new Error("Can only loop with 'for a, b in' over a list, text or map");
    }
    function __remove(list, at) {
      if (list !== null && typeof list === "object" && !Array.isArray(list)) {
        if (typeof at !== "string") throw new Error("A map key must be text, got " + __typeName(at));
        if (!Object.prototype.hasOwnProperty.call(list, at)) return null;
        const old = list[at];
        delete list[at];
        return old;
      }
      if (!Array.isArray(list)) throw new Error("'.remove()' can only be used on a list or a map");
      if (!Number.isInteger(at) || at < 0 || at >= list.length) throw new Error("Position " + at + " is outside the list (it has " + list.length + " item(s))");
      return list.splice(at, 1)[0];
    }
    let __sync = null;
    function __refresh() { if (__sync) __sync(); if (__rerender) __rerender(); }
    const __temp = {};
    let __rerender = null;
    function __wipe() {
      Object.keys(__temp).forEach(function (k) { __temp[k](); });
      if (__rerender) __rerender();
    }
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("visibilitychange", function () { if (document.hidden) __wipe(); });
    }
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("pagehide", __wipe);
    }
    function __convert(type, raw) {
      if (type === "number") {
        const n = Number(raw.trim());
        if (raw.trim() === "" || isNaN(n)) return { error: "Please type a number" };
        return { value: n };
      }
      if (type === "bool") {
        const t = raw.trim().toLowerCase();
        if (["yes", "y", "true", "1"].indexOf(t) >= 0) return { value: true };
        if (["no", "n", "false", "0"].indexOf(t) >= 0) return { value: false };
        return { error: "Please type yes or no" };
      }
      return { value: raw };
    }
    function __ask(type, question, hidden, required) {
      return new Promise(function (resolve) {
        const host = document.body;
        if (!host) { resolve(null); return; }
        const box = document.createElement("div");
        box.className = "ib-dialog";
        box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;";
        const card = document.createElement("div");
        card.style.cssText = "background:#fff;padding:16px;border-radius:10px;min-width:260px;display:flex;flex-direction:column;gap:10px;";
        const label = document.createElement("p");
        label.textContent = __show(question);
        const field = document.createElement("input");
        field.className = "ib-dialog-input";
        field.type = hidden ? "password" : "text";
        const msg = document.createElement("p");
        msg.className = "ib-dialog-error";
        msg.style.color = "#b00020";
        const row = document.createElement("div");
        row.style.cssText = "display:flex;gap:8px;";
        const ok = document.createElement("button");
        ok.textContent = "OK";
        const cancel = document.createElement("button");
        cancel.textContent = "Cancel";
        function close(v) { if (box.parentNode) box.parentNode.removeChild(box); resolve(v); }
        ok.onclick = function () {
          if (required && field.value.trim() === "") { msg.textContent = "This is required"; return; }
          const r = __convert(type, field.value);
          if (r.error) { msg.textContent = r.error; return; }
          close(r.value);
        };
        cancel.onclick = function () { close(null); };
        field.onkeydown = function (e) { if (e && e.key === "Enter") ok.onclick(); };
        row.appendChild(ok); if (!required) row.appendChild(cancel); // a required question cannot be skipped
        card.appendChild(label); card.appendChild(field); card.appendChild(msg); card.appendChild(row);
        box.appendChild(card);
        host.appendChild(box);
        if (field.focus) field.focus();
      });
    }
    async function __perm(device) {
      try {
        if (device === "camera" || device === "microphone") {
          const stream = await navigator.mediaDevices.getUserMedia(device === "camera" ? { video: true } : { audio: true });
          stream.getTracks().forEach(function (t) { t.stop(); });
          return true;
        }
        if (device === "location") {
          return await new Promise(function (res) {
            navigator.geolocation.getCurrentPosition(function () { res(true); }, function () { res(false); });
          });
        }
        if (device === "notifications") return (await Notification.requestPermission()) === "granted";
        return false;
      } catch (e) {
        return false;
      }
    }
    function __camera() {
      // opens the phone camera (or a file picker on a computer); gives back the photo as text, or none if cancelled
      return new Promise(function (resolve) {
        const inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*"; inp.setAttribute("capture", "environment");
        inp.style.display = "none";
        inp.addEventListener("change", function () {
          const f = inp.files && inp.files[0];
          if (!f) { resolve(null); return; }
          const rd = new FileReader();
          rd.onload = function () { resolve(String(rd.result)); };
          rd.onerror = function () { resolve(null); };
          rd.readAsDataURL(f);
        });
        inp.addEventListener("cancel", function () { resolve(null); });
        document.body.appendChild(inp);
        inp.click();
      });
    }
    function __video_record() {   // the phone's video camera (or a file picker); gives back the video, or none
      return new Promise(function (done) {
        const inp = document.createElement("input");
        inp.type = "file"; inp.accept = "video/*"; inp.setAttribute("capture", "environment");
        inp.style.display = "none";
        inp.onchange = function () {
          const f = inp.files && inp.files[0];
          if (!f) return done(null);
          const reader = new FileReader();
          reader.onload = function () { done(reader.result); };
          reader.onerror = function () { done(null); };
          reader.readAsDataURL(f);
        };
        inp.oncancel = function () { done(null); };
        document.body.appendChild(inp);
        inp.click();
      });
    }
    async function __contacts() {   // web: only some phone browsers can, and the person picks which contacts to share
      if (!navigator.contacts || !navigator.contacts.select) return [];
      try {
        const chosen = await navigator.contacts.select(["name", "tel"], { multiple: true });
        const out = [];
        chosen.forEach(function (c) { (c.tel || []).forEach(function (n) { out.push({ name: (c.name && c.name[0]) || "", phone: n }); }); });
        return out;
      } catch (e) { return []; }
    }
    let __rec = null, __micWanted = false;
    async function __micStart() {   // starts recording a voice note
      if (__rec) return true;
      __micWanted = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const off = function () { stream.getTracks().forEach(function (t) { t.stop(); }); };
        if (!__micWanted || __rec) { off(); return false; }   // let go before the permission answer
        const rec = new MediaRecorder(stream), parts = [];
        rec.ondataavailable = function (e) { parts.push(e.data); };
        rec.finish = function (done) {
          rec.onstop = function () {
            off();
            const reader = new FileReader();
            reader.onload = function () { done(reader.result); };
            reader.onerror = function () { done(null); };
            reader.readAsDataURL(new Blob(parts, { type: rec.mimeType || "audio/webm" }));
          };
          rec.stop();
        };
        rec.start();
        __rec = rec;
        return true;
      } catch (e) { return false; }
    }
    function __micStop() {   // the recording, or none if nothing was recording
      __micWanted = false;
      const rec = __rec;
      __rec = null;
      return new Promise(function (done) { if (rec) rec.finish(done); else done(null); });
    }
    function __gallery() {
      // lets the person choose a picture; gives it back as text, or none if cancelled
      return new Promise(function (resolve) {
        const inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*";
        inp.style.display = "none";
        inp.addEventListener("change", function () {
          const f = inp.files && inp.files[0];
          if (!f) { resolve(null); return; }
          const rd = new FileReader();
          rd.onload = function () { resolve(String(rd.result)); };
          rd.onerror = function () { resolve(null); };
          rd.readAsDataURL(f);
        });
        inp.addEventListener("cancel", function () { resolve(null); });
        document.body.appendChild(inp);
        inp.click();
      });
    }
    function __location() {
      // gives back { lat, lng }, or none (with a message saying why)
      return new Promise(function (resolve) {
        const no = function (why) { __toast(why); resolve(null); };
        if (typeof navigator === "undefined" || !navigator.geolocation) { no("This app cannot read location. Try Chrome."); return; }
        navigator.geolocation.getCurrentPosition(
          function (p) { resolve({ lat: p.coords.latitude, lng: p.coords.longitude }); },
          function (e) {
            no(e && e.code === 1 ? "Location is blocked. Allow it for this app, or open the page in Chrome."
              : "Could not find your location. Turn on phone location and try again.");
          },
          { timeout: 15000 }
        );
      });
    }
    async function __notify(msg) {
      const text = __show(msg);
      try {
        const local = typeof location !== "undefined" && (location.protocol === "file:" || location.protocol === "content:");
        if (!local && typeof Notification !== "undefined") {
          if (Notification.permission === "granted") { new Notification(__APP, { body: text }); return; }
          // show the message now; some phone WebViews never answer the permission question
          if (Notification.permission === "default") { const p = Notification.requestPermission(); if (p && p.catch) p.catch(function () {}); }
        }
      } catch (e) { /* fall back to a message on the screen */ }
      __toast(text);
    }
    function __toast(msg) {
      const host = document.body;
      if (!host) return;
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = __show(msg);
      el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#222;color:#fff;padding:10px 16px;border-radius:8px;font-size:15px;";
      host.appendChild(el);
      if (typeof setTimeout === "function") setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
    }
    let __token = "", __uid = "";   // who is logged in (forgotten when the app closes)
    async function __cloud(base, key, op, a) {
      let method = "POST", path = "", body;
      if (op === "logout") { if (typeof __pushOff === "function") await __pushOff(); __token = ""; __uid = ""; return null; }
      if (op === "upload") {   // a photo from camera.take(); gives back its public web address
        const m = /^data:((?:image|audio|video)\\/([\\w.+-]+))(?:;codecs=[^;]*)?;base64,(.+)$/.exec(String(a[0]));
        if (!m) throw new Error("cloud.upload needs a photo, video or voice note");
        if (m[3].length * 0.75 > 5242880) throw new Error("That file is bigger than 5 MB");
        if (!__token) throw new Error("Log in before uploading");
        const bytes = Uint8Array.from(atob(m[3]), function (c) { return c.charCodeAt(0); });
        const file = __uid + "/" + Date.now() + "." + (m[2] === "jpeg" ? "jpg" : m[2]);
        let r;
        try { r = await fetch(base + "/storage/v1/object/uploads/" + file, { method: "POST", headers: { apikey: key, Authorization: "Bearer " + __token, "Content-Type": m[1] }, body: bytes }); }
        catch (e) { throw new Error("Could not reach the server"); }
        if (!r.ok) throw new Error("Upload failed (" + r.status + ")");
        return base + "/storage/v1/object/public/uploads/" + file;
      }
      if (op === "sendCode" || op === "verifyCode") {
        const phone = String(a[0]).replace(/[\\s-]/g, "");
        if (!/^\\+\\d{8,15}$/.test(phone)) throw new Error("Write the phone number with its country code, like +2348012345678");
        path = "/auth/v1/" + (op === "sendCode" ? "otp" : "verify");
        body = op === "sendCode" ? { phone: phone } : { type: "sms", phone: phone, token: String(a[1]).trim() };
      } else if (op === "signup" || op === "login") {
        path = "/auth/v1/" + (op === "signup" ? "signup" : "token?grant_type=password");
        body = { email: a[0], password: a[1] };
      } else {
        path = "/rest/v1/" + encodeURIComponent(a[0]);
        if (op === "save") body = a[1];
        else if (op === "find") {
          method = "GET"; path += "?select=*";
          if (a[1]) { const col = String(a[1]), down = col.charAt(0) === "-"; path += "&order=" + encodeURIComponent(down ? col.slice(1) : col) + (down ? ".desc" : ".asc"); }
          if (a.length > 2) path += "&limit=" + Math.max(0, Math.floor(a[2]));
          if (a.length > 3) {   // only the rows whose columns have these values
            if (!a[3] || typeof a[3] !== "object" || Array.isArray(a[3])) throw new Error("The 4th value of cloud.find is a map, like { post_id: 5 }");
            for (const col of Object.keys(a[3])) {
              const v = a[3][col];
              path += "&" + encodeURIComponent(col) + (v === null || v === undefined ? "=is.null" : "=eq." + encodeURIComponent(String(v)));
            }
          }
        }
        else { method = op === "update" ? "PATCH" : "DELETE"; path += "?id=eq." + encodeURIComponent(a[1]); if (op === "update") body = a[2]; }
      }
      const headers = { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" };
      if (__token && path.indexOf("/auth/") !== 0) headers.Authorization = "Bearer " + __token;
      let res;
      try { res = await fetch(base + path, { method: method, headers: headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
      catch (e) { throw new Error("Could not reach the server"); }
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch (e) { data = null; }
      if (!res.ok) throw new Error((data && (data.msg || data.error_description || data.message)) || "Request failed (" + res.status + ")");
      if (op === "sendCode") return true;
      if (op === "signup" || op === "login" || op === "verifyCode") {
        __token = (data && data.access_token) || "";
        __uid = (data && data.user && data.user.id) || "";
        return __token ? a[0] : null;   // none after signup means: confirm your email first
      }
      return data;
    }
    async function __get(url, body) {
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const timer = (ctl && typeof setTimeout === "function") ? setTimeout(function () { ctl.abort(); }, 15000) : null;
      try {
        const opts = ctl ? { signal: ctl.signal } : {};
        if (body !== undefined) { opts.method = "POST"; opts.headers = { "Content-Type": "application/json" }; opts.body = JSON.stringify(body); }
        const res = await fetch(url, opts);
        if (!res.ok) throw new Error("Request failed (" + res.status + ")");
        const text = await res.text();
        try { return JSON.parse(text); } catch (e) { return text; }
      } catch (e) {
        if (e && e.name === "AbortError") throw new Error("Request timed out");
        if (e && e.name === "TypeError") throw new Error("Could not reach the server");
        throw e;
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    }
    const __APP = ${JSON.stringify(appTitle)};
    const __tables = {};
    var __tableChanged = null; // the open screen refreshes its "find" states through this
    function __defTable(name, fields) {
      const key = __APP + ":table." + name;
      const saved = __load(key, { rows: [], nextId: 1 });
      const ok = saved && Array.isArray(saved.rows) && typeof saved.nextId === "number";
      __tables[name] = { key: key, fields: fields, data: ok ? saved : { rows: [], nextId: 1 } };
    }
    function __saveRows(name, value) {
      const t = __tables[name];
      const list = Array.isArray(value) ? value : [value];
      for (const item of list) {
        if (__typeName(item) !== "map") throw new Error("save " + name + " needs a map or a list of maps");
        const row = {};
        for (const f of t.fields) {
          let v = item[f.name];
          if (v === undefined && f.name === "id" && f.type === "number") v = t.data.nextId;
          if (v === undefined) throw new Error("Missing field '" + f.name + "' for table '" + name + "'");
          if (f.type !== "any" && __typeName(v) !== f.type) throw new Error("Field '" + f.name + "' of '" + name + "' expects " + f.type + ", got " + __typeName(v));
          row[f.name] = v;
        }
        if (typeof row.id === "number" && row.id >= t.data.nextId) t.data.nextId = row.id + 1;
        t.data.rows.push(row);
      }
      __save(t.key, t.data);
      if (__tableChanged) __tableChanged(name);
    }
    function __update(name, pred, setter) {
      const t = __tables[name];
      t.data.rows.forEach(function (r) {
        if (!pred(r)) return;
        const nv = setter(r);
        for (const f of t.fields) {
          if (nv[f.name] !== undefined && f.type !== "any" && __typeName(nv[f.name]) !== f.type) throw new Error("Field '" + f.name + "' of '" + name + "' expects " + f.type + ", got " + __typeName(nv[f.name]));
        }
        Object.assign(r, nv);
      });
      __save(t.key, t.data);
      if (__tableChanged) __tableChanged(name);
    }
    function __delete(name, pred) {
      const t = __tables[name];
      t.data.rows = t.data.rows.filter(function (r) { return !pred(r); });
      __save(t.key, t.data);
      if (__tableChanged) __tableChanged(name);
    }
    function __find(name, pred, by, desc) {
      const found = __tables[name].data.rows.filter(pred).map(function (r) { return Object.assign({}, r); });
      if (by) found.sort(function (x, y) { return (desc ? -1 : 1) * __cmp(x[by], y[by]); });
      return found;
    }
    ${askGlobals}
    ${sharedJs}
    const __screens = {
${screenDefs.join(",\n")}
    };
    const __stack = [];
    let __current = null, __currentArgs = {};
    function __dark(on) { document.body.className = on ? "ib-dark" : ""; }
    function __font(name) {   // a named font is downloaded from Google Fonts (needs internet)
      const id = "ib-font-" + name.replace(/ /g, "-");
      if (!document.head || document.getElementById(id)) return;
      const l = document.createElement("link");
      l.id = id; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css?family=" + encodeURIComponent(name);
      document.head.appendChild(l);
    }
    function __tabBar(current) {
      if (!__TABS.length) return;
      let bar = document.getElementById("ib-tabs");
      if (!bar) { bar = document.createElement("nav"); bar.id = "ib-tabs"; document.body.appendChild(bar); }
      bar.innerHTML = "";
      bar.style.display = __TABS.some(function (t) { return t[0] === current; }) ? "flex" : "none";
      __TABS.forEach(function (t) {
        const b = document.createElement("button");
        b.textContent = t[1];
        if (t[0] === current) b.className = "ib-on";
        b.onclick = function () { __stack.length = 0; __mount(t[0]); };
        bar.appendChild(b);
      });
    }
    function __safeUrl(u) { u = String(u); return /^(https?:|mailto:|tel:)/i.test(u) ? u : "https://" + u; }
    const __held = {}, __controls = {}, __knobs = {};
    function __touch(el, key) {   // many fingers at once: each pointer remembers which control it holds
      el.style.touchAction = "none"; el.style.userSelect = "none";
      el.onpointerdown = function (e) {
        e.preventDefault();
        const c = __controls[key];
        __held[e.pointerId] = { key: key, box: e.currentTarget.getBoundingClientRect() };
        if (c.press) c.press(); else __steer(e);
      };
    }
    function __hold(el, key, press, release) { __controls[key] = { press: press, release: release }; __touch(el, key); }
    function __stick(parent, key, move) {
      const pad = document.createElement("div"), knob = document.createElement("div"), at = __knobs[key] || [0, 0];
      pad.style.cssText = "width:120px;height:120px;border-radius:60px;background:#8884;position:relative;flex:none";
      knob.style.cssText = "width:50px;height:50px;border-radius:25px;background:#888;position:absolute;pointer-events:none;left:" + (35 + at[0] * 35) + "px;top:" + (35 + at[1] * 35) + "px";
      pad.appendChild(knob);
      __controls[key] = { move: move };
      __touch(pad, key);
      parent.appendChild(pad);
    }
    function __steer(e) {
      const h = __held[e.pointerId];
      if (!h || !__controls[h.key] || !__controls[h.key].move) return;
      let x = (e.clientX - h.box.left - h.box.width / 2) / (h.box.width / 2), y = (e.clientY - h.box.top - h.box.height / 2) / (h.box.height / 2);
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      __knobs[h.key] = [x, y];
      __controls[h.key].move(x, y);
    }
    function __letGo(e) {
      const h = __held[e.pointerId];
      if (!h) return;
      delete __held[e.pointerId];
      const c = __controls[h.key];
      if (!c) return;
      if (c.move) { __knobs[h.key] = [0, 0]; c.move(0, 0); } else c.release();
    }
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("pointermove", __steer);
      window.addEventListener("pointerup", __letGo);
      window.addEventListener("pointercancel", __letGo);
    }
    function __cam(svg, x, y) {   // the point x, y is shown in the middle; camera 50, 50 goes back
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("transform", "translate(" + (50 - x) + " " + (50 - y) + ")");
      svg.appendChild(g);
      return g;
    }
    const __rooms = {};
    function __room(base, key, name) {   // one live connection per room (Supabase Realtime broadcast)
      name = String(name);
      if (__rooms[name]) return __rooms[name];
      const r = __rooms[name] = { on: null, queue: [], ready: false, closed: false, ref: 0 };
      const topic = "realtime:" + name;
      const say = function (to, event, payload) { r.ws.send(JSON.stringify({ topic: to, event: event, payload: payload, ref: String(++r.ref) })); };
      r.post = function (data) {
        if (r.ready) say(topic, "broadcast", { type: "broadcast", event: "ib", payload: { data: data } });
        else { r.queue.push(data); if (r.queue.length > 20) r.queue.shift(); }
      };
      const open = function () {
        r.ws = new WebSocket(base.replace(/^http/, "ws") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(key) + "&vsn=1.0.0");
        r.ws.onopen = function () {
          say(topic, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false } });
          r.beat = setInterval(function () { say("phoenix", "heartbeat", {}); }, 25000);
        };
        r.ws.onmessage = function (e) {
          let m;
          try { m = JSON.parse(e.data); } catch (x) { return; }
          if (m.topic !== topic) return;
          if (m.event === "phx_reply" && !r.ready && m.payload.status === "ok") { r.ready = true; r.queue.splice(0).forEach(r.post); }
          else if (m.event === "broadcast" && m.payload.event === "ib" && r.on && !r.closed) r.on(m.payload.payload.data);
        };
        r.ws.onclose = function () { r.ready = false; clearInterval(r.beat); if (!r.closed) setTimeout(function () { if (!r.closed) open(); }, 2000); };
      };
      open();
      return r;
    }
    // notifications while the page is closed (needs ibrion-sw.js next to the page, and https)
    let __pushOff = null;
    function __enablePush(base, key) {
      if (!__token || !("serviceWorker" in navigator) || !window.PushManager || !window.Notification) return false;
      const rpc = function (name, body) { return fetch(base + "/rest/v1/rpc/" + name, { method: "POST", headers: { apikey: key, Authorization: "Bearer " + __token, "Content-Type": "application/json" }, body: JSON.stringify(body) }); };
      Notification.requestPermission().then(async function (answer) {
        if (answer !== "granted") return;
        await navigator.serviceWorker.register("ibrion-sw.js");
        const worker = await navigator.serviceWorker.ready;
        let sub = await worker.pushManager.getSubscription();
        if (!sub) {
          const text = await (await fetch(base + "/functions/v1/push")).text();
          const bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); });
          sub = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
        }
        const j = sub.toJSON();
        await rpc("register_browser", { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth_key: j.keys.auth });
        __pushOff = function () { return rpc("remove_browser", { endpoint: j.endpoint }).catch(function () {}); };
      }).catch(function (e) { console.log("notifications: " + e.message); });
      return true;
    }
    function __send(base, key, name, data) { const r = __room(base, key, name); r.post(data); return r.ready; }
    function __leaveRooms() { Object.keys(__rooms).forEach(function (n) { const r = __rooms[n]; if (r.keep) return; r.closed = true; clearInterval(r.beat); r.ws.close(); delete __rooms[n]; }); }
    let __line = null, __callState = "off";
    function __myId() { return __uid; }
    function __callStatus() { return __callState; }
    function __setCall(state) { if (__callState !== state) { __callState = state; setTimeout(__refresh, 0); } }
    // ringing: the caller repeats "ring" on the other person's inbox until they answer
    let __me = null, __inbox = null, __ringing = null, __ringTimer = 0;
    function __caller() { return __ringing ? __ringing.from : ""; }
    function __stopRinging() { clearTimeout(__ringTimer); __ringing = null; }
    function __closeLater(r) { setTimeout(function () { if (r.on || r.keep) return; r.closed = true; clearInterval(r.beat); if (r.ws) r.ws.close(); delete __rooms[r.name]; }, 5000); }
    function __listen(base, key, name) {   // be reachable under this name while the app is open
      name = String(name);
      if (__inbox) { __inbox.keep = false; __inbox.on = null; __closeLater(__inbox); }
      __me = { base: base, key: key, name: name };
      const inbox = __inbox = __room(base, key, "ring:" + name);
      inbox.keep = true;
      inbox.on = function (m) {
        if (!m) return;
        if (m.type === "ring" && !__line) {
          __stopRinging();
          __ringing = { id: String(m.id), from: String(m.from), video: !!m.video };
          __ringTimer = setTimeout(function () { __ringing = null; __setCall("off"); }, 6000);
          __setCall("incoming");
        } else if (m.type === "cancel" && __ringing && __ringing.id === m.id) { __stopRinging(); __setCall("off"); }
      };
      return true;
    }
    function __call(base, key, name, video) {   // ring one person
      __stopRinging();
      __hangup();
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      return __open(base, key, "call:" + name + ":" + id, video, { base: base, key: key, to: String(name), id: id });
    }
    function __answer() {
      const r = __ringing;
      if (!r || !__me) return false;
      __stopRinging();
      return __open(__me.base, __me.key, "call:" + __me.name + ":" + r.id, r.video, null);
    }
    function __end() {   // the hang up button: ends a call, or says no to one that is ringing
      const r = __ringing;
      if (r && !__line && __me) {
        __stopRinging();
        const room = __room(__me.base, __me.key, "call:" + __me.name + ":" + r.id);
        room.post({ type: "bye" });
        __closeLater(room);
        __setCall("off");
        return true;
      }
      return __hangup();
    }
    function __stopCalling(line) {
      if (!line.ringer) return;
      clearInterval(line.ringer); clearTimeout(line.giveUp); line.ringer = 0;
    }
    function __open(base, key, roomName, video, target) {
      const line = __line = { pc: null, stream: null, early: [], ringer: 0, giveUp: 0, target: target };
      const room = line.room = __room(base, key, roomName);
      room.name = roomName;
      __setCall("calling");
      const ready = navigator.mediaDevices.getUserMedia({ audio: true, video: !!video }).then(function (stream) {
        if (__line !== line) { stream.getTracks().forEach(function (t) { t.stop(); }); return false; }
        line.stream = stream;
        if (video) { line.mine = __screenFor(stream, "35%"); line.mine.muted = true; __refresh(); }
        if (!target) room.post({ type: "hello" });
        else {
          const inbox = __room(target.base, target.key, "ring:" + target.to);
          inbox.name = "ring:" + target.to;
          line.inbox = inbox;
          const ring = function () { inbox.post({ type: "ring", id: target.id, from: __me ? __me.name : "Someone", video: !!video }); };
          ring();
          line.ringer = setInterval(ring, 2000);
          line.giveUp = setTimeout(function () { if (__line === line) __hangup(); }, 45000);
        }
        return true;
      }).catch(function () { if (__line === line) __hangup(); return false; });
      function peer() {
        if (line.pc) line.pc.close();
        const pc = line.pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        line.stream.getTracks().forEach(function (t) { pc.addTrack(t, line.stream); });
        pc.onicecandidate = function (e) { if (e.candidate) room.post({ type: "ice", ice: e.candidate }); };
        pc.ontrack = function (e) {
          if (line.sound && line.sound.srcObject === e.streams[0]) return;
          if (video) line.sound = __screenFor(e.streams[0], "100%");
          else { line.sound = new Audio(); line.sound.srcObject = e.streams[0]; }
          const p = line.sound.play();
          if (p) p.catch(function () {});
          __refresh();
        };
        pc.onconnectionstatechange = function () {
          if (pc.connectionState === "connected") __setCall("connected");
          else if (pc.connectionState === "failed") __setCall("failed");
        };
        return pc;
      }
      let queue = ready;   // messages are handled one at a time, in order
      room.on = function (m) {
        queue = queue.then(async function (ok) {
          if (__line !== line || !line.stream || !m) return true;
          if (m.type === "hello") {
            __stopCalling(line);
            const pc = peer();
            await pc.setLocalDescription(await pc.createOffer());
            room.post({ type: "offer", sdp: pc.localDescription });
          } else if (m.type === "offer") {
            const pc = peer();
            await pc.setRemoteDescription(m.sdp);
            await pc.setLocalDescription(await pc.createAnswer());
            room.post({ type: "answer", sdp: pc.localDescription });
            line.early.splice(0).forEach(function (i) { pc.addIceCandidate(i).catch(function () {}); });
          } else if (m.type === "answer" && line.pc) {
            await line.pc.setRemoteDescription(m.sdp);
            line.early.splice(0).forEach(function (i) { line.pc.addIceCandidate(i).catch(function () {}); });
          } else if (m.type === "ice") {
            if (line.pc && line.pc.remoteDescription) await line.pc.addIceCandidate(m.ice);
            else line.early.push(m.ice);
          } else if (m.type === "bye") __hangup(true);
          return true;
        }).catch(function () { return true; });
      };
      return true;
    }
    function __screenFor(stream, width) {
      const v = document.createElement("video");
      v.srcObject = stream; v.autoplay = true; v.setAttribute("playsinline", ""); v.style.width = width;
      return v;
    }
    function __callView(parent) {   // the other person, then you (small); empty when there is no video call
      if (!__line) return;
      for (const v of [__line.sound, __line.mine]) {
        if (!v || !v.style || !v.style.width) continue;
        parent.appendChild(v);
        const p = v.play && v.play();
        if (p) p.catch(function () {});
      }
    }
    function __hangup(quiet) {
      const line = __line;
      if (!line) return true;
      __line = null;
      if (line.ringer && line.inbox) line.inbox.post({ type: "cancel", id: line.target.id });
      __stopCalling(line);
      if (!quiet) line.room.post({ type: "bye" });
      if (line.pc) line.pc.close();
      if (line.stream) line.stream.getTracks().forEach(function (t) { t.stop(); });
      line.room.on = null;
      __closeLater(line.room);
      for (const v of [line.sound, line.mine]) if (v && v.remove) v.remove();
      __setCall("off");
      return true;
    }
    // built-in characters, drawn on a 0 to 10 square: circles and round-ended lines ("" = your colour, "d" = darker)
    const __models = {"person":[["l","#1E293B",4.3,6.3,3.9,9.5,1.1],["l","#1E293B",5.7,6.3,6.1,9.5,1.1],["l","#0F172A",3.9,9.6,3.3,9.6,0.7],["l","#0F172A",6.1,9.6,6.7,9.6,0.7],["l","d",3.8,3.9,2.7,6,0.8],["l","d",6.2,3.9,7.3,6,0.8],["c","#C68642",2.7,6.2,0.45],["c","#C68642",7.3,6.2,0.45],["l","",5,4.2,5,6,2.7],["l","#C68642",5,2.7,5,3.2,0.8],["c","#1F130A",5,1.55,1.3],["c","#C68642",5,1.85,1.15]],"dog":[["l","",2.2,5.6,0.9,3.8,0.6],["l","d",3.2,7,2.8,9.4,0.8],["l","d",6.6,7,6.3,9.4,0.8],["l","",3.2,6.3,6.4,6.3,2.6],["l","",3.8,7,4,9.5,0.85],["l","",7,7,7.3,9.5,0.85],["l","",6.6,5.8,7.6,4.4,1.7],["c","",7.8,3.9,1.35],["l","",8.2,4.3,9.4,4.4,1.1],["l","d",7.1,3.1,6.5,5,0.85]]};
    function __svg(svg, tag, attrs) {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      svg.appendChild(el); return el;
    }
    function __rgb(hex, light, fog) {   // shade a colour, then fade it into the haze (fog 0 to 1)
      const n = parseInt(String(hex).slice(1), 16), haze = [186, 230, 253];
      return "rgb(" + [16, 8, 0].map(function (bits, i) { return Math.round(((n >> bits) & 255) * light * (1 - fog) + haze[i] * fog); }).join(",") + ")";
    }
    function __model(svg, name, left, top, size, color, fog) {
      const px = function (v) { return left + v / 10 * size; }, py = function (v) { return top + v / 10 * size; };
      (__models[name] || []).forEach(function (p) {
        const fill = p[1] === "" ? __rgb(color, 1, fog) : p[1] === "d" ? __rgb(color, 0.65, fog) : __rgb(p[1], 1, fog);
        if (p[0] === "c") __svg(svg, "circle", { cx: px(p[2]), cy: py(p[3]), r: p[4] / 10 * size, fill: fill });
        else __svg(svg, "line", { x1: px(p[2]), y1: py(p[3]), x2: px(p[4]), y2: py(p[5]), stroke: fill, "stroke-width": p[6] / 10 * size, "stroke-linecap": "round" });
      });
    }
    // a walkable 3D world: blocks are [x, z, width, height, depth, "#color"] standing on flat ground
    const __solids = {"person":[[-0.17,0,0.22,0.8,0.24,0,"#1E293B"],[0.17,0,0.22,0.8,0.24,0,"#1E293B"],[0,0,0.62,0.65,0.34,0.8,""],[-0.42,0,0.17,0.62,0.2,0.82,"d"],[0.42,0,0.17,0.62,0.2,0.82,"d"],[0,0,0.36,0.35,0.34,1.45,"#C68642"]],"dog":[[-0.4,-0.15,0.14,0.45,0.14,0,"d"],[-0.4,0.15,0.14,0.45,0.14,0,"d"],[0.35,-0.15,0.14,0.45,0.14,0,"d"],[0.35,0.15,0.14,0.45,0.14,0,"d"],[0,0,1.05,0.42,0.46,0.45,""],[-0.6,0,0.14,0.45,0.12,0.75,"d"],[0.62,0,0.42,0.42,0.4,0.72,""],[0.92,0,0.24,0.2,0.24,0.74,"d"],[0.55,-0.17,0.14,0.2,0.08,1.14,"d"],[0.55,0.17,0.14,0.2,0.08,1.14,"d"]]};
    let __glide = null;
    function __world(svg, blocks, cx, cz, turn) {   // the camera glides to its new place instead of jumping
      const g = __svg(svg, "g", {});
      if (typeof requestAnimationFrame !== "function") return __scene(g, blocks, cx, cz, turn);
      if (!__glide || Math.hypot(cx - __glide.x, cz - __glide.z) > 4) __glide = { x: cx, z: cz, turn: turn };
      let last = null, shown = false;
      const step = function (now) {
        if (shown && !g.isConnected) return;   // the screen was drawn again
        const k = last === null ? 0 : 1 - Math.exp(-(now - last) / 70);
        last = now; shown = true;
        __glide.x += (cx - __glide.x) * k; __glide.z += (cz - __glide.z) * k; __glide.turn += (turn - __glide.turn) * k;
        const done = Math.abs(cx - __glide.x) + Math.abs(cz - __glide.z) + Math.abs(turn - __glide.turn) / 30 < 0.01;
        if (done) __glide = { x: cx, z: cz, turn: turn };
        while (g.firstChild) g.removeChild(g.firstChild);
        __scene(g, blocks, __glide.x, __glide.z, __glide.turn);
        if (!done) requestAnimationFrame(step);
      };
      __scene(g, blocks, __glide.x, __glide.z, __glide.turn);
      requestAnimationFrame(step);
    }
    function __scene(svg, blocks, cx, cz, turn) {
      const eye = 2, t = turn * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      const see = function (p) { const dx = p[0] - cx, dz = p[2] - cz; return [dx * c - dz * s, p[1], dx * s + dz * c]; };
      const screen = function (p) { return [50 + p[0] / p[2] * 60, 50 + (eye - p[1]) / p[2] * 60]; };
      const poly = function (corners, hex, light, fog) {
        const v = corners.map(see), cut = [];
        v.forEach(function (p, i) {   // cut away what is behind the eye
          const q = v[(i + 1) % v.length];
          if (p[2] >= 0.2) cut.push(p);
          if ((p[2] >= 0.2) !== (q[2] >= 0.2)) { const k = (0.2 - p[2]) / (q[2] - p[2]); cut.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 0.2]); }
        });
        if (cut.length > 2) __svg(svg, "polygon", { points: cut.map(function (p) { return screen(p).join(","); }).join(" "), fill: __rgb(hex, light, fog) });
      };
      for (let i = 0; i < 25; i++) __svg(svg, "rect", { x: 0, y: i * 2, width: 100, height: 2.3, fill: __rgb("#3B82F6", 1, i / 25) });
      for (let i = 0; i < 25; i++) __svg(svg, "rect", { x: 0, y: 50 + i * 2, width: 100, height: 2.3, fill: __rgb("#4D7C0F", 1 - i * 0.01, Math.max(0, 0.7 - i * 0.08)) });
      // paving lines on the ground, so you can feel yourself moving
      for (let k = -24; k <= 24; k += 4) {
        const gx = Math.round(cx / 4) * 4 + k, gz = Math.round(cz / 4) * 4 + k;
        poly([[gx, 0, cz - 24], [gx + 0.08, 0, cz - 24], [gx + 0.08, 0, cz + 24], [gx, 0, cz + 24]], "#84CC16", 0.8, 0.2);
        poly([[cx - 24, 0, gz], [cx + 24, 0, gz], [cx + 24, 0, gz + 0.08], [cx - 24, 0, gz + 0.08]], "#84CC16", 0.8, 0.2);
      }
      const gap = function (b) { return Math.hypot(Math.max(Math.abs(b[0] - cx) - b[2] / 2, 0), Math.max(Math.abs(b[1] - cz) - b[4] / 2, 0)); };
      blocks.forEach(function (b) {   // soft ground shadows, all under everything else
        const w = b[2] * 0.6, d = b[4] * 0.6;
        poly([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [b[0] + 0.3 + Math.cos(i * Math.PI / 4) * w, 0, b[1] - 0.2 + Math.sin(i * Math.PI / 4) * d]; }), "#365314", 1, Math.min(gap(b) / 60, 0.6));
      });
      blocks.slice().sort(function (p, q) { return gap(q) - gap(p); }).forEach(function (b) {
        const x0 = b[0] - b[2] / 2, x1 = b[0] + b[2] / 2, z0 = b[1] - b[4] / 2, z1 = b[1] + b[4] / 2, h = b[3];
        const hex = String(b[5] || "#94A3B8"), fog = Math.min(gap(b) / 50, 0.75);
        if (b[6]) {   // a person or animal that always faces you
          const p = see([b[0], 0, b[1]]);
          if (p[2] < 0.5) return;
          if (__solids[b[6]]) {   // a solid figure made of boxes, drawn far faces first
            const k = h / 1.8, faces = [];
            __solids[b[6]].forEach(function (q) {
              const x0 = b[0] + (q[0] - q[2] / 2) * k, x1 = x0 + q[2] * k, z0 = b[1] + (q[1] - q[4] / 2) * k, z1 = z0 + q[4] * k, y0 = q[5] * k, y1 = y0 + q[3] * k;
              const col = q[6] === "" || q[6] === "d" ? hex : q[6], dim = q[6] === "d" ? 0.65 : 1;
              const add = function (seen, light, pts) {
                if (seen) faces.push([pts.reduce(function (sum, v) { const r = see(v); return sum + r[0] * r[0] + (r[1] - eye) * (r[1] - eye) + r[2] * r[2]; }, 0), pts, col, light * dim]);
              };
              add(cz < z0, 0.9, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]);
              add(cz > z1, 0.62, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
              add(cx < x0, 0.75, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
              add(cx > x1, 0.52, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]);
              add(eye > y1, 1, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
            });
            faces.sort(function (p, q) { return q[0] - p[0]; }).forEach(function (f) { poly(f[1], f[2], f[3], fog); });
          } else __svg(svg, "polygon", { points: b[6].map(function (q) { return screen([p[0] + (q[0] / 10 - 0.5) * b[2], (1 - q[1] / 10) * h, p[2]]).join(","); }).join(" "), fill: __rgb(hex, 1, fog), "stroke-linejoin": "round", stroke: __rgb(hex, 0.6, fog), "stroke-width": 0.4 });
          return;
        }
        const wall = function (seen, light, ax, az, bx, bz) {
          if (!seen) return;
          const at = function (u, y) { return [ax + (bx - ax) * u, y, az + (bz - az) * u]; };
          poly([at(0, 0), at(1, 0), at(1, h), at(0, h)], hex, light, fog);
          if (h < 2.5) return;
          const cols = Math.max(1, Math.floor(Math.hypot(bx - ax, bz - az)));
          for (let y = 1; y + 0.8 < h; y += 1.4) for (let i = 0; i < cols; i++) {   // windows
            const u0 = (i + 0.25) / cols, u1 = (i + 0.75) / cols;
            poly([at(u0, y), at(u1, y), at(u1, y + 0.8), at(u0, y + 0.8)], "#1E3A8A", light + 0.15, fog);
          }
        };
        wall(cz < z0, 0.9, x0, z0, x1, z0);
        wall(cz > z1, 0.62, x0, z1, x1, z1);
        wall(cx < x0, 0.75, x0, z0, x0, z1);
        wall(cx > x1, 0.52, x1, z0, x1, z1);
        if (eye > h) poly([[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], hex, 1, fog);
      });
    }
    function __shape(svg, kind, a, color, extra) {   // positions are from 0 to 100
      if (kind === "world") return __world(svg, a[0], a[1], a[2], a[3]);
      if (kind === "polygon") kind = "triangle";
      if (kind === "figure" && typeof a[0] === "string") return __model(svg, a[0], a[1] - a[3] / 2, a[2] - a[3] / 2, a[3], color, 0);
      if (kind === "figure") {   // your own outline, points from 0 to 10, placed with its middle at x, y
        kind = "triangle";
        a = (a[0] || []).reduce(function (all, p) { return all.concat([a[1] + (p[0] / 10 - 0.5) * a[3], a[2] + (p[1] / 10 - 0.5) * a[3]]); }, []);
      }
      if (kind === "sprite") {
        const ns = "http://www.w3.org/2000/svg", w = Math.max(0, a[3]), h = Math.max(0, a[4]);
        const frames = Math.max(1, Math.floor(extra.frames)), f = ((Math.floor(extra.frame) % frames) + frames) % frames;
        if (frames > 1 || extra.rotate) {
          const g = document.createElementNS(ns, "g"), box = document.createElementNS(ns, "svg"), pic = document.createElementNS(ns, "image");
          if (extra.rotate) g.setAttribute("transform", "rotate(" + extra.rotate + " " + (a[1] + w / 2) + " " + (a[2] + h / 2) + ")");
          const b = { x: a[1], y: a[2], width: w, height: h, viewBox: f + " 0 1 1", preserveAspectRatio: "none" };
          for (const k in b) box.setAttribute(k, b[k]);
          const p = { href: a[0], x: 0, y: 0, width: frames, height: 1, preserveAspectRatio: "none" };
          for (const k in p) pic.setAttribute(k, p[k]);
          box.appendChild(pic); g.appendChild(box); svg.appendChild(g);
          return;
        }
        const img = document.createElementNS("http://www.w3.org/2000/svg", "image");
        const set = { href: a[0], x: a[1], y: a[2], width: Math.max(0, a[3]), height: Math.max(0, a[4]) };
        for (const k in set) img.setAttribute(k, set[k]);
        svg.appendChild(img);
        return;
      }
      const el = document.createElementNS("http://www.w3.org/2000/svg", kind === "label" ? "text" : kind === "triangle" ? "polygon" : kind);
      const set = function (names, values) { names.forEach(function (n, i) { el.setAttribute(n, values[i]); }); };
      if (kind === "circle") set(["cx", "cy", "r", "fill"], [a[0], a[1], a[2], color]);
      else if (kind === "rect") set(["x", "y", "width", "height", "fill"], [a[0], a[1], a[2], a[3], color]);
      else if (kind === "triangle") set(["points", "fill"], [a.join(" "), color]);
      else if (kind === "line") set(["x1", "y1", "x2", "y2", "stroke", "stroke-width"], [a[0], a[1], a[2], a[3], color, 1]);
      else { set(["x", "y", "fill", "font-size", "text-anchor"], [a[0], a[1], color, 7, "middle"]); el.textContent = String(a[2]); }
      svg.appendChild(el);
    }
    let __audio = null;
    function __sound(name) {   // beep, coin, win, boom, or the address of a sound file
      try {
        const tunes = { beep: [660], coin: [988, 1319], win: [523, 659, 784, 1047], boom: [110, 70] };
        if (!tunes.hasOwnProperty(name)) { const p = new Audio(name).play(); if (p && p.catch) p.catch(function () {}); return; }
        __audio = __audio || new (window.AudioContext || window.webkitAudioContext)();
        if (__audio.resume) __audio.resume();
        tunes[name].forEach(function (f, i) {
          const o = __audio.createOscillator(), g = __audio.createGain(), t = __audio.currentTime + i * 0.09;
          o.frequency.value = f; o.type = name === "boom" ? "sawtooth" : "square"; g.gain.value = 0.08;
          o.connect(g); g.connect(__audio.destination); o.start(t); o.stop(t + 0.09);
        });
      } catch (e) { /* no sound on this device */ }
    }
    const __swipes = {};
    (function () {
      if (typeof document === "undefined" || !document.addEventListener) return;
      const starts = {};   // one start point for each finger
      const go = function (d) { if (__swipes[d]) __swipes[d](); };
      document.addEventListener("touchstart", function (e) {
        Array.from(e.changedTouches).forEach(function (t) {
          // a finger on a button, box or joystick is not a swipe
          let el = t.target, busy = false;
          while (el && el !== document.body) { if (el.tagName === "BUTTON" || el.tagName === "INPUT" || (el.style && el.style.touchAction === "none")) busy = true; el = el.parentNode; }
          if (!busy) starts[t.identifier] = { x: t.clientX, y: t.clientY };
        });
      }, { passive: true });
      document.addEventListener("touchend", function (e) {
        Array.from(e.changedTouches).forEach(function (t) {
          const from = starts[t.identifier];
          delete starts[t.identifier];
          if (!from) return;
          const dx = t.clientX - from.x, dy = t.clientY - from.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
          go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
        });
      });
      document.addEventListener("keydown", function (e) { if (e.key && e.key.indexOf("Arrow") === 0) go(e.key.slice(5).toLowerCase()); });
    })();
    const __timers = [];
    function __every(seconds, fn) {
      if (seconds >= 0.1 || typeof requestAnimationFrame !== "function") { __timers.push(setInterval(fn, seconds * 1000)); return; }
      // fast timers follow the screen's own refresh, and catch up if the screen is slower
      const timer = { frames: true, stopped: false };
      let last = null, waited = 0;
      function step(now) {
        if (timer.stopped) return;
        if (last !== null) waited += Math.min(now - last, 100);
        last = now;
        while (waited >= seconds * 1000 - 1 && !timer.stopped) { waited -= seconds * 1000; fn(); }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      __timers.push(timer);
    }
    const __videos = {}, __rails = {};
    function __video(parent, id, src, autoplay, loop, tag) {   // the same player is kept while the screen redraws
      const key = __page + id + "|" + src;
      let v = __videos[key];
      if (!v) {
        v = __videos[key] = document.createElement(tag || "video");
        v.src = src; v.controls = true; v.loop = loop; v.style.width = "100%";
        v.setAttribute("playsinline", "");
        if (autoplay) { v.autoplay = true; v.muted = true; }   // browsers only autoplay without sound
      }
      parent.appendChild(v);
    }
    let __page = "", __atBottom = null, __endSeen = -1;
    const __watchers = {};
    function __bottom(size) {   // once for each length of the content
      if (__atBottom && size !== __endSeen) { __endSeen = size; __atBottom(); }
    }
    if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("scroll", function () {
      const page = document.documentElement;
      if (window.innerHeight + window.scrollY >= page.scrollHeight - 120) __bottom(page.scrollHeight);
    });
    function __pager(el, key) {   // full-height pages that snap; only the video on screen plays
      el.style.height = "75vh"; el.style.overflowY = "auto"; el.style.scrollSnapType = "y mandatory"; el.style.gap = "0";
      el.onscroll = function () {
        __rails[key] = el.scrollTop;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) __bottom(el.scrollHeight);
      };
      setTimeout(function () {
        el.scrollTop = __rails[key] || 0;
        if (typeof IntersectionObserver === "undefined") return;
        if (__watchers[key]) __watchers[key].disconnect();
        const watch = __watchers[key] = new IntersectionObserver(function (seen) {
          seen.forEach(function (s) {
            if (!s.isIntersecting) return s.target.pause();
            s.target.muted = s.target.muted || !s.target.dataset.touched;
            const playing = s.target.play();
            if (playing) playing.catch(function () {});
          });
        }, { root: el, threshold: 0.6 });
        el.querySelectorAll("video").forEach(function (v) { v.autoplay = false; watch.observe(v); });
      }, 0);
    }
    function __rail(el, key) {   // a sideways list: scrolls, and stays where it was after a redraw
      el.style.overflowX = "auto";
      el.onscroll = function () { __rails[key] = el.scrollLeft; };
      setTimeout(function () { el.scrollLeft = __rails[key] || 0; }, 0);
    }
    let __s3dRunning = false;
    function __scene3d(el, spec) {
      el.__spec = spec;
      el.style.display = "block"; el.style.width = "100%"; el.style.height = "60vh"; el.style.overflow = "hidden";
      if (__s3dRunning || typeof requestAnimationFrame !== "function") return;
      __s3dRunning = true;
      const base = "https://cdn.jsdelivr.net/npm/three@0.160.0/";
      Promise.all([import(base + "+esm"), import(base + "examples/jsm/loaders/GLTFLoader.js/+esm")]).then(function (libs) {
        const T = libs[0], loader = new libs[1].GLTFLoader(), live = new Map(), files = new Map();
        function file(path) {
          if (!files.has(path)) files.set(path, new Promise(function (ok, no) { loader.load(path, ok, undefined, no); }));
          return files.get(path);
        }
        function start(el) {
          const st = { renderer: new T.WebGLRenderer({ antialias: true, alpha: true }), scene: new T.Scene(), cam: new T.PerspectiveCamera(45, 1, 0.1, 500), sun: new T.DirectionalLight(0xffffff, 3), models: [], w: 0, h: 0 };
          // soft real shadows and a haze far away
          st.renderer.shadowMap.enabled = true;
          st.renderer.shadowMap.type = T.PCFSoftShadowMap;
          st.scene.fog = new T.Fog(0xbae6fd, 20, 48);
          st.sun.castShadow = true;
          st.sun.shadow.mapSize.set(1024, 1024);
          st.sun.shadow.bias = -0.002;
          Object.assign(st.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
          st.scene.add(st.sun, new T.HemisphereLight(0xffffff, 0x88aa77, 2.2));
          el.appendChild(st.renderer.domElement);
          live.set(el, st);
          return st;
        }
        function draw(el) {
          const st = live.get(el) || start(el), spec = el.__spec, w = el.clientWidth, h = el.clientHeight;
          if (!spec || !w || !h) return;
          if (w !== st.w || h !== st.h) { st.w = w; st.h = h; st.renderer.setSize(w, h); st.cam.aspect = w / h; st.cam.updateProjectionMatrix(); }
          const c = spec.cam, az = spec.sun[0] * Math.PI / 180, up = spec.sun[1] * Math.PI / 180;
          st.cam.position.set(c[0], c[1], c[2]); st.cam.lookAt(c[3], c[4], c[5]);
          st.sun.position.set(Math.cos(up) * Math.sin(az), Math.sin(up), Math.cos(up) * Math.cos(az)).multiplyScalar(30);
          spec.models.forEach(function (m, i) {
            let slot = st.models[i];
            if (!slot || slot.path !== m[0]) {
              if (slot) st.scene.remove(slot.node);
              const node = new T.Group();
              slot = st.models[i] = { path: m[0], node: node, mixer: null };
              const made = slot;
              st.scene.add(node);
              file(m[0]).then(function (g) { const copy = g.scene.clone(true); copy.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); node.add(copy);
                if (g.animations.length) { made.mixer = new T.AnimationMixer(copy); g.animations.forEach(function (a) { made.mixer.clipAction(a).play(); }); } }).catch(function () { el.setAttribute("title", "Could not load " + m[0]); console.log("Could not load " + m[0]); });
            }
            slot.node.position.set(m[1], m[2], m[3]); slot.node.rotation.y = m[4] * Math.PI / 180;
          });
          while (st.models.length > spec.models.length) st.scene.remove(st.models.pop().node);
          const now = performance.now(), dt = Math.min((now - (st.last || now)) / 1000, 0.1);
          st.last = now;
          st.models.forEach(function (m) { if (m.mixer) m.mixer.update(dt); });
          st.renderer.render(st.scene, st.cam);
        }
        (function frame() {
          document.querySelectorAll("ib-scene3d").forEach(draw);
          live.forEach(function (st, el) { if (!el.isConnected) { st.renderer.dispose(); st.renderer.forceContextLoss(); st.renderer.domElement.remove(); live.delete(el); } });
          requestAnimationFrame(frame);
        })();
      }).catch(function () { __s3dRunning = false; console.log("3D needs the internet the first time"); });
    }
    function __webview(el, address) {
      let url = String(address).trim();
      if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
      if (!/^https?:\\/\\//i.test(url)) url = "about:blank";
      let own = false;
      try { own = new URL(url).origin === location.origin; } catch (e) {}
      el.setAttribute("sandbox", "allow-scripts allow-forms allow-popups" + (own ? "" : " allow-same-origin"));
      el.setAttribute("src", url);
      el.style.width = "100%"; el.style.height = "65vh"; el.style.border = "0";
    }
    function __patch(old, fresh) {   // change only what is different, so nothing flickers
      const next = Array.from(fresh.childNodes);
      next.forEach(function (b, i) {
        const a = old.childNodes[i];
        if (!a) { old.appendChild(b); return; }
        if (a.nodeName !== b.nodeName) { old.replaceChild(b, a); return; }
        if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
        Array.from(a.attributes).forEach(function (x) { if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); });
        Array.from(b.attributes).forEach(function (x) { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
        a.onclick = b.onclick;
        a.onpointerdown = b.onpointerdown;
        a.oninput = b.oninput; a.onchange = b.onchange; a.onkeydown = b.onkeydown;
        if ((a.nodeName === "INPUT" || a.nodeName === "TEXTAREA") && a.type !== "file") { if (a.value !== b.value) a.value = b.value; a.checked = b.checked; }
        if (a.nodeName === "IB-SCENE3D") { a.__spec = b.__spec; return; }
        __patch(a, b);
        if (a.nodeName === "SELECT") a.value = b.value;
      });
      while (old.childNodes.length > next.length) old.removeChild(old.lastChild);
    }
    function __mount(name, args) { __timers.splice(0).forEach(function (t) { if (t && t.frames) t.stopped = true; else clearInterval(t); }); Object.keys(__swipes).forEach(function (d) { delete __swipes[d]; }); __atBottom = null; __endSeen = -1; Object.keys(__rails).forEach(function (k) { delete __rails[k]; }); __micStop(); __hangup(); __leaveRooms(); [__held, __controls, __knobs].forEach(function (o) { Object.keys(o).forEach(function (k) { delete o[k]; }); }); Object.keys(__videos).forEach(function (k) { __videos[k].pause(); delete __videos[k]; }); __current = name; __currentArgs = args || {}; __sync = null; __tableChanged = null; __screens[name](document.getElementById("app"), __currentArgs); if (document.documentElement && document.documentElement.style) document.documentElement.style.touchAction = (__swipes.up || __swipes.down) ? "none" : (__swipes.left || __swipes.right) ? "pan-y" : ""; __tabBar(name); }
    function __go(name, args) { __stack.push({ name: __current, args: __currentArgs }); __mount(name, args); }
    function __back() { if (__stack.length > 0) { const prev = __stack.pop(); __mount(prev.name, prev.args); } }
    const __TABS = ${JSON.stringify((statements.find(x => x.kind === "tabs") || { entries: [] }).entries.map(e => [e.screen, e.label])).replace(/</g, "\\u003c")};
    ${startScreen ? `__mount(${startScreen});` : ""}
  </script>
</body>
</html>`;
}

// ============================================================
// 5b. M5: MODULE LOADER (Node only: reads imported .box files)
// ============================================================
// ---- Packages --------------------------------------------------
// A package is a folder  packages/<name>/  with a package.box file:
//   package "boxmaps" version "1.2.0"
//   uses geometry "1.0"
// 'import pkg boxmaps' loads packages/boxmaps/main.box; 'import pkg boxmaps.extra' loads packages/boxmaps/extra.box
function parseManifest(text, file) {
  const m = { name: null, version: null, uses: [] };
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) return;
    const at = `${path.basename(path.dirname(file))}/package.box line ${i + 1}`;
    let mt;
    if ((mt = line.match(/^package\s+"([^"]+)"\s+version\s+"(\d+(?:\.\d+){0,2})"$/))) { m.name = mt[1]; m.version = mt[2]; }
    else if ((mt = line.match(/^uses\s+([A-Za-z_][A-Za-z0-9_]*)\s+"(\d+(?:\.\d+){0,2})"$/))) m.uses.push({ name: mt[1], version: mt[2] });
    else throw new IbrionError(`${at}: cannot read '${line}'. Write: package "name" version "1.0.0"  or  uses othername "1.0"`);
  });
  if (!m.name) throw new IbrionError(`${path.basename(path.dirname(file))}/package.box must start with: package "name" version "1.0.0"`);
  return m;
}
function versionParts(v) { const a = v.split(".").map(Number); while (a.length < 3) a.push(0); return a; }
// same major version, and installed is at least the wanted version
function versionOk(installed, wanted) {
  const a = versionParts(installed), b = versionParts(wanted);
  if (a[0] !== b[0]) return false;
  for (let i = 1; i < 3; i++) { if (a[i] > b[i]) return true; if (a[i] < b[i]) return false; }
  return true;
}
function findPackageDir(fromDir, name) {
  let dir = fromDir;
  while (true) {
    const cand = path.join(dir, "packages", name);
    if (fs.existsSync(path.join(cand, "package.box"))) return cand;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
function checkPackage(pkgDir, name, line, seen = []) {
  const manifestFile = path.join(pkgDir, "package.box");
  const man = parseManifest(fs.readFileSync(manifestFile, "utf-8"), manifestFile);
  if (man.name !== name) throw new IbrionError(`Package folder '${name}' has a package.box named '${man.name}'. They must match`, line);
  if (seen.includes(name)) throw new IbrionError(`Packages need each other in a circle: ${[...seen, name].join(" -> ")}`, line);
  for (const dep of man.uses) {
    const depDir = findPackageDir(path.dirname(pkgDir), dep.name) || findPackageDir(pkgDir, dep.name);
    if (!depDir) throw new IbrionError(`Package '${name}' needs '${dep.name}' ${dep.version}, but '${dep.name}' is not installed (expected packages/${dep.name}/)`, line);
    const depMan = checkPackage(depDir, dep.name, line, [...seen, name]);
    if (!versionOk(depMan.version, dep.version)) {
      throw new IbrionError(`Package '${name}' needs '${dep.name}' ${dep.version}, but version ${depMan.version} is installed`, line);
    }
  }
  return man;
}
function resolvePackageFile(fromDir, parts, line) {
  const name = parts[0];
  const pkgDir = findPackageDir(fromDir, name);
  if (!pkgDir) throw new IbrionError(`Cannot find package '${name}' (expected packages/${name}/package.box)`, line);
  checkPackage(pkgDir, name, line);
  const rel = parts.length > 1 ? parts.slice(1) : ["main"];
  const file = path.join(pkgDir, ...rel) + ".box";
  if (!fs.existsSync(file)) throw new IbrionError(`Package '${name}' has no file '${rel.join("/")}.box'`, line);
  return file;
}

function loadProgram(filePath, stack = [], cache = new Map()) {
  const abs = path.resolve(filePath);
  if (cache.has(abs)) return cache.get(abs);
  if (stack.includes(abs)) {
    const chain = [...stack, abs].map(p => path.basename(p, ".box")).join(" -> ");
    throw new IbrionError(`Circular import: ${chain}`);
  }
  const ast = parse(tokenize(fs.readFileSync(abs, "utf-8")));
  for (const s of ast) {
    if (s.kind !== "import") continue;
    let modPath;
    if (s.pkg) {
      modPath = resolvePackageFile(path.dirname(abs), s.parts, s.line);
    } else {
      modPath = path.join(path.dirname(abs), ...s.parts) + ".box";
      if (!fs.existsSync(modPath)) {
        throw new IbrionError(`Cannot find module '${s.parts.join(".")}' (expected ${s.parts.join("/")}.box next to the importing file)`, s.line);
      }
    }
    try {
      s.module = { path: modPath, stmts: loadProgram(modPath, [...stack, abs], cache) };
    } catch (e) {
      if (e instanceof IbrionError && !/^Circular import/.test(e.message) && !/^in module/.test(e.message)) {
        throw new IbrionError(`in module '${s.parts.join(".")}': ${e.message}`);
      }
      throw e;
    }
    // A file can only be imported if its header says `share` (or, older style, it has a `share` name)
    const modAst = s.module.stmts;
    const importable = (modAst.header && modAst.header.shared) || modAst.some(m => m.shared);
    if (!importable) {
      throw new IbrionError(`Module '${s.parts.join(".")}' is private. Add 'share' to the top of that file: I ibrion and share I`, s.line);
    }
  }
  cache.set(abs, ast);
  return ast;
}

// ============================================================
// 6. STAGE 5: AUTOMATED .box / .expected FOLDER TESTER
// ============================================================
function runFolderTests(dirPath) {
  // [FIXED] Ensure folder exists before calling readdirSync
  if (!fs.existsSync(dirPath)) {
    throw new IbrionError(`Test folder not found: ${dirPath}`);
  }
  const files = fs.readdirSync(dirPath).filter(f => f.endsWith(".box"));
  let passed = 0, failed = 0;

  for (const file of files) {
    const base = file.slice(0, -4);
    const boxFile = path.join(dirPath, file);
    const expFile = path.join(dirPath, base + ".expected");
    if (!fs.existsSync(expFile)) continue;

    const src = fs.readFileSync(boxFile, "utf-8");
    const expected = fs.readFileSync(expFile, "utf-8").trim().replace(/\r\n/g, "\n");
    const lines = [];

    try {
      const ast = loadProgram(boxFile);
      typecheck(ast);
      const inFile = path.join(dirPath, base + ".input");
      const answers = fs.existsSync(inFile) ? fs.readFileSync(inFile, "utf-8").replace(/\r\n/g, "\n").split("\n") : [];
      if (answers.length && answers[answers.length - 1] === "") answers.pop();
      run(ast, (out) => lines.push(out), () => (answers.length ? answers.shift() : null));
    } catch (err) {
      lines.push("ERROR: " + err.message);
    }

    const actual = lines.join("\n").trim();
    if (actual === expected) {
      console.log(`PASS: ${file}`);
      passed++;
    } else {
      console.log(`FAIL: ${file}\n  Expected:\n${expected}\n  Got:\n${actual}`);
      failed++;
    }
  }
  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

// ============================================================
// 7. CLI ENTRY POINT
// ============================================================
// Runs the command line. (Used on the main thread, and inside the big-stack worker below.)
function cliMain(args) {
  try {
    if (args[0] === "--test") {
      runFolderTests(args[1] || "tests");
    } else {
      // [FIXED] Handle `--web` regardless of argument order (`node ibrion.js --web app.box` or `node ibrion.js app.box --web`)
      const webFlag = args.includes("--web");
      const kotlinFlag = args.includes("--kotlin");
      const fileArg = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--pkg" && args[i - 1] !== "--android");
      if (!fileArg) throw new IbrionError("Missing .box file path");

      const ast = loadProgram(fileArg);
      const warnings = [];
      terminalRequests = !process.argv.some((a) => a === "--web" || a === "--android" || a === "--kotlin");
    typecheck(ast, warnings);
      warnings.forEach(w => console.error("Warning: " + w));

      const androidIdx = args.indexOf("--android");
      if (androidIdx >= 0) {
        // a whole Android project (Gradle files + your app) in a folder
        const outDir = args[androidIdx + 1];
        if (!outDir || outDir.startsWith("--")) throw new IbrionError("Write a folder after --android, like: --android myproject");
        const pkgI = args.indexOf("--pkg");
        const { writeAndroidProject } = require("./ibrion_android.js");
        const res = writeAndroidProject(ast, outDir, { sourceDir: path.dirname(fileArg), pkg: pkgI >= 0 ? args[pkgI + 1] : undefined, engine: { tokenize, parse, STYLE_COLORS, CALC_CONSTANTS, fromB } });
        console.log(`Android project written to ${outDir} (${res.files.length} files, package ${res.pkg}).`);
        console.log(`Next: open that folder in Android Studio (Open, not New Project) and press Run. See ${path.join(outDir, "README_ANDROID.md")}.`);
      } else if (kotlinFlag) {
        // Kotlin / Jetpack Compose output (M6) lives in ibrion_kotlin.js
        const { compileToKotlin } = require("./ibrion_kotlin.js");
        const pkgIdx = args.indexOf("--pkg");
        const code = compileToKotlin(ast, { mode: args.includes("--console") ? "console" : undefined, pkg: pkgIdx >= 0 ? args[pkgIdx + 1] : undefined, engine: { tokenize, parse, STYLE_COLORS, CALC_CONSTANTS, fromB } });
        const ktName = fileArg.replace(/\.box$/, "") + ".kt";
        fs.writeFileSync(ktName, code, "utf-8");
        console.log(`Compiled to ${ktName}`);
        if (!args.includes("--console")) console.log(`Next: in Android Studio, paste this file over MainActivity.kt of an "Empty Activity" project (its first line, 'package ...', must match your project's package). Permissions to add are listed at the top of the file.`);
      } else if (webFlag) {
        const html = compileToWeb(ast);
        const outName = fileArg.endsWith(".box") ? fileArg.replace(/\.box$/, ".html") : fileArg + ".html";
        fs.writeFileSync(outName, html, "utf-8");
        console.log(`Compiled to ${outName}`);
      } else if (ast.length > 0 && ast[0].kind === "bare") {
        console.log("Bare file checked: it uses nothing that needs an operating system.");
        console.log("(Running bare code needs the bare compiler, which is not built yet.)");
      } else {
        run(ast);
      }
    }
  } catch (err) {
    const file = args.find(a => a.endsWith(".box"));
    console.error(file && !/^in module/.test(err.message) ? `Ibrion Error in ${file}: ${err.message}` : "Ibrion Error: " + err.message);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log("Ibrion v0.1 CLI");
    console.log("  node ibrion.js <file.box>           Run an Ibrion script");
    console.log("  node ibrion.js <file.box> --web     Compile screen app to .html");
    console.log("  node ibrion.js --test [folder]      Run all .box/.expected tests");
    process.exit(0);
  }
  const wt = require("worker_threads");
  const plainRun = args[0] !== "--test" && !args.includes("--web") && !args.includes("--kotlin");
  if (wt.isMainThread && plainRun && !process.env.IBRION_NO_WORKER) {
    // A program that runs gets a much bigger stack, so a function can call itself tens of thousands of times.
    const worker = new wt.Worker(__filename, { argv: args, resourceLimits: { stackSizeMb: 256 } });
    worker.on("error", (e) => { console.error("Ibrion Error: " + e.message); process.exitCode = 1; });
    worker.on("exit", (code) => { if (code) process.exitCode = code; });
  } else {
    cliMain(args);
  }
}

module.exports = {
  STYLE_COLORS, CALC_CONSTANTS, B_RATIO, fromB, tokenize, parse, typecheck, run, compileToWeb, loadProgram, IbrionError };

    return module.exports;
  })();
  const { tokenize, parse, typecheck, run, compileToWeb, IbrionError } = __ibrion;

  // ---- loader: finds <script type="text/ibrion"> on the page and runs it ----
  function showError(message) {
    const box = document.createElement("pre");
    box.style.cssText = "color:#b00020;background:#fdecea;padding:12px;border-radius:8px;white-space:pre-wrap";
    box.textContent = "Ibrion error: " + message;
    document.body.appendChild(box);
  }
  function runIbrion(source) {
    const ast = parse(tokenize(source));
    if (ast.some((s) => s.kind === "import")) throw new IbrionError("'import' does not work in a web page yet. Put everything in one script, or use: node ibrion.js app.box --web");
    typecheck(ast);
    if (!ast.some((s) => s.kind === "screen")) {          // no screens: show what the program prints
      const out = document.createElement("pre");
      document.body.appendChild(out);
      run(ast, (line) => { out.textContent += line + "\n"; });
      return;
    }
    const doc = new DOMParser().parseFromString(compileToWeb(ast), "text/html");
    document.title = doc.title;
    const style = document.createElement("style");
    style.textContent = doc.querySelector("style").textContent;
    document.head.appendChild(style);
    if (!document.getElementById("app")) {
      const root = document.createElement("div");
      root.id = "app";
      document.body.appendChild(root);
    }
    const script = document.createElement("script");      // a script tag keeps your code in the page's own scope
    script.textContent = doc.querySelector("script").textContent;
    document.body.appendChild(script);
  }
  async function start() {
    const tags = document.querySelectorAll('script[type="text/ibrion"]');
    for (const tag of tags) {
      try {
        let source = tag.textContent;
        if (tag.getAttribute("src")) {
          const res = await fetch(tag.getAttribute("src"));
          if (!res.ok) throw new IbrionError("Could not load " + tag.getAttribute("src") + " (" + res.status + ")");
          source = await res.text();
        }
        runIbrion(source);
      } catch (e) { showError(e.message); }
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.Ibrion = { run: runIbrion, version: "0.1" };
})();
