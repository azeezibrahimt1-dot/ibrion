#!/usr/bin/env node
// Builds ibrion-browser.js from ibrion.js: the Ibrion engine plus a loader, in ONE file for web pages.
// A page then holds your Ibrion code directly, with no compile step and no .html made by you:
//
//   <script src="ibrion-browser.js"></script>
//   <script type="text/ibrion"> ...your Ibrion code... </script>        (or:  <script type="text/ibrion" src="app.box"></script>)
//
//   node build_browser.js          writes ibrion-browser.js
//   node build_browser.js --check  exits with an error if ibrion-browser.js is out of date
const fs = require("fs");
const path = require("path");

const LOADER = `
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
      run(ast, (line) => { out.textContent += line + "\\n"; });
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
`;

function buildBrowser(dir = __dirname) {
  let engine = fs.readFileSync(path.join(dir, "ibrion.js"), "utf-8");
  engine = engine.replace(/^#!.*\n/, "");
  return `// Ibrion for web pages (made from ibrion.js by build_browser.js: do not edit by hand)
(function () {
  const __ibrion = (function () {
    const module = { exports: {} };
    const require = function () { return {}; };
${engine}
    return module.exports;
  })();
  const { tokenize, parse, typecheck, run, compileToWeb, IbrionError } = __ibrion;
${LOADER}
  window.Ibrion = { run: runIbrion, version: "0.1" };
})();
`;
}

if (require.main === module) {
  const out = path.join(__dirname, "ibrion-browser.js");
  const code = buildBrowser();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf-8") : "";
    if (current !== code) { console.error("ibrion-browser.js is out of date. Run: node build_browser.js"); process.exit(1); }
    console.log("ibrion-browser.js is up to date.");
  } else {
    fs.writeFileSync(out, code, "utf-8");
    console.log(`Wrote ibrion-browser.js (${Math.round(code.length / 1024)} KB) from ibrion.js`);
  }
}
module.exports = { buildBrowser };
