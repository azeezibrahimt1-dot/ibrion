// Checks the browser build (ibrion-browser.js) in a simulated browser. Needs:  npm i jsdom
let JSDOM;
try { ({ JSDOM } = require("jsdom")); } catch (e) { console.log("SKIP: run 'npm i jsdom' first to check the browser build."); process.exit(0); }
const fs = require("fs");
const path = require("path");
const lib = fs.readFileSync(path.join(__dirname, "..", "ibrion-browser.js"), "utf-8");
let ok = true;
const check = (label, cond) => { console.log((cond ? "PASS: " : "FAIL: ") + label); if (!cond) ok = false; };

// the loader makes script elements; run them like a browser would
async function open(body, files) {
  const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${body}</body></html>`, { runScripts: "dangerously", url: "http://localhost/",
    beforeParse(w) { w.fetch = async (u) => ({ ok: u in (files || {}), status: u in (files || {}) ? 200 : 404, text: async () => files[u] }); } });
  dom.window.eval(lib);
  await new Promise((r) => setTimeout(r, 80));
  return dom.window;
}
const txt = (w) => [...w.document.querySelectorAll("p")].map((p) => p.textContent).join(" | ");
const btn = (w, label) => [...w.document.querySelectorAll("button")].find((b) => b.textContent === label);

(async () => {
  const counter = `<script type="text/ibrion">
    app "Counter"
    screen Home {
      state count = 0
      column padding 16 { text "Count: {count}" size 24 bold
        row { button "+" on tap { count = count + 1 }  button "-" on tap { count = count - 1 } } }
    }</script>`;
  let w = await open(counter);
  check("a page with Ibrion code shows the screen", /Count: 0/.test(txt(w)));
  check("the page title comes from app \"Counter\"", w.document.title === "Counter");
  btn(w, "+").click(); btn(w, "+").click(); btn(w, "-").click();
  check("buttons work (+ + - gives 1)", /Count: 1/.test(txt(w)));
  check("styles are applied (size 24 bold)", w.document.querySelector("p").style.fontSize === "24.48px" && w.document.querySelector("p").style.fontWeight === "bold");

  w = await open(`<script type="text/ibrion">print "Hello"\nprint 2 * 21</script>`);
  check("a program with no screen shows its output", /Hello\s+42/.test(w.document.querySelector("pre").textContent));

  w = await open(`<script type="text/ibrion" src="app.box"></script>`, { "app.box": 'app "FromFile"\nscreen A { text "loaded from a file" }' });
  check("src=\"app.box\" loads an Ibrion file", /loaded from a file/.test(txt(w)) && w.document.title === "FromFile");

  w = await open(`<script type="text/ibrion">x = 5 +</script>`);
  check("a mistake shows a red Ibrion error on the page", /Ibrion error/.test(w.document.body.textContent));

  w = await open(`<script type="text/ibrion">import tools\nprint 1</script>`);
  check("import gives a clear message", /import.*does not work in a web page yet/.test(w.document.body.textContent));

  // calc(...), special words as variables (/e/) and long comments, in a page
  w = await open(`<script type="text/ibrion">
    ! this long comment is ignored
      print "never"
    !
    let /e/request = "I am smart"
    request = "who is this"
    app "Calc"
    screen Home {
      column padding calc(100aw - 2b) {
        text "calc: {calc(2 + 3 * 4 - (2 ** 2))} {calc(10 ÷ 4)} {calc(2 ** 3 ** 2)} {round(calc(pi), 2)}"
        text "word: {request}"
        text "neg: {calc(-2 ** 2)}"
      }
    }</script>`);
  check("calc works in a page (10, 2.5, 512, pi)", /calc: 10 2\.5 512 3\.14/.test(txt(w)));
  check("a special word used as a variable works in a page", /word: who is this/.test(txt(w)));
  check("-2 ** 2 is -4 in a page", /neg: -4/.test(txt(w)));
  const pad = w.document.querySelector("#app > div").style.padding;   // the browser may reorder the terms
  check("a calc style becomes a CSS calc() (100vw minus 2.04px)", /^calc\(/.test(pad) && pad.includes("100vw") && pad.includes("2.04px"));
  check("a long comment is ignored in a page", !/never/.test(w.document.getElementById("app").textContent));

  console.log(ok ? "\nBROWSER BUILD CHECKS PASSED" : "\nBROWSER BUILD CHECKS FAILED");
  process.exit(ok ? 0 : 1);
})();
