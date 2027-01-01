#!/usr/bin/env node
// Builds playground.html from ibrion.js + playground.template.html.
// The playground never keeps its own copy of the engine: every build takes the current ibrion.js.
//   node build_playground.js          writes playground.html
//   node build_playground.js --check  exits with an error if playground.html is out of date
const fs = require("fs");
const path = require("path");

function buildPlayground(dir = __dirname) {
  let engine = fs.readFileSync(path.join(dir, "ibrion.js"), "utf-8");
  const template = fs.readFileSync(path.join(dir, "playground.template.html"), "utf-8");
  engine = engine.replace(/^#!.*\n/, "");                 // the "run with node" line
  engine = engine.replace(/<\/script/gi, "<\\/script");   // a raw </script> would end the page's script early
  // The engine is Node-style (require / module.exports). In the browser it runs inside a small wrapper
  // that supplies empty stand-ins. The Node-only parts (file loading, CLI, folder tester) are never called there.
  const wrapped = `const __ibrion = (function () {
      const module = { exports: {} };
      const require = function () { return {}; };
${engine}
      return module.exports;
    })();
    const { tokenize, parse, typecheck, run, compileToWeb, IbrionError } = __ibrion;`;
  if (!template.includes("/*ENGINE_PLACEHOLDER*/")) throw new Error("playground.template.html has no /*ENGINE_PLACEHOLDER*/ line");
  const afrigig = JSON.stringify(fs.readFileSync(path.join(dir, "examples", "afrigig.box"), "utf-8")).replace(/<\//g, "<\\/");
  return template.replace('/*AFRIGIG_PLACEHOLDER*/""', () => afrigig).replace('/*GOAT_PLACEHOLDER*/""', () => JSON.stringify(fs.readFileSync(path.join(dir, "examples", "goat_chase.box"), "utf-8")).replace(/<\//g, "<\\/")).replace("/*ENGINE_PLACEHOLDER*/", () => wrapped);
}

if (require.main === module) {
  const out = path.join(__dirname, "playground.html");
  const html = buildPlayground();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, "utf-8") : "";
    if (current !== html) {
      console.error("playground.html is out of date. Run: node build_playground.js");
      process.exit(1);
    }
    console.log("playground.html is up to date.");
  } else {
    fs.writeFileSync(out, html, "utf-8");
    console.log(`Wrote playground.html (${Math.round(html.length / 1024)} KB) from ibrion.js`);
  }
}
module.exports = { buildPlayground };
