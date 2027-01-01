// ============================================================
// IBRION M6 — checks the Android project that  --android  writes
//   node test_android_project.js
// It cannot run Gradle (that needs the Android SDK), but it checks everything it can:
//   the files exist, the XML is well formed, every libs.* name used in the Gradle files exists in
//   libs.versions.toml, the package name matches the folder, and the permissions are right.
// ============================================================
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const { loadProgram, typecheck } = require("./ibrion.js");
const { writeAndroidProject, validPackage } = require("./ibrion_android.js");

let ok = true;
const check = (label, cond) => { console.log((cond ? "PASS: " : "FAIL: ") + label); if (!cond) ok = false; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ibrion_android_"));

function projectFrom(src, name, pkg) {
  const boxFile = path.join(tmp, name + ".box");
  fs.writeFileSync(boxFile, src);
  const ast = loadProgram(boxFile);
  typecheck(ast, []);
  const dir = path.join(tmp, name);
  const res = writeAndroidProject(ast, dir, { pkg });
  return { dir, res };
}
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf-8");

// libs.some.name  ->  some-name in the toml
function libsNames(gradleText) {
  const names = new Set();
  for (const m of gradleText.matchAll(/libs\.((?:plugins\.)?[A-Za-z0-9_.]+)/g)) names.add(m[1]);
  return [...names];
}
function tomlKeys(toml) {
  const keys = { libraries: new Set(), plugins: new Set(), versions: new Set() };
  let section = null;
  for (const line of toml.split("\n")) {
    const sec = line.match(/^\[(\w+)\]/);
    if (sec) { section = sec[1]; continue; }
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*=/);
    if (kv && keys[section]) keys[section].add(kv[1]);
  }
  return keys;
}
function accessorExists(accessor, keys) {
  const plugin = accessor.startsWith("plugins.");
  const key = (plugin ? accessor.slice(8) : accessor).replace(/\./g, "-");
  const set = plugin ? keys.plugins : keys.libraries;
  // a longer accessor may end in .get()/.toInt() style calls; try shortening from the right
  const parts = key.split("-");
  for (let n = parts.length; n >= 1; n--) if (set.has(parts.slice(0, n).join("-"))) return true;
  return false;
}

const plainApp = `app "Plain"\nscreen Home { text "hi" }\n`;
const richApp = `app "Rich & <Demo>"
needs camera, location
table Notes { id: number  note: text }
screen Home {
  state photo = none
  state data = none
  column {
    image "https://example.com/a.png" alt "A picture"
    button "Photo" on tap { photo = camera.take() }
    button "Load" on tap { try { data = get "https://example.com/x" } catch e { } }
  }
}
`;

for (const [label, src, name, pkg, perms, coil] of [
  ["a plain app", plainApp, "plain", "com.example.plain", [], true],
  ["an app with camera, location, internet and a picture", richApp, "rich", "org.myschool.rich", ["CAMERA", "ACCESS_FINE_LOCATION", "INTERNET"], true],
]) {
  console.log(`\n--- ${label}`);
  const { dir, res } = projectFrom(src, name, pkg);
  for (const rel of ["settings.gradle.kts", "build.gradle.kts", "gradle.properties", "gradle/libs.versions.toml", "app/build.gradle.kts",
    "app/src/main/AndroidManifest.xml", "app/src/main/res/values/strings.xml", "app/src/main/res/values/themes.xml",
    `app/src/main/java/${pkg.replace(/\./g, "/")}/MainActivity.kt`, "gradlew", "gradlew.bat", "gradle/wrapper/gradle-wrapper.jar", "gradle/wrapper/gradle-wrapper.properties", "README_ANDROID.md"]) {
    if (!fs.existsSync(path.join(dir, rel))) { check(`file exists: ${rel}`, false); }
  }
  check("all expected files were written", res.files.length >= 14);
  check("gradlew can be run (executable bit)", (fs.statSync(path.join(dir, "gradlew")).mode & 0o111) !== 0);
  check("the wrapper jar is the real binary (starts with PK)", fs.readFileSync(path.join(dir, "gradle/wrapper/gradle-wrapper.jar")).slice(0, 2).toString() === "PK");

  for (const rel of ["app/src/main/AndroidManifest.xml", "app/src/main/res/values/strings.xml", "app/src/main/res/values/themes.xml"]) {
    let wellFormed = true;
    try { execSync(`python3 -c "import sys, xml.etree.ElementTree as E; E.parse(sys.argv[1])" "${path.join(dir, rel)}"`, { stdio: "pipe" }); } catch (e) { wellFormed = false; }
    check(`${rel} is well-formed XML`, wellFormed);
  }
  const manifestText = read(dir, "app/src/main/AndroidManifest.xml");
  const gotPerms = [...manifestText.matchAll(/android\.permission\.(\w+)/g)].map((m) => m[1]).sort();
  check(`permissions are ${JSON.stringify(perms.slice().sort())}`, JSON.stringify(gotPerms) === JSON.stringify(perms.slice().sort()));
  check("the manifest has one launcher activity", (manifestText.match(/android.intent.category.LAUNCHER/g) || []).length === 1);

  const gradleText = read(dir, "build.gradle.kts") + read(dir, "app/build.gradle.kts");
  const keys = tomlKeys(read(dir, "gradle/libs.versions.toml"));
  const missing = libsNames(gradleText).filter((a) => !accessorExists(a, keys));
  check("every libs.* name in the Gradle files exists in libs.versions.toml" + (missing.length ? " (missing: " + missing.join(", ") + ")" : ""), missing.length === 0);
  const toml = read(dir, "gradle/libs.versions.toml");
  const versionRefs = [...toml.matchAll(/version\.ref = "([^"]+)"/g)].map((m) => m[1]);
  check("every version.ref in the toml is defined under [versions]", versionRefs.every((v) => keys.versions.has(v)));
  const app = read(dir, "app/build.gradle.kts");
  check(`namespace and applicationId are ${pkg}`, app.includes(`namespace = "${pkg}"`) && app.includes(`applicationId = "${pkg}"`));
  check("Coil is a dependency only when the app shows pictures", app.includes("libs.coil.kt.compose") === /image "/.test(src));
  const kt = read(dir, `app/src/main/java/${pkg.replace(/\./g, "/")}/MainActivity.kt`);
  check("MainActivity.kt starts with the right package line", new RegExp(`^package ${pkg.replace(/\./g, "\\.")}$`, "m").test(kt));
  check("the Gradle wrapper points at Gradle 9.6.0", /gradle-9\.6\.0-bin\.zip/.test(read(dir, "gradle/wrapper/gradle-wrapper.properties")));
  if (name === "rich") {
    check("the picture code uses Coil (AsyncImage)", kt.includes("import coil.compose.AsyncImage") && kt.includes("AsyncImage(model = ibImageModel("));
    check("the app name with & and < is escaped in strings.xml", read(dir, "app/src/main/res/values/strings.xml").includes("Rich &amp; &lt;Demo&gt;"));
  }
}

console.log("\n--- package names");
check("com.example.myapp is accepted", validPackage("com.example.myapp"));
check("MyApp (no dots, capitals) is refused", !validPackage("MyApp"));
check("com.Example.app (capital) is refused", !validPackage("com.Example.app"));
check("com.example.class (reserved word) is refused", !validPackage("com.example.class"));
let refused = false;
try { projectFrom(plainApp, "bad", "Bad Name"); } catch (e) { refused = /not a good package name/.test(e.message); }
check("a bad package name gives a clear error", refused);

console.log(ok ? "\nANDROID PROJECT CHECKS PASSED" : "\nANDROID PROJECT CHECKS FAILED");
process.exit(ok ? 0 : 1);
