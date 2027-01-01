#!/usr/bin/env node
// Runs ~90 small programs two ways (terminal engine and web build) and checks that:
//  1. both give the same answer, and 2. no error leaks out as a raw JavaScript error.
//   node tests_web/parity_check.js
const vm = require("vm");
const { tokenize, parse, typecheck, run, compileToWeb } = require("../ibrion.js");
const S = [];
const add = (area, name, src) => S.push({ area, name, src });
// ---- core values & operators
add("core","none compare","x = none\nprint x == none\nprint none");
add("core","list equality","print [1,2] == [1,2]");
add("core","map equality","print { a: 1 } == { a: 1 }");
add("core","text compare <","print \"a\" < \"b\"");
add("core","mixed compare","print 1 == \"1\"");
add("core","neg mod","print -7 % 3");
add("core","float math","print 0.1 + 0.2");
add("core","big number","print 10000000000 * 10000000000");
add("core","not/and/or values","print 0 and 5\nprint none or \"d\"\nprint not 0");
add("core","text * number","print \"a\" * 3");
add("core","bool + number","print true + 1");
add("core","text - number runtime (untyped)","fn f(a, b) { return a - b }\nprint f(\"x\", 1)");
add("core","index out of range","l = [1]\nprint l[5]");
add("core","negative index","l = [1,2,3]\nprint l[-1]");
add("core","index with text","l = [1]\nprint l[\"a\"]");
add("core","text index","t = \"abc\"\nprint t[1]");
add("core","member of number","x = 5\nprint x.foo");
add("core","unknown method","l = [1]\nl.push(3)");
add("core","call a number","x = 5\nprint x(1)");
add("core","undefined fn","print nothing(1)");
add("core","wrong arg count","fn f(a) { return a }\nprint f(1, 2)");
add("core","missing arg untyped","fn f(a, b) { return a }\nprint f(1)");
add("core","recursion","fn fib(n) {\n  if n < 2 { return n }\n  return fib(n - 1) + fib(n - 2)\n}\nprint fib(15)");
add("core","deep recursion","fn f(n) { return f(n + 1) }\nprint f(1)");
add("core","closure","fn make() {\n  c = 0\n  fn inc() {\n    c = c + 1\n    return c\n  }\n  return inc\n}\ni = make()\nprint i()\nprint i()");
add("core","function as value","fn dbl(n) { return n * 2 }\nf = dbl\nprint f(4)");
add("core","outer var from block","x = 1\nif true { x = 2 }\nprint x");
add("core","block scope","if true { y = 5 }\nprint y");
add("core","loop var scope","for i in 1, 2 { z = i }\nprint i");
add("core","while false","while false { print 1 }\nprint \"done\"");
add("core","shadowing let","x = 1\nfn f() {\n  let x = 5\n  return x\n}\nprint f()\nprint x");
add("core","empty list/map","print []\nprint {}");
add("core","nested list/map","d = { a: [1, { b: 2 }] }\nprint d.a[1].b");
add("core","list of lists set","g = [[0,0],[0,0]]\ng[1][0] = 7\nprint g");
add("core","map text key","m = { \"a b\": 1 }\nprint m");
add("core","map missing key","m = { a: 1 }\nprint m.zzz");
add("core","string escapes","print \"tab\\there\\nnew \\\"q\\\" \\{x}\"");
add("core","unicode text","print \"Ẹ káàbọ̀ ₦5,000\"\nprint len(\"₦\")");
add("core","multiline string","print \"a\nb\"");
add("core","number literals","print 1.5e3");
add("core","big loop","s = 0\nfor i in 1, 100000 { s = s + i }\nprint s");
add("core","else if error","if true { print 1 } else if false { print 2 }");
add("core","division by zero","print 1 / 0");
add("core","mod by zero","print 1 % 0");
add("core","assign to undeclared fn param type","fn f(a: number) -> text { return a }\nprint f(1)");
add("core","return outside fn","return 5");
add("core","fn with no return in typed","fn f() -> number {\n  print 1\n}\nprint f()");
add("core","duplicate fn","fn f() { return 1 }\nfn f() { return 2 }\nprint f()");
add("core","let twice","let a = 1\nlet a = 2");
add("core","print many","print 1, 2");
// ---- builtins / stdlib ideas (missing?)
for (const [n, src] of [
 ["round","print round(2.567)"],["floor","print floor(2.9)"],["abs","print abs(-3)"],["min/max","print max(1, 5)"],
 ["random","print random() >= 0"],["upper","print upper(\"ab\")"],["lower method","print \"AB\".lower()"],
 ["contains","print contains(\"abc\", \"b\")"],["split","print split(\"a,b\", \",\")"],["join","print join([\"a\",\"b\"], \"-\")"],
 ["sort","l=[3,1,2]\nsort(l)\nprint l"],["list.remove","l=[1,2]\nl.remove(0)\nprint l"],["list.insert/contains","l=[1]\nprint l.contains(1)"],
 ["now/time","print now() > 0"],["keys","print keys({a:1})"],["type","print type(5)"],["sum","print sum([1,2,3])"],
 ["text.length in typed","t: text = \"ab\"\nprint t.length"],["slice","print slice([1,2,3], 0, 2)"],
]) add("stdlib", n, src);
// ---- tables
add("table","find order","table T {\n id: number\n n: number\n}\nsave T { n: 3 }\nsave T { n: 1 }\nprint find T order by n");
add("table","find count/first","table T {\n id: number\n n: number\n}\nsave T { n: 3 }\nr = find T\nprint r[0].n\nprint r.length");
add("table","save wrong type","table T {\n id: number\n n: number\n}\nsave T { n: \"x\" }");
add("table","save unknown field","table T {\n id: number\n n: number\n}\nsave T { zz: 1 }");
add("table","find unknown table","print find Nope");
add("table","find where text","table T {\n id: number\n name: text\n}\nsave T { name: \"a\" }\nsave T { name: \"b\" }\nprint (find T where name == \"b\").length");
// ---- errors
add("err","try returns value","fn f() {\n  try {\n    return 1\n  } catch e {\n    return 2\n  }\n}\nprint f()");
add("err","fail non-text","try { fail 5 } catch e { print e }");
add("err","runtime error caught","try { print 1 / 0 } catch e { print \"caught: {e}\" }");
add("err","catch without var","try { fail \"x\" } catch { print 1 }");
add("err","finally","try { print 1 } catch e { print 2 } finally { print 3 }");
// ---- parse
add("parse","semicolons","x = 1; y = 2; print x + y");
add("parse","unterminated string","print \"abc");
add("parse","unclosed brace","if true {\n print 1");
add("parse","stray }","print 1\n}");
add("parse","comment end of line","x = 1 # note\nprint x");
add("parse","number then name","print 5x");
add("parse","chained comparison","print 1 < 2 < 3");
add("parse","unary minus var","x = 3\nprint -x + 1\nprint 2 - -1");
add("parse","tab indentation","if true {\n\tprint 1\n}");
add("parse","CRLF","print 1\r\nprint 2\r\n");
add("parse","keyword as name","text = 5\nprint text");
add("parse","no trailing newline","print 1");

// ---- standard library (same answers in terminal and web)
add("stdlib2","math","print abs(-3)\nprint round(2.567, 2)\nprint round(2.5)\nprint floor(2.9)\nprint ceil(2.1)\nprint sqrt(16)\nprint power(2, 10)\nprint min(4, 2)\nprint max([3, 9, 5])\nprint sum([1, 2, 3])");
add("stdlib2","random range","r = random(6)\nprint r >= 1 and r <= 6\nprint random() < 1");
add("stdlib2","text","print upper(\"ab\")\nprint lower(\"AB\")\nprint trim(\"  x \")\nprint replace(\"a-b-c\", \"-\", \"+\")\nprint split(\"a,b,c\", \",\")\nprint join([1, 2, 3], \"-\")\nprint join([\"a\", \"b\"])");
add("stdlib2","contains/indexOf","print contains(\"hello\", \"ell\")\nprint contains([1, [2, 3]], [2, 3])\nprint contains({ a: 1 }, \"a\")\nprint indexOf([5, 6, 7], 7)\nprint indexOf(\"abc\", \"z\")");
add("stdlib2","slice/reverse/sort","print slice([1, 2, 3, 4], 1, 3)\nprint slice(\"hello\", 1)\nprint reverse([1, 2, 3])\nprint reverse(\"abc\")\nl = [3, 1, 2]\nprint sort(l)\nprint l\nprint sort([\"b\", \"a\"])");
add("stdlib2","keys/values/type","m = { a: 1, b: 2 }\nprint keys(m)\nprint values(m)\nprint type(1)\nprint type(\"x\")\nprint type([])\nprint type(m)\nprint type(none)");
add("stdlib2","commas","print commas(1234567)\nprint commas(1234.5)\nprint commas(1234.567, 2)\nprint commas(5, 2)");
add("stdlib2","today/time shape","print len(today())\nprint len(time())");
add("stdlib2","errors","try { print sqrt(-1) } catch e { print e }\nitems = [1, \"a\"]\ntry { print sort(items) } catch e { print e }\ntry { print random(0) } catch e { print e }");
add("stdlib2","user name wins","sum = 5\nprint sum\nfn max(a, b) { return a }\nprint max(1, 2)");
add("equality","deep list/map","print [1, 2] == [1, 2]\nprint [1, [2]] == [1, [2]]\nprint { a: 1, b: [2] } == { b: [2], a: 1 }\nprint [1] == [2]\nprint { a: 1 } != { a: 2 }\nprint [1, 2] != [1, 2]\nprint 1 == \"1\"\nprint none == none");
add("errors","catch without name","try { fail \"x\" } catch { print \"caught\" }");
add("errors","finally order","try { print 1 } catch e { print 2 } finally { print 3 }\ntry { fail \"b\" } catch e { print e } finally { print \"done\" }");
add("errors","finally in function","fn f() {\n  try {\n    return 1\n  } finally {\n    print \"cleanup\"\n  }\n}\nprint f()");
add("errors","try finally only","try {\n  try { fail \"inner\" } finally { print \"fin\" }\n} catch e { print \"outer got {e}\" }");
add("tables","order by","table T {\n id: number\n name: text\n n: number\n}\nsave T { name: \"b\", n: 3 }\nsave T { name: \"a\", n: 10 }\nsave T { name: \"c\", n: 1 }\nfor r in find T order by n { print r.name }\nfor r in find T order by name desc { print r.name }\nfor r in find T where n > 1 order by n desc { print r.name }\nprint len(find T where n > 1)");
add("core2","quotes inside braces","names = [\"a\", \"b\"]\nprint \"Names: {join(names, \", \")}\"");
add("core2","map text key","m = { a: 1 }\nk = \"a\"\nprint m[k]\nm[\"b\"] = 2\nprint m\nfor key in keys(m) { print key }");
add("core2","unicode names","orúkọ = \"Ade\"\nprint orúkọ");
add("core2","keyword after dot","m = { text: 1 }\nprint m.text");
add("core2","multi-line call","print max(\n  1,\n  2\n)");
add("core2","none then value","x = none\nx = 5\nprint x + 1");
add("new","function value before definition","print map([1, 2, 3], ten)\nfn ten(n) {\n  return n * 10\n}");
add("new","default inputs","fn greet(name, hi = \"Hello\") { return hi + \", \" + name }\nprint greet(\"A\")\nprint greet(\"B\", \"Hi\")\nfn area(w, h = w) { return w * h }\nprint area(3)");
add("new","for position/item","for i, x in [\"a\", \"b\"] { print \"{i}:{x}\" }\nfor i, c in \"hi\" { print c }\nfor k, v in { a: 1, b: 2 } { print \"{k}={v}\" }");
add("new","if as a value","a = 1\nx = if a > 1 { \"big\" } elif a == 1 { \"one\" } else { \"small\" }\nprint x\nprint 10 + if a == 1 { 5 } else { 0 }");
add("new","in operator","print 2 in [1, 2]\nprint \"a\" in \"cat\"\nprint \"k\" in { k: 1 }\nprint 5 not in [1, 2]\nprint \"z\" in \"cat\"");
add("new","number exponent","print 1e3\nprint 2.5e-2");
add("new","print several","print 1, \"two\", [3]");
add("new","list insert / concat","l = [1, 3]\nl.insert(1, 2)\nprint l\nprint l + [9]");
add("new","map remove","m = { a: 1, b: 2 }\nprint m.remove(\"a\")\nprint m\nprint m.remove(\"q\")");
add("new","soft words","where = 5\ntext = \"hi\"\nfn f(on, column) { return on + column }\nprint where, text, f(1, 2)\nfor input in [1, 2] { print input }");
add("new","higher-order","fn double(n) { return n * 2 }\nfn isBig(n) { return n > 2 }\nfn add(a, b) { return a + b }\nn = [1, 2, 3]\nprint map(n, double)\nprint filter(n, isBig)\nprint reduce(n, add, 0)\nprint any(n, isBig)\nprint all(n, isBig)");
add("new","dates","d = date(2026, 12, 25)\nprint formatDate(d)\nprint formatDate(d, \"dddd, DD MMM YYYY\")\nprint formatDate(addDays(d, 10))\nprint daysBetween(date(2026, 12, 18), d)");
add("new","repeat","print repeat(\"ab\", 3)");
add("core2","function used before it is written","print later(2)\nfn later(n) {\n  return n * 2\n}");
add("core2","mutual recursion","fn even(n) {\n  if n == 0 { return true }\n  return odd(n - 1)\n}\nfn odd(n) {\n  if n == 0 { return false }\n  return even(n - 1)\n}\nprint even(10)");

const bad = /TypeError|ReferenceError|RangeError|SyntaxError|undefined|\[object|NaN\b|Infinity/;
function nodeRun(src) {
  const out = [];
  try { const ast = parse(tokenize(src)); typecheck(ast, []); run(ast, l => out.push(l), () => null); }
  catch (e) { out.push("ERROR[" + e.constructor.name + "]: " + e.message); }
  return out.join(" | ");
}
async function webRun(src) {
  const logs = [];
  try {
    const ast = parse(tokenize(src)); typecheck(ast, []);
    const html = compileToWeb(ast);
    const script = html.match(/<script[^>]*>([\s\S]*)<\/script>/)[1];
    const el = () => ({ style: {}, children: [], appendChild() {}, set innerHTML(v) {}, setAttribute() {}, addEventListener() {} });
    const ctx = { console: { log: (...a) => logs.push(a.join(" ")) }, document: { getElementById: el, createElement: el, body: el(), addEventListener() {} }, window: {}, localStorage: { getItem: () => null, setItem() {} }, setTimeout, navigator: {} };
    vm.createContext(ctx);
    await vm.runInContext("(async function(){\n" + script + "\n})()", ctx);
  } catch (e) { logs.push("ERROR[" + e.constructor.name + "]: " + e.message); }
  return logs.join(" | ");
}
(async () => {
const rows = [];
for (const s of S) {
  const n = nodeRun(s.src), w = await webRun(s.src);
  let flag = "";
  if (/ERROR\[(?!IbrionError)/.test(n) || bad.test(n)) flag += "LEAK ";
  if (n !== w && !(n.startsWith("ERROR") && w.startsWith("ERROR"))) flag += "PARITY ";
  rows.push({ ...s, n, w, flag });
}
let failed = 0;
for (const r of rows) if (r.flag) { failed++; console.log(`FAIL [${r.flag.trim()}] ${r.area}/${r.name}\n    terminal: ${r.n}\n    web     : ${r.w}`); }
console.log(failed ? `\n${failed} of ${rows.length} programs behave differently or leak a raw JavaScript error.` : `All ${rows.length} programs behave the same in the terminal and in web builds, with no raw JavaScript errors.`);
process.exit(failed ? 1 : 0);
})();
