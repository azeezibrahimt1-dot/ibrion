#!/usr/bin/env node
// ============================================================
// IBRION M6 — A WHOLE ANDROID PROJECT (Gradle files + your app), ready to open in Android Studio.
//
//   node ibrion.js app.box --android myproject --pkg com.example.myapp
//
// Versions below were copied from Google's own sample app (android/compose-samples, Jetsnack, commit of 2026-12-04),
// which Google builds in its own tests. Update them from that sample when Android Studio asks for newer ones.
// ============================================================
const fs = require("fs");
const path = require("path");

const VERSIONS = {
  androidGradlePlugin: "9.5.3",   // also needs Gradle 9.6.0: see android-template/gradle/wrapper/gradle-wrapper.properties
  kotlin: "2.5.0",
  composeBom: "2026.12.00",
  activityCompose: "1.13.0",
  coil: "2.7.0",
  compileSdk: 37, compileSdkMinor: 2, minSdk: 24, targetSdk: 36,
};

const TOML = `[versions]
androidGradlePlugin = "${VERSIONS.androidGradlePlugin}"
androidx-activity-compose = "${VERSIONS.activityCompose}"
androidx-compose-bom = "${VERSIONS.composeBom}"
coil = "${VERSIONS.coil}"
kotlin = "${VERSIONS.kotlin}"

[libraries]
androidx-activity-compose = { module = "androidx.activity:activity-compose", version.ref = "androidx-activity-compose" }
androidx-compose-bom = { module = "androidx.compose:compose-bom", version.ref = "androidx-compose-bom" }
androidx-compose-foundation = { module = "androidx.compose.foundation:foundation" }
androidx-compose-foundation-layout = { module = "androidx.compose.foundation:foundation-layout" }
androidx-compose-material3 = { module = "androidx.compose.material3:material3" }
androidx-compose-runtime = { module = "androidx.compose.runtime:runtime" }
androidx-compose-ui = { module = "androidx.compose.ui:ui" }
coil-kt-compose = { module = "io.coil-kt:coil-compose", version.ref = "coil" }

[plugins]
android-application = { id = "com.android.application", version.ref = "androidGradlePlugin" }
compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
`;

const ROOT_BUILD = `// Top-level build file: nothing to change here.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.compose) apply false
}
`;

const GRADLE_PROPERTIES = `org.gradle.jvmargs=-Xmx2048m
android.useAndroidX=true
kotlin.code.style=official
`;

const settings = (name) => `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${name}"
include(":app")
`;

const appBuild = (pkg, coil, rooms, calls, push, mesh, scene3d) => `import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.compose)
}

android {
    compileSdk = ${VERSIONS.compileSdk}
    compileSdkMinor = ${VERSIONS.compileSdkMinor}
    namespace = "${pkg}"

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${VERSIONS.minSdk}
        targetSdk = ${VERSIONS.targetSdk}
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
        }
    }
    kotlin {
        compilerOptions {
            jvmTarget = JvmTarget.fromTarget("17")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
    }
}

dependencies {
    val composeBom = platform(libs.androidx.compose.bom)
    implementation(composeBom)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.runtime)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.foundation.layout)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.material3)
${scene3d ? "    implementation(\"io.github.sceneview:sceneview:4.88.0\")\n" : ""}${coil ? "    implementation(libs.coil.kt.compose)\n" : ""}${rooms ? "    implementation(\"com.squareup.okhttp3:okhttp:4.12.0\")\n" : ""}${calls ? "    implementation(\"io.getstream:stream-webrtc-android:1.3.10\")\n" : ""}${push ? "    implementation(platform(\"com.google.firebase:firebase-bom:35.3.0\"))\n    implementation(\"com.google.firebase:firebase-messaging\")\n" : ""}${mesh ? "    implementation(\"com.google.android.gms:play-services-nearby:19.3.0\")\n" : ""}}
`;

const manifest = (permissions, camera, calls) => `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
${permissions.map((p) => `
    <uses-permission android:name="android.permission.${p}" />`).join("")}
    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.IbrionApp"
        android:enableOnBackInvokedCallback="true">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize"${calls ? `
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"` : ""}>
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>${camera ? `
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.photos"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/ib_paths" />
        </provider>` : ""}
    </application>
</manifest>
`;

const xmlEscape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "\\'");

const THEMES = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.IbrionApp" parent="android:Theme.Material.Light.NoActionBar" />
</resources>
`;

const README = (name, pkg) => `# ${name}: Android project made by Ibrion

1. Install the newest stable **Android Studio** (this project uses very recent Android tools, so an old Studio will refuse it).
2. Android Studio: **Open** (not "New Project") and choose this folder. Wait for the first sync.
   If it offers to install the "Android SDK Platform ${VERSIONS.compileSdk}" or a newer Gradle/JDK, say yes.
3. Plug in a phone with USB debugging on (or start an emulator) and press the green **Run** button.

Do not edit \`app/src/main/java/.../MainActivity.kt\` by hand: change your .box file and run
\`node ibrion.js yourapp.box --android <this folder> --pkg ${pkg}\` again. It overwrites the app code and keeps the rest.

Tool versions come from Google's sample app (see ibrion_android.js). If Android Studio asks to update the Android Gradle Plugin,
you can let it.
`;

function validPackage(pkg) {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg) && !pkg.split(".").some((p) => KOTLIN_RESERVED.has(p));
}
const KOTLIN_RESERVED = new Set(["as", "break", "class", "continue", "do", "else", "false", "for", "fun", "if", "in", "interface", "is", "null", "object", "package", "return", "super", "this", "throw", "true", "try", "typealias", "val", "var", "when", "while", "java", "kotlin"]);

// ast: the program; outDir: the folder to write into. Returns the list of files written.
function writeAndroidProject(ast, outDir, opts = {}) {
  const { compileToKotlin } = require("./ibrion_kotlin.js");
  const pkg = opts.pkg || "com.example.ibrionapp";
  if (!validPackage(pkg)) throw new Error(`'${pkg}' is not a good package name. Use lowercase words with dots, like com.example.myapp`);
  const info = {};
  const kotlin = compileToKotlin(ast, { pkg, coil: true, info, engine: opts.engine });
  const name = (info.title || "Ibrion App").replace(/[^A-Za-z0-9 _-]/g, "").trim() || "IbrionApp";
  // pictures in the "images" folder next to the .box file travel inside the app
  const imageDir = path.join(opts.sourceDir || ".", "images");
  for (const m of kotlin.matchAll(/(?:ibImageModel|ibSprites\.get)\("(images\/[^"$]+)"\)/g)) {
    if (!fs.existsSync(path.join(opts.sourceDir || ".", m[1]))) throw new Error(`Picture not found: ${m[1]} (put it in the 'images' folder next to your .box file)`);
  }
  const written = [];
  const put = (rel, text, exec) => {
    const file = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, "utf-8");
    if (exec) fs.chmodSync(file, 0o755);
    written.push(rel);
  };
  put("settings.gradle.kts", settings(name.replace(/"/g, "")));
  put("build.gradle.kts", ROOT_BUILD);
  put("gradle.properties", GRADLE_PROPERTIES);
  put("gradle/libs.versions.toml", TOML);
  put("app/build.gradle.kts", appBuild(pkg, info.usesImages, info.usesRooms, info.usesCall, info.usesPush, info.usesMesh, info.usesScene3d));
  // 3D models in the "models" folder next to the .box file travel inside the app
  const modelDir = path.join(opts.sourceDir || ".", "models");
  if (info.usesScene3d && fs.existsSync(modelDir)) {
    const to = path.join(outDir, "app/src/main/assets/models");
    fs.mkdirSync(to, { recursive: true });
    for (const f of fs.readdirSync(modelDir).filter((n) => n.endsWith(".glb"))) fs.copyFileSync(path.join(modelDir, f), path.join(to, f));
  }
  const usesCamera = kotlin.includes("ActivityResultContracts.TakePicture()");   // the FileProvider, also used for video
  if (usesCamera) put("app/src/main/res/xml/ib_paths.xml", `<?xml version="1.0" encoding="utf-8"?>\n<paths>\n    <cache-path name="photos" path="." />\n</paths>\n`);
  put("app/src/main/AndroidManifest.xml", manifest([...new Set([...(info.permissions || []), ...(/AsyncImage\(model/.test(kotlin) || info.needsInternet ? ["INTERNET"] : [])])], usesCamera, info.usesCall));
  put("app/src/main/res/values/strings.xml", `<resources>\n    <string name="app_name">${xmlEscape(info.title || name)}</string>\n</resources>\n`);
  put("app/src/main/res/values/themes.xml", THEMES);
  // Firebase settings for notifications: the same values Google's Gradle plugin would read from google-services.json
  if (info.usesPush) {
    const file = [opts.sourceDir || ".", path.join(opts.sourceDir || ".", ".."), __dirname].map((d) => path.join(d, "google-services.json")).find((f) => fs.existsSync(f));
    const config = file && JSON.parse(fs.readFileSync(file, "utf-8"));
    const client = config && config.client.find((c) => c.client_info.android_client_info.package_name === pkg);
    if (!client) throw new Error(`cloud.enablePush() needs your Firebase file: put google-services.json (for package ${pkg}) next to your .box file`);
    const values = { google_app_id: client.client_info.mobilesdk_app_id, gcm_defaultSenderId: config.project_info.project_number, google_api_key: client.api_key[0].current_key, project_id: config.project_info.project_id };
    put("app/src/main/res/values/firebase.xml", `<resources>\n${Object.entries(values).map(([k, v]) => `    <string name="${k}" translatable="false">${xmlEscape(String(v))}</string>\n`).join("")}</resources>\n`);
  }
  put(`app/src/main/java/${pkg.replace(/\./g, "/")}/MainActivity.kt`, kotlin);
  if (!fs.existsSync(path.join(outDir, "README_ANDROID.md"))) put("README_ANDROID.md", README(name, pkg));
  // Gradle's own wrapper (so ./gradlew and Android Studio know which Gradle to download)
  const tpl = path.join(__dirname, "android-template");
  for (const rel of ["gradlew", "gradlew.bat", "gradle/wrapper/gradle-wrapper.jar", "gradle/wrapper/gradle-wrapper.properties"]) {
    const from = path.join(tpl, rel);
    if (!fs.existsSync(from)) throw new Error(`android-template/${rel} is missing (copy the folder from the Ibrion repo)`);
    const to = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    if (rel === "gradlew") fs.chmodSync(to, 0o755);
    written.push(rel);
  }
  if ((info.usesImages || kotlin.includes("ibSprites.get(")) && fs.existsSync(imageDir)) {
    fs.cpSync(imageDir, path.join(outDir, "app/src/main/assets/images"), { recursive: true });
  }
  return { files: written, pkg, name, info };
}

module.exports = { writeAndroidProject, VERSIONS, validPackage };
