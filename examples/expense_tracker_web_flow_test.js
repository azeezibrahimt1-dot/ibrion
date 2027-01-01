// Clicks through the expense tracker web page in a simulated browser. Needs:  npm i jsdom
// Run from the repo folder after:  node ibrion.js examples/expense_tracker.box --web
let JSDOM;
try { ({ JSDOM } = require("jsdom")); } catch (e) { console.log("SKIP: run 'npm i jsdom' first."); process.exit(0); }
const fs = require("fs");
const path = require("path");
const dom = new JSDOM(fs.readFileSync(path.join(__dirname, "expense_tracker.html"), "utf-8"), { runScripts: "dangerously", url: "http://localhost/" });
const w = dom.window, d = w.document;
const txt = () => [...d.querySelectorAll("p")].map((p) => p.textContent).join(" | ");
const btn = (label, n = 0) => [...d.querySelectorAll("button")].filter((b) => b.textContent === label)[n];
const type = (placeholder, value) => { const i = [...d.querySelectorAll("input")].find((x) => x.placeholder.startsWith(placeholder)); i.value = value; i.dispatchEvent(new w.Event("input", { bubbles: true })); };
let ok = true;
const check = (label, cond) => { console.log((cond ? "PASS: " : "FAIL: ") + label + (cond ? "" : "   <- " + txt())); if (!cond) ok = false; };
const add = (note, amount) => { btn("Add expense").click(); type("What", note); type("Amount", amount); btn("Save").click(); };

check("starts empty with a total of 0", /₦0/.test(txt()) && /No expenses yet/.test(txt()));
add("Bread", "500");
check("one expense: total 500, shown in the list", /₦500\.?0*\b/.test(txt()) && /Bread: ₦500/.test(txt()));
add("Rice", "12500.5");
check("two expenses: total 13,000.5 with commas", /₦13,000\.5/.test(txt()) && /Rice: ₦12,500\.5/.test(txt()));
btn("Add expense").click(); type("What", "Bad"); type("Amount", "abc"); btn("Save").click();
check("a word as the amount shows a message and stays", /must be a number/.test(txt()) && !!btn("Save"));
type("Amount", "-5"); btn("Save").click();
check("a negative amount is refused", /more than 0/.test(txt()));
type("Amount", "100"); type("What", ""); btn("Save").click();
check("an empty note is refused", /Write what you bought/.test(txt()));
btn("Cancel").click();
check("Cancel goes back, nothing was added (still 2 expenses)", /Rice/.test(txt()) && /Bread/.test(txt()) && !/Bad/.test(txt()));
btn("Delete", 0).click();
check("Delete removes the newest (Rice) and the total drops to 500", !/Rice/.test(txt()) && /₦500/.test(txt()));
btn("Delete", 0).click();
check("deleting the last one shows the empty message and total 0", /No expenses yet/.test(txt()) && /₦0/.test(txt()));
console.log(ok ? "\nALL EXPENSE TRACKER CHECKS PASSED" : "\nSOME CHECKS FAILED");
process.exit(ok ? 0 : 1);
