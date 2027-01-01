#!/usr/bin/env node
const PUSH_RUNTIME = require("fs").readFileSync(require("path").join(__dirname, "ibrion_push_runtime.kt"), "utf-8");
const MESH_RUNTIME = require("fs").readFileSync(require("path").join(__dirname, "ibrion_mesh_runtime.kt"), "utf-8");
const SCENE3D_RUNTIME = require("fs").readFileSync(require("path").join(__dirname, "ibrion_3d_runtime.kt"), "utf-8");
const WORLD_RUNTIME = require("fs").readFileSync(require("path").join(__dirname, "ibrion_world_runtime.kt"), "utf-8");
const CALL_RUNTIME = require("fs").readFileSync(require("path").join(__dirname, "ibrion_call_runtime.kt"), "utf-8");
// ============================================================
// IBRION — M6: KOTLIN / JETPACK COMPOSE OUTPUT (stage 1)
//
// Takes the AST from parse() and writes a Kotlin source file.
//   screens  -> real Jetpack Compose (Column, Row, Text, Button)
//   logic    -> plain Kotlin (fun, if, while, for, lists, maps)
//
// Usage:
//   node ibrion_kotlin.js app.box                 -> app.kt  (Android, if it has screens)
//   node ibrion_kotlin.js app.box --console       -> app.kt  (plain Kotlin with main(), for testing)
//   node ibrion_kotlin.js app.box --pkg com.me.app
// ============================================================
const fs = require("fs");
const path = require("path");

// The engine is loaded only when needed (ibrion.js can hand itself in through opts.engine,
// which avoids a circular require when you run `node ibrion.js app.box --kotlin`).
function loadEngine() {
  try { return require("./ibrion.js"); } catch (e) { return require("./boxlang.js"); }
}

const { STD_KT, stdKtName } = require("./ibrion_kotlin_std.js");

// ---------- small helpers ----------
const KOTLIN_KEYWORDS = new Set([
  "as", "break", "class", "continue", "do", "else", "false", "for", "fun", "if", "in",
  "interface", "is", "null", "object", "package", "return", "super", "this", "throw",
  "true", "try", "typealias", "typeof", "val", "var", "when", "while"
]);
const kname = (n) => (KOTLIN_KEYWORDS.has(n) ? "`" + n + "`" : n);
const pad = (n) => "    ".repeat(n);

function unsupported(what, line) {
  throw new Error(`${line ? `[Line ${line}] ` : ""}Kotlin output does not support ${what} yet.`);
}

// Ibrion type names: number | text | bool | list | map | any
function normType(name) {
  return ["number", "text", "bool", "list", "map"].includes(name) ? name : "any";
}
function ktType(t) {
  return {
    number: "Double", text: "String", bool: "Boolean",
    list: "MutableList<Any?>", map: "MutableMap<String, Any?>", any: "Any?"
  }[t];
}
function ktDefault(t) {
  return {
    number: "0.0", text: '""', bool: "false",
    list: "mutableListOf()", map: "mutableMapOf()", any: "null"
  }[t];
}
function numLit(v) {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return `${v}.0`;
  return String(v);
}
function escKt(s) {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\$/g, "\\$")
    .replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/\r/g, "\\r");
}
function newEnv(parent) { return { vars: new Map(), funcs: new Map(), mods: new Map(), parent }; }
function lookupMod(env, name) {
  for (let e = env; e; e = e.parent) if (e.mods.has(name)) return e.mods.get(name);
  return null;
}
const fnName = (fn) => fn.ktName || kname(fn.name);
function lookupVar(env, name) {
  for (let e = env; e; e = e.parent) if (e.vars.has(name)) return e.vars.get(name);
  return null;
}
function lookupFn(env, name) {
  for (let e = env; e; e = e.parent) if (e.funcs.has(name)) return e.funcs.get(name);
  return null;
}

// ---------- runtime helpers written at the top of every .kt file ----------
const PRELUDE = `
// ---- Ibrion runtime helpers (small, same on every platform) ----
class IbrionError(message: String) : Exception(message)

fun ibShow(v: Any?): String = when (v) {
    null -> "none"
    is Double -> if (v == Math.rint(v) && Math.abs(v) < 1e15) v.toLong().toString() else v.toString()
    is List<*> -> "[" + v.joinToString(", ") { ibShow(it) } + "]"
    is Map<*, *> -> "{" + v.entries.joinToString(",") { "\\"" + it.key + "\\":" + ibJson(it.value) } + "}"
    else -> v.toString()
}
fun ibJson(v: Any?): String = when (v) {
    null -> "null"
    is String -> ibQuote(v)
    is List<*> -> "[" + v.joinToString(",") { ibJson(it) } + "]"
    is Map<*, *> -> "{" + v.entries.joinToString(",") { "\\"" + it.key + "\\":" + ibJson(it.value) } + "}"
    else -> ibShow(v)
}
fun ibQuote(s: String): String {
    val out = StringBuilder("\\"")
    for (c in s) when (c) {
        '"' -> out.append("\\\\\\"")
        '\\\\' -> out.append("\\\\\\\\")
        '\\n' -> out.append("\\\\n")
        '\\r' -> out.append("\\\\r")
        '\\t' -> out.append("\\\\t")
        else -> if (c < ' ') out.append("\\\\u" + c.code.toString(16).padStart(4, '0')) else out.append(c)
    }
    return out.append('"').toString()
}
fun ibPow(a: Double, b: Double): Double {
    val r = Math.pow(a, b)
    if (r.isNaN()) throw IbrionError("That power has no real answer")
    return r
}
fun ibTruthy(v: Any?): Boolean = !(v == null || v == false)
fun ibNum(v: Any?): Double = v as? Double ?: throw IbrionError("Expected a number")
fun ibEq(a: Any?, b: Any?): Boolean = a == b
fun ibAdd(a: Any?, b: Any?): Any? =
    if (a is List<*> && b is List<*>) ibConcat(a, b)
    else if (a is String || b is String) ibShow(a) + ibShow(b) else ibNum(a) + ibNum(b)
fun ibConcat(a: List<*>, b: List<*>): MutableList<Any?> = ArrayList<Any?>(a + b)
fun ibAnd(a: Any?, b: () -> Any?): Any? = if (ibTruthy(a)) b() else a
fun ibOr(a: Any?, b: () -> Any?): Any? = if (ibTruthy(a)) a else b()
fun ibMod(a: Double, b: Double): Double {
    if (b == 0.0) throw IbrionError("Cannot divide by zero")
    return a % b
}
fun ibDiv(a: Double, b: Double): Double {
    if (b == 0.0) throw IbrionError("Cannot divide by zero")
    return a / b
}
fun ibHeadsUp(size: Int, what: String, i: Any?, line: Int) {
    if (line == 0 || i !is Double || i != Math.rint(i) || (i >= 0 && i < size)) return
    if (!ibNoted.add(line)) return
    val unit = if (what == "text") "letter(s)" else "item(s)"
    val has = if (size == 0) "your " + what + " is empty" else "your " + what + " has " + size + " " + unit
    ibNote("Heads up (line " + line + "): " + has + ", so there's nothing at position " + i.toLong() + ". Positions start at 0.")
}
val ibNoted = mutableSetOf<Int>()
fun ibAt(o: Any?, i: Any?, line: Int = 0): Any? = when (o) {
    is List<*> -> { ibHeadsUp(o.size, "list", i, line); if (i is Double && i == Math.rint(i)) o.getOrNull(i.toInt()) else null }
    is String -> { ibHeadsUp(o.length, "text", i, line); if (i is Double && i == Math.rint(i)) o.getOrNull(i.toInt())?.toString() else null }
    is Map<*, *> -> {
        if (i !is String) throw IbrionError("A map key must be text, got " + ibType(i))
        @Suppress("UNCHECKED_CAST") (o as Map<String, Any?>)[i]
    }
    else -> throw IbrionError("Can only index into a list, text or map")
}
@Suppress("UNCHECKED_CAST")
fun ibMember(o: Any?, p: String): Any? = when {
    o == null -> throw IbrionError("Cannot read '." + p + "' of none")
    p == "length" && o is List<*> -> o.size.toDouble()
    p == "length" && o is String -> o.length.toDouble()
    o is Map<*, *> -> (o as Map<String, Any?>)[p]
    else -> null
}
@Suppress("UNCHECKED_CAST")
fun ibSetKey(o: Any?, k: Any?, v: Any?) {
    when (o) {
        is MutableMap<*, *> -> {
            if (k !is String) throw IbrionError("A map key must be text, got " + ibType(k))
            (o as MutableMap<String, Any?>)[k] = v
        }
        is MutableList<*> -> {
            val i = ibNum(k)
            if (i != Math.rint(i) || i < 0 || i >= o.size) throw IbrionError("Position " + ibShow(i) + " is outside the list (it has " + o.size + " item(s))")
            (o as MutableList<Any?>)[i.toInt()] = v
        }
        else -> throw IbrionError("Can only change a field of a map or a position in a list")
    }
}
fun ibLen(o: Any?): Double = when (o) {
    is List<*> -> o.size.toDouble()
    is String -> o.length.toDouble()
    is Map<*, *> -> o.size.toDouble()
    else -> throw IbrionError("'len' needs a list, text or map")
}
fun ibType(v: Any?): String = when (v) {
    null -> "none"
    is Double -> "number"
    is String -> "text"
    is Boolean -> "bool"
    is List<*> -> "list"
    is Map<*, *> -> "map"
    else -> "function"
}
fun ibCmp(a: Any?, b: Any?): Int = when {
    a == null -> if (b == null) 0 else 1
    b == null -> -1
    a is Double && b is Double -> a.compareTo(b)
    else -> a.toString().compareTo(b.toString())
}
fun ibNumber(v: Any?): Double {
    if (v is Double) return v
    if (v is String) {
        val t = v.trim()
        val n = if (t.isEmpty() || "dDfF".contains(t.last())) null else t.toDoubleOrNull()
        if (n != null && !n.isNaN()) return n
    }
    throw IbrionError("Cannot turn " + ibShow(v) + " into a number")
}
@Suppress("UNCHECKED_CAST")
fun ibInsert(list: Any?, at: Any?, value: Any?): Any? {
    if (list !is MutableList<*>) throw IbrionError("'.insert()' can only be used on a list")
    val i = ibNum(at)
    if (i != Math.rint(i) || i < 0 || i > list.size) throw IbrionError("Position " + ibShow(i) + " is outside the list (it has " + list.size + " item(s))")
    (list as MutableList<Any?>).add(i.toInt(), value)
    return null
}
@Suppress("UNCHECKED_CAST")
fun ibRemove(o: Any?, at: Any?): Any? {
    if (o is MutableMap<*, *>) {
        if (at !is String) throw IbrionError("A map key must be text, got " + ibType(at))
        return (o as MutableMap<String, Any?>).remove(at)
    }
    if (o !is MutableList<*>) throw IbrionError("'.remove()' can only be used on a list or a map")
    val i = ibNum(at)
    if (i != Math.rint(i) || i < 0 || i >= o.size) throw IbrionError("Position " + ibShow(i) + " is outside the list (it has " + o.size + " item(s))")
    return o.removeAt(i.toInt())
}
fun ibEntries(o: Any?): List<Pair<Any?, Any?>> = when (o) {
    is List<*> -> o.mapIndexed { i, x -> Pair<Any?, Any?>(i.toDouble(), x) }
    is String -> o.codePoints().toArray().mapIndexed { i, c -> Pair<Any?, Any?>(i.toDouble(), String(Character.toChars(c))) }
    is Map<*, *> -> o.entries.map { Pair<Any?, Any?>(it.key, it.value) }
    else -> throw IbrionError("Can only loop with 'for a, b in' over a list, text or map")
}
fun ibIter(o: Any?): List<Any?> = when (o) {
    is List<*> -> o.toList()
    is String -> o.map { it.toString() }
    else -> throw IbrionError("Can only loop with 'for .. in' over a list or text")
}
`;

// asking the user: shared by both outputs
const ASK_RUNTIME = `
// ---- asking the user (collect / request) ----
fun ibLaunch(block: suspend () -> Unit) {
    block.startCoroutine(Continuation(EmptyCoroutineContext) { r ->
        val e = r.exceptionOrNull()
        if (e != null) ibReportError(e)
    })
}
fun ibConvert(name: String, type: String, raw: String?): Any? {
    if (raw == null) return null
    if (type == "number") {
        val t = raw.trim()
        val n = if (t.isEmpty() || "dDfF".contains(t.last())) null else t.toDoubleOrNull()
        if (n == null || n.isNaN()) throw IbrionError("'" + raw + "' is not a number")
        return n
    }
    if (type == "bool") {
        val t = raw.trim().lowercase()
        if (t in listOf("yes", "y", "true", "1")) return true
        if (t in listOf("no", "n", "false", "0")) return false
        throw IbrionError("'" + raw + "' is not yes or no")
    }
    return raw
}
suspend fun ibCollect(name: String, type: String, question: String, hidden: Boolean, required: Boolean): Any? {
    var raw = ibAskRaw(question, hidden, required, null)
    if (required) {
        while (raw != null && raw.trim().isEmpty()) {
            val note = "'" + name + "' is required. Please answer."
            println(note)
            raw = ibAskRaw(question, hidden, true, note)
        }
        if (raw == null) throw IbrionError("'" + name + "' is required, but no answer was given")
    }
    return ibConvert(name, type, raw)
}
`;

// terminal version of the things that talk to the person (used for testing on a computer)
const CONSOLE_DEVICE = `
fun ibReportError(e: Throwable) { println("ERROR: " + (e.message ?: e.toString())) }
suspend fun ibAskRaw(question: String, hidden: Boolean, required: Boolean, note: String?): String? {
    System.err.println(question)
    return readLine()
}
suspend fun ibCamera(): Any? = throw IbrionError("'camera.take()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibContacts(): Any? = throw IbrionError("'contacts.list()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibRecordVideo(): Any? = throw IbrionError("'camera.recordVideo()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibMicStart(): Any? = throw IbrionError("'microphone.start()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibMicStop(): Any? = throw IbrionError("'microphone.stop()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibGallery(): Any? = throw IbrionError("'gallery.pick()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibLocation(): Any? = throw IbrionError("'location.get()' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibPermission(device: String): Boolean = throw IbrionError("'request " + device + "' needs a phone or a browser, it does not work in terminal programs")
suspend fun ibCloud(base: String, key: String, op: String, a: List<Any?>): Any? = throw IbrionError("cloud only works in web and Android screens")
suspend fun ibGet(url: String, body: String? = null): Any? = throw IbrionError("'get' only works in web builds (it needs a browser)")
fun ibToast(text: String) { println("[toast] " + text) }
fun ibNote(text: String) { System.err.println(text) }
fun ibNotify(text: String) { println("[notification] " + text) }
`;

// phone version
const ANDROID_DEVICE = `
// ---- the phone: toasts, notifications and the question box ----
object IbApp { var context: android.content.Context? = null; var title: String = "" }

fun ibReportError(e: Throwable) {
    println("ERROR: " + (e.message ?: e.toString()))
    val c = IbApp.context
    if (c != null) android.widget.Toast.makeText(c, e.message ?: e.toString(), android.widget.Toast.LENGTH_LONG).show()
}
fun ibToast(text: String) {
    val c = IbApp.context ?: return
    android.widget.Toast.makeText(c, text, android.widget.Toast.LENGTH_SHORT).show()
}
fun ibNote(text: String) {
    println(text)
    val c = IbApp.context ?: return
    android.os.Handler(android.os.Looper.getMainLooper()).post {
        android.widget.Toast.makeText(c, text, android.widget.Toast.LENGTH_LONG).show()
    }
}
fun ibNotify(text: String) {
    val c = IbApp.context ?: return
    val nm = c.getSystemService(android.content.Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
    val builder = if (android.os.Build.VERSION.SDK_INT >= 26) {
        nm.createNotificationChannel(android.app.NotificationChannel("ibrion", "Ibrion", android.app.NotificationManager.IMPORTANCE_DEFAULT))
        android.app.Notification.Builder(c, "ibrion")
    } else {
        @Suppress("DEPRECATION") android.app.Notification.Builder(c)
    }
    nm.notify((System.currentTimeMillis() % 100000).toInt(), builder.setContentTitle(text).setSmallIcon(android.R.drawable.ic_dialog_info).build())
}

fun ibSave(ctx: android.content.Context, key: String, value: Any?) {
    ctx.getSharedPreferences("ibrion", 0).edit().putString(key, ibJson(value)).apply()
}
fun ibLoad(ctx: android.content.Context, key: String, default: Any?): Any? {
    val raw = ctx.getSharedPreferences("ibrion", 0).getString(key, null) ?: return default
    return try { IbJsonReader(raw).value() } catch (e: Exception) { default }
}
class IbJsonReader(private val s: String) {
    private var i = 0
    private fun ws() { while (i < s.length && s[i].isWhitespace()) i++ }
    fun value(): Any? {
        ws()
        return when {
            s[i] == '{' -> obj()
            s[i] == '[' -> arr()
            s[i] == '"' -> str()
            s.startsWith("true", i) -> { i += 4; true }
            s.startsWith("false", i) -> { i += 5; false }
            s.startsWith("null", i) -> { i += 4; null }
            else -> num()
        }
    }
    private fun obj(): Any? {
        i++
        val m = LinkedHashMap<String, Any?>()
        ws()
        if (s[i] == '}') { i++; return m }
        while (true) {
            ws(); val k = str(); ws(); i++
            m[k] = value(); ws()
            if (s[i] == ',') { i++; continue }
            i++; break
        }
        return m
    }
    private fun arr(): Any? {
        i++
        val l = ArrayList<Any?>()
        ws()
        if (s[i] == ']') { i++; return l }
        while (true) {
            l.add(value()); ws()
            if (s[i] == ',') { i++; continue }
            i++; break
        }
        return l
    }
    private fun str(): String {
        i++
        val sb = StringBuilder()
        while (s[i] != '"') {
            if (s[i] == '\\\\') {
                i++
                when (s[i]) {
                    'n' -> sb.append('\\n')
                    't' -> sb.append('\\t')
                    'r' -> sb.append('\\r')
                    'u' -> { sb.append(s.substring(i + 1, i + 5).toInt(16).toChar()); i += 4 }
                    else -> sb.append(s[i])
                }
            } else sb.append(s[i])
            i++
        }
        i++
        return sb.toString()
    }
    private fun num(): Double {
        val st = i
        while (i < s.length && (s[i].isDigit() || s[i] in "+-.eE")) i++
        return s.substring(st, i).toDouble()
    }
}

// camera, location, permissions: the activity registers the launchers (see MainActivity below)
object IbDevice {
    var photoDone: ((android.graphics.Bitmap?) -> Unit)? = null
    var permDone: ((Boolean) -> Unit)? = null
    var takePhoto: (() -> Unit)? = null
    var pickDone: ((android.net.Uri?) -> Unit)? = null
    var pickPhoto: (() -> Unit)? = null
    var videoDone: ((Boolean) -> Unit)? = null
    var recordVideo: ((java.io.File) -> Boolean)? = null
    var recorder: android.media.MediaRecorder? = null
    var recording: java.io.File? = null
    var micWanted = false
    var askPermission: ((String) -> Unit)? = null
}
suspend fun ibPermission(device: String): Boolean {
    val name = when (device) {
        "camera" -> "android.permission.CAMERA"
        "microphone" -> "android.permission.RECORD_AUDIO"
        "contacts" -> "android.permission.READ_CONTACTS"
        "location" -> "android.permission.ACCESS_FINE_LOCATION"
        else -> if (device.startsWith("android.")) device else "android.permission.POST_NOTIFICATIONS"
    }
    if (device == "notifications" && android.os.Build.VERSION.SDK_INT < 33) return true
    val c = IbApp.context ?: return false
    if (c.checkSelfPermission(name) == android.content.pm.PackageManager.PERMISSION_GRANTED) return true
    val ask = IbDevice.askPermission ?: return false
    return suspendCoroutine { cont -> IbDevice.permDone = { cont.resume(it) }; ask(name) }
}
fun ibReadPhoto(file: java.io.File): android.graphics.Bitmap? = runCatching {
    if (android.os.Build.VERSION.SDK_INT >= 28) {   // this also turns the photo the right way up
        android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(file)) { decoder, info, _ ->
            decoder.allocator = android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE
            decoder.setTargetSampleSize(maxOf(1, maxOf(info.size.width, info.size.height) / 1600))
        }
    } else {
        val bounds = android.graphics.BitmapFactory.Options()
        bounds.inJustDecodeBounds = true
        android.graphics.BitmapFactory.decodeFile(file.path, bounds)
        val options = android.graphics.BitmapFactory.Options()
        options.inSampleSize = maxOf(1, maxOf(bounds.outWidth, bounds.outHeight) / 1600)
        android.graphics.BitmapFactory.decodeFile(file.path, options)
    }
}.getOrNull()
suspend fun ibCamera(): Any? {
    if (!ibPermission("camera")) return null
    val take = IbDevice.takePhoto ?: return null
    val bmp = suspendCoroutine<android.graphics.Bitmap?> { cont -> IbDevice.photoDone = { cont.resume(it) }; take() }
    if (bmp == null) return null
    val out = java.io.ByteArrayOutputStream()
    bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, out)
    return "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
}
// video and voice notes are kept as files; the result is their address, "file://..."
suspend fun ibRecordVideo(): Any? {
    if (!ibPermission("camera")) return null
    val record = IbDevice.recordVideo ?: return null
    val c = IbApp.context ?: return null
    val file = java.io.File(c.cacheDir, "ib_video_" + System.currentTimeMillis() + ".mp4")
    val ok = suspendCoroutine<Boolean> { cont ->
        IbDevice.videoDone = { cont.resume(it) }
        if (!record(file)) cont.resume(false)
    }
    return if (ok && file.length() > 0) "file://" + file.absolutePath else null
}
suspend fun ibMicStart(): Any? {
    if (IbDevice.recorder != null) return true
    IbDevice.micWanted = true
    if (!ibPermission("microphone") || !IbDevice.micWanted || IbDevice.recorder != null) return false
    val c = IbApp.context ?: return false
    val file = java.io.File(c.cacheDir, "ib_voice_" + System.currentTimeMillis() + ".m4a")
    return runCatching {
        @Suppress("DEPRECATION") val r = android.media.MediaRecorder()
        r.setAudioSource(android.media.MediaRecorder.AudioSource.MIC)
        r.setOutputFormat(android.media.MediaRecorder.OutputFormat.MPEG_4)
        r.setAudioEncoder(android.media.MediaRecorder.AudioEncoder.AAC)
        r.setOutputFile(file.absolutePath)
        r.prepare()
        r.start()
        IbDevice.recorder = r
        IbDevice.recording = file
    }.isSuccess
}
suspend fun ibMicStop(): Any? {
    IbDevice.micWanted = false
    val r = IbDevice.recorder ?: return null
    IbDevice.recorder = null
    val ok = runCatching { r.stop() }.isSuccess   // stop() fails when the press was too short
    r.release()
    val file = IbDevice.recording ?: return null
    return if (ok) "file://" + file.absolutePath else null
}
suspend fun ibContacts(): Any? {
    val out = mutableListOf<Any?>()
    if (!ibPermission("contacts")) return out
    val c = IbApp.context ?: return out
    val phone = android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI
    val name = android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME
    val number = android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER
    runCatching {
        c.contentResolver.query(phone, arrayOf(name, number), null, null, "$name ASC")?.use { rows ->
            while (rows.moveToNext()) out.add(linkedMapOf<String, Any?>("name" to (rows.getString(0) ?: ""), "phone" to (rows.getString(1) ?: "")))
        }
    }
    return out
}
// the system photo picker: no permission needed, the app only gets the picture that was chosen
suspend fun ibGallery(): Any? {
    val pick = IbDevice.pickPhoto ?: return null
    val uri = suspendCoroutine<android.net.Uri?> { cont -> IbDevice.pickDone = { cont.resume(it) }; pick() } ?: return null
    val c = IbApp.context ?: return null
    val file = java.io.File(c.cacheDir, "ib_pick")
    val copied = runCatching {
        c.contentResolver.openInputStream(uri)!!.use { input -> file.outputStream().use { input.copyTo(it) } }
    }.isSuccess
    val bmp = (if (copied) ibReadPhoto(file) else null) ?: return null
    val out = java.io.ByteArrayOutputStream()
    bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, out)
    return "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
}
suspend fun ibLocation(): Any? {
    if (!ibPermission("location")) return null
    val c = IbApp.context ?: return null
    val lm = c.getSystemService(android.content.Context.LOCATION_SERVICE) as android.location.LocationManager
    fun last(): android.location.Location? = try {
        lm.getLastKnownLocation(android.location.LocationManager.GPS_PROVIDER)
            ?: lm.getLastKnownLocation(android.location.LocationManager.NETWORK_PROVIDER)
    } catch (e: SecurityException) { null }
    // ask for a new position; after 10 seconds without one, use the last known one
    val loc = suspendCoroutine<android.location.Location?> { cont ->
        val provider = if (lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)) android.location.LocationManager.GPS_PROVIDER
            else android.location.LocationManager.NETWORK_PROVIDER
        val main = android.os.Handler(android.os.Looper.getMainLooper())
        var done = false
        val listener = object : android.location.LocationListener {
            override fun onLocationChanged(location: android.location.Location) {
                if (!done) { done = true; lm.removeUpdates(this); cont.resume(location) }
            }
            override fun onStatusChanged(p: String?, status: Int, extras: android.os.Bundle?) {}
            override fun onProviderEnabled(p: String) {}
            override fun onProviderDisabled(p: String) {}
        }
        try {
            lm.requestSingleUpdate(provider, listener, android.os.Looper.getMainLooper())
            main.postDelayed({ if (!done) { done = true; lm.removeUpdates(listener); cont.resume(last()) } }, 10000L)
        } catch (e: Exception) { done = true; cont.resume(last()) }
    }
    return if (loc == null) null else mutableMapOf<String, Any?>("lat" to loc.latitude, "lng" to loc.longitude)
}
var ibUid = ""
var ibToken = ""   // who is logged in (forgotten when the app closes)
var ibPushLogout: (() -> Unit)? = null
suspend fun ibCloud(base: String, key: String, op: String, a: List<Any?>): Any? = suspendCoroutine { cont ->
    Thread {
        val result: Result<Any?> = try {
            val sign = op == "signup" || op == "login" || op == "verifyCode"
            var method = "POST"
            var path = ""
            var body: String? = null
            if (op == "sendCode" || op == "verifyCode") {
                val phone = a[0].toString().replace(Regex("[\\\\s-]"), "")
                if (!Regex("[+][0-9]{8,15}").matches(phone)) throw IbrionError("Write the phone number with its country code, like +2348012345678")
                path = "/auth/v1/" + (if (op == "sendCode") "otp" else "verify")
                body = ibJson(if (op == "sendCode") mapOf("phone" to phone) else mapOf("type" to "sms", "phone" to phone, "token" to a[1].toString().trim()))
            } else if (sign) {
                path = "/auth/v1/" + (if (op == "signup") "signup" else "token?grant_type=password")
                body = ibJson(mapOf("email" to a[0], "password" to a[1]))
            } else if (op != "logout") {
                path = "/rest/v1/" + java.net.URLEncoder.encode(a[0].toString(), "UTF-8")
                if (op == "save") body = ibJson(a[1])
                else if (op == "find") {
                    method = "GET"; path += "?select=*"
                    val col = a.getOrNull(1)?.toString() ?: ""
                    if (col.isNotEmpty()) path += "&order=" + java.net.URLEncoder.encode(col.removePrefix("-"), "UTF-8") + (if (col.startsWith("-")) ".desc" else ".asc")
                    val most = a.getOrNull(2) as? Number
                    if (most != null) path += "&limit=" + maxOf(0, most.toInt())
                    if (a.size > 3) {
                        val only = a[3] as? Map<*, *> ?: throw IbrionError("The 4th value of cloud.find is a map, like { post_id: 5 }")
                        for ((col, v) in only) {
                            val text = if (v is Double && v % 1.0 == 0.0) v.toLong().toString() else v.toString()
                            path += "&" + java.net.URLEncoder.encode(col.toString(), "UTF-8") + (if (v == null) "=is.null" else "=eq." + java.net.URLEncoder.encode(text, "UTF-8"))
                        }
                    }
                }
                else {
                    method = if (op == "update") "PATCH" else "DELETE"
                    val id = a[1].toString().removeSuffix(".0")
                    path += "?id=eq." + java.net.URLEncoder.encode(id, "UTF-8")
                    if (op == "update") body = ibJson(a[2])
                }
            }
            if (op == "logout") { ibPushLogout?.invoke(); ibToken = ""; ibUid = ""; Result.success(null) }
            else if (op == "upload") {   // a photo from camera.take(); gives back its public web address
                val media = a[0]?.toString() ?: ""
                val local = if (media.startsWith("file://")) java.io.File(media.removePrefix("file://")) else null
                val type = if (local != null) { if (local.name.endsWith(".m4a")) "audio/mp4" else "video/mp4" }
                    else media.substringAfter("data:", "").substringBefore(";base64,")
                if (local == null && !type.startsWith("image/")) throw IbrionError("cloud.upload needs a photo, video or voice note")
                if (ibToken.isEmpty()) throw IbrionError("Log in before uploading")
                if (local != null && local.length() > 5242880) throw IbrionError("That file is bigger than 5 MB")
                val bytes = local?.readBytes() ?: android.util.Base64.decode(media.substringAfter(";base64,"), android.util.Base64.DEFAULT)
                val ext = local?.extension ?: if (type == "image/jpeg") "jpg" else type.substringAfter("/")
                val file = ibUid + "/" + System.currentTimeMillis() + "." + ext
                val conn = java.net.URL(base + "/storage/v1/object/uploads/" + file).openConnection() as java.net.HttpURLConnection
                conn.connectTimeout = 15000
                conn.readTimeout = 30000
                conn.requestMethod = "POST"
                conn.doOutput = true
                conn.setRequestProperty("apikey", key)
                conn.setRequestProperty("Authorization", "Bearer " + ibToken)
                conn.setRequestProperty("Content-Type", type)
                conn.outputStream.use { it.write(bytes) }
                val code = conn.responseCode
                if (code !in 200..299) throw IbrionError("Upload failed (" + code + ")")
                Result.success(base + "/storage/v1/object/public/uploads/" + file)
            }
            else {
                val conn = java.net.URL(base + path).openConnection() as java.net.HttpURLConnection
                conn.connectTimeout = 15000
                conn.readTimeout = 15000
                conn.requestMethod = method
                conn.setRequestProperty("apikey", key)
                conn.setRequestProperty("Content-Type", "application/json")
                conn.setRequestProperty("Prefer", "return=representation")
                if (ibToken.isNotEmpty() && !sign) conn.setRequestProperty("Authorization", "Bearer " + ibToken)
                val send = body
                if (send != null) { conn.doOutput = true; conn.outputStream.use { it.write(send.toByteArray()) } }
                val code = conn.responseCode
                val text = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
                val data: Any? = try { IbJsonReader(text).value() } catch (e: Exception) { null }
                val map = data as? Map<*, *>
                if (code !in 200..299) throw IbrionError((map?.get("msg") ?: map?.get("error_description") ?: map?.get("message") ?: ("Request failed (" + code + ")")).toString())
                if (sign) {
                    ibToken = map?.get("access_token")?.toString() ?: ""
                    ibUid = (map?.get("user") as? Map<*, *>)?.get("id")?.toString() ?: ""
                    Result.success(if (ibToken.isEmpty()) null else a[0])
                } else Result.success(data)
            }
        } catch (e: java.net.SocketTimeoutException) {
            Result.failure(IbrionError("Request timed out"))
        } catch (e: java.io.IOException) {
            Result.failure(IbrionError("Could not reach the server"))
        } catch (e: Throwable) {
            Result.failure(e)
        }
        android.os.Handler(android.os.Looper.getMainLooper()).post { cont.resumeWith(result) }
    }.start()
}
suspend fun ibGet(url: String, body: String? = null): Any? = suspendCoroutine { cont ->
    Thread {
        val result: Result<Any?> = try {
            val conn = java.net.URL(url).openConnection() as java.net.HttpURLConnection
            conn.connectTimeout = 15000
            conn.readTimeout = 15000
            if (body != null) {   // post
                conn.requestMethod = "POST"
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(body.toByteArray()) }
            }
            val code = conn.responseCode
            if (code !in 200..299) throw IbrionError("Request failed (" + code + ")")
            val text = conn.inputStream.bufferedReader().use { it.readText() }
            Result.success(try { IbJsonReader(text).value() } catch (e: Exception) { text })
        } catch (e: java.net.SocketTimeoutException) {
            Result.failure(IbrionError("Request timed out"))
        } catch (e: java.io.IOException) {
            Result.failure(IbrionError("Could not reach the server"))
        } catch (e: Throwable) {
            Result.failure(e)
        }
        android.os.Handler(android.os.Looper.getMainLooper()).post { cont.resumeWith(result) }
    }.start()
}

class AskRequest(val question: String, val hidden: Boolean, val required: Boolean, val note: String?, val done: (String?) -> Unit)
object IbAsk { var pending by mutableStateOf<AskRequest?>(null) }

suspend fun ibAskRaw(question: String, hidden: Boolean, required: Boolean, note: String?): String? =
    suspendCoroutine { cont -> IbAsk.pending = AskRequest(question, hidden, required, note) { cont.resume(it) } }

@Composable
fun IbAskDialog() {
    val req = IbAsk.pending ?: return
    var text by remember(req) { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = { if (!req.required) { IbAsk.pending = null; req.done(null) } },
        title = { Text(req.question) },
        text = {
            Column {
                if (req.note != null) Text(req.note)
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    visualTransformation = if (req.hidden) PasswordVisualTransformation() else VisualTransformation.None,
                    singleLine = true
                )
            }
        },
        confirmButton = { Button(onClick = { IbAsk.pending = null; req.done(text) }) { Text("OK") } },
        dismissButton = if (req.required) null else ({ Button(onClick = { IbAsk.pending = null; req.done(null) }) { Text("Skip") } })
    )
}
`;

// written into the file only when the program has a 'table'
const TABLE_RUNTIME = `
// ---- tables (rows are kept in memory while the app runs) ----
var ibOnTable: (String) -> Unit = {}

class IbTable(val name: String, val fields: List<Pair<String, String>>) {
    val rows = ArrayList<MutableMap<String, Any?>>()
    var nextId = 1.0

    fun save(value: Any?) {
        for (item in (if (value is List<*>) value else listOf(value))) saveRow(item)
    }

    @Suppress("UNCHECKED_CAST")
    private fun saveRow(item: Any?) {
        if (item !is Map<*, *>) throw IbrionError("'save " + name + "' needs a map or a list of maps, got " + ibType(item))
        val given = item as Map<String, Any?>
        val row = LinkedHashMap<String, Any?>()
        for ((fname, ftype) in fields) {
            var v: Any? = null
            if (given.containsKey(fname)) v = given[fname]
            else if (fname == "id" && ftype == "number") v = nextId
            else throw IbrionError("Missing field '" + fname + "' for table '" + name + "'")
            if (ftype != "any" && ibType(v) != ftype) throw IbrionError("Field '" + fname + "' of '" + name + "' expects " + ftype + ", got " + ibType(v))
            row[fname] = v
        }
        val id = row["id"]
        if (id is Double && id >= nextId) nextId = id + 1
        rows.add(row)
        ibTableChanged(this)
    }

    fun find(where: ((Map<String, Any?>) -> Boolean)?, orderBy: String?, desc: Boolean): MutableList<Any?> {
        val found = ArrayList<MutableMap<String, Any?>>()
        for (row in rows) if (where == null || where(row)) found.add(LinkedHashMap(row))
        if (orderBy != null) found.sortWith { x, y -> (if (desc) -1 else 1) * ibCmp(x[orderBy], y[orderBy]) }
        return ArrayList<Any?>(found)
    }

    fun update(where: (Map<String, Any?>) -> Boolean, values: (Map<String, Any?>) -> Map<String, Any?>) {
        for (row in rows) {
            if (!where(row)) continue
            val nv = values(row)
            for ((k, v) in nv) {
                val ftype = fields.first { it.first == k }.second
                if (ftype != "any" && ibType(v) != ftype) throw IbrionError("Field '" + k + "' of '" + name + "' expects " + ftype + ", got " + ibType(v))
            }
            row.putAll(nv)
        }
        ibTableChanged(this)
    }

    fun delete(where: (Map<String, Any?>) -> Boolean) { rows.removeAll { where(it) }; ibTableChanged(this) }

    fun toStored(): Map<String, Any?> = mapOf("rows" to ArrayList<Any?>(rows), "nextId" to nextId)

    @Suppress("UNCHECKED_CAST")
    fun restore(v: Any?) {
        if (v !is Map<*, *>) return
        val saved = v["rows"]
        val next = v["nextId"]
        if (saved !is List<*> || next !is Double) return
        rows.clear()
        for (r in saved) if (r is MutableMap<*, *>) rows.add(r as MutableMap<String, Any?>)
        nextId = next
    }
}
`;

// what a table does when its rows change / when the app starts (console: nothing; phone: save and load)
const TABLE_HOOKS_CONSOLE = `
fun ibTableChanged(t: IbTable) { ibOnTable(t.name) }
fun ibTablesLoad(tables: List<IbTable>) {}
`;
const TABLE_HOOKS_ANDROID = `
fun ibTableChanged(t: IbTable) {
    ibOnTable(t.name)
    val c = IbApp.context ?: return
    ibSave(c, IbApp.title + ":table." + t.name, t.toStored())
}
fun ibTablesLoad(tables: List<IbTable>) {
    val c = IbApp.context ?: return
    for (t in tables) t.restore(ibLoad(c, IbApp.title + ":table." + t.name, null))
}
`;

// written into the file only for Android output with screens
const SCREEN_RUNTIME = `
// ---- screen helpers: manual state boxes and saved state (kept on the phone) ----
class IbBox<T>(var value: T)

`;

const EXTRA_RUNTIME = {
  frames: ["runtime.withFrameNanos", ""],
  anim: ["animation.core.Animatable animation.core.LinearEasing animation.core.RepeatMode animation.core.animateFloat animation.core.infiniteRepeatable animation.core.rememberInfiniteTransition animation.core.tween ui.composed ui.graphics.graphicsLayer", `
// ---- animations ----
fun Modifier.ibAnimate(kind: String): Modifier = composed {
    if (kind == "fade" || kind == "slide") {
        val once = remember { Animatable(0f) }
        LaunchedEffect(Unit) { once.animateTo(1f, tween(if (kind == "fade") 800 else 600)) }
        graphicsLayer { if (kind == "fade") alpha = once.value else translationX = (once.value - 1f) * size.width }
    } else {
        val move = rememberInfiniteTransition(label = "ib")
        val t by move.animateFloat(0f, 1f, infiniteRepeatable(
            tween(if (kind == "spin") 2000 else if (kind == "pulse") 500 else 400, easing = LinearEasing),
            if (kind == "spin") RepeatMode.Restart else RepeatMode.Reverse), label = "ib")
        graphicsLayer {
            if (kind == "spin") rotationZ = t * 360f
            else if (kind == "pulse") { scaleX = 1f + 0.08f * t; scaleY = 1f + 0.08f * t }
            else translationY = -10.dp.toPx() * t
        }
    }
}`],
  font: ["", `
// ---- Google Fonts: downloaded once (needs internet), then kept on the phone ----
@Composable
fun ibGoogleFont(name: String): FontFamily {
    val ctx = LocalContext.current
    var family by remember(name) { mutableStateOf<FontFamily>(FontFamily.Default) }
    LaunchedEffect(name) {
        val file = java.io.File(ctx.filesDir, "font_" + name.replace(" ", "_") + ".ttf")
        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            runCatching {
                if (!file.exists()) {
                    val css = java.net.URL("https://fonts.googleapis.com/css?family=" + java.net.URLEncoder.encode(name, "UTF-8")).readText()
                    val link = css.substringAfter("url(").substringBefore(")")
                    val part = java.io.File(file.path + ".part")
                    part.writeBytes(java.net.URL(link).readBytes())
                    part.renameTo(file)
                }
                android.graphics.Typeface.createFromFile(file)
            }.getOrNull()
        }?.let { family = FontFamily(it) }
    }
    return family
}`],
  sound: ["", `
// ---- sounds: beep, coin, win, boom, or the address of a sound file ----
fun ibSound(name: String) {
    val tunes = mapOf("beep" to listOf(660), "coin" to listOf(988, 1319), "win" to listOf(523, 659, 784, 1047), "boom" to listOf(110, 70))
    val notes = tunes[name]
    if (notes == null) {
        runCatching {
            val player = android.media.MediaPlayer()
            player.setDataSource(name)
            player.setOnPreparedListener { it.start() }
            player.setOnCompletionListener { it.release() }
            player.prepareAsync()
        }
        return
    }
    Thread {
        runCatching {
            val rate = 22050
            val len = rate * 9 / 100
            val data = ShortArray(len * notes.size) { i -> if ((i % len) * notes[i / len] * 2 / rate % 2 == 0) 3000 else -3000 }
            val track = android.media.AudioTrack(android.media.AudioManager.STREAM_MUSIC, rate,
                android.media.AudioFormat.CHANNEL_OUT_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT,
                data.size * 2, android.media.AudioTrack.MODE_STATIC)
            track.write(data, 0, data.size)
            track.play()
            Thread.sleep(90L * notes.size + 100)
            track.release()
        }
    }.start()
}`],
  canvas: ["foundation.Canvas foundation.layout.aspectRatio ui.draw.clipToBounds ui.geometry.Offset ui.geometry.Size ui.graphics.drawscope.DrawScope ui.graphics.nativeCanvas ui.graphics.toArgb", `
// ---- text inside a canvas ----
fun DrawScope.ibLabel(text: String, x: Float, y: Float, textHeight: Float, color: Color) {
    val paint = android.graphics.Paint()
    paint.color = color.toArgb()
    paint.textSize = textHeight
    paint.textAlign = android.graphics.Paint.Align.CENTER
    paint.isAntiAlias = true
    drawContext.canvas.nativeCanvas.drawText(text, x, y, paint)
}`],
  sprite: ["runtime.mutableStateMapOf ui.graphics.ImageBitmap ui.graphics.asImageBitmap ui.unit.IntOffset ui.unit.IntSize", `
// ---- pictures inside a canvas: each one is loaded once, in the background ----
class IbSprites(private val context: android.content.Context) {
    private val ready = mutableStateMapOf<String, ImageBitmap>()
    private val asked = mutableSetOf<String>()
    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    fun get(src: String): ImageBitmap? {
        if (asked.add(src)) Thread {
            val bitmap = runCatching {
                val stream = if (src.startsWith("images/")) context.assets.open(src) else java.net.URL(src).openStream()
                stream.use { android.graphics.BitmapFactory.decodeStream(it)?.asImageBitmap() }
            }.getOrNull()
            if (bitmap != null) main.post { ready[src] = bitmap }
        }.start()
        return ready[src]
    }
}

@Composable
fun rememberIbSprites(): IbSprites {
    val context = LocalContext.current
    return remember { IbSprites(context) }
}

fun DrawScope.ibSprite(image: ImageBitmap?, x: Float, y: Float, w: Float, h: Float) {
    if (image != null && w >= 1f && h >= 1f) drawImage(image, dstOffset = IntOffset(x.toInt(), y.toInt()), dstSize = IntSize(w.toInt(), h.toInt()))
}`],
  swipe: ["foundation.gestures.detectDragGestures foundation.gestures.detectHorizontalDragGestures foundation.layout.fillMaxSize ui.input.pointer.pointerInput", `
// ---- swipes ----
fun Modifier.ibSwipes(vertical: Boolean, left: () -> Unit, right: () -> Unit, up: () -> Unit, down: () -> Unit): Modifier = pointerInput(Unit) {
    var dx = 0f
    var dy = 0f
    if (!vertical) detectHorizontalDragGestures(
        onDragStart = { dx = 0f },
        onDragEnd = { if (kotlin.math.abs(dx) >= 40.dp.toPx()) { if (dx > 0) right() else left() } }
    ) { change, amount -> change.consume(); dx += amount }
    else detectDragGestures(
        onDragStart = { dx = 0f; dy = 0f },
        onDragEnd = {
            if (maxOf(kotlin.math.abs(dx), kotlin.math.abs(dy)) >= 40.dp.toPx()) {
                if (kotlin.math.abs(dx) > kotlin.math.abs(dy)) { if (dx > 0) right() else left() }
                else { if (dy > 0) down() else up() }
            }
        }
    ) { change, amount -> change.consume(); dx += amount.x; dy += amount.y }
}`],
};
const COMPOSE_IMPORTS = `import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.material3.TextButton
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Switch
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.text.font.FontFamily
import kotlinx.coroutines.delay
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
`;

// ============================================================
// THE COMPILER
// ============================================================
function compileToKotlin(statements, opts = {}) {
  const E = opts.engine || loadEngine();
  const { tokenize, parse } = E;
  const pkg = opts.pkg || "com.ibrion.app";
  const hasScreens = statements.some((s) => s.kind === "screen");
  const mode = opts.mode || (hasScreens ? "android" : "console");

  let appTitle = "Ibrion App";
  let uid = 0;
  const usedStd = new Set();
  let usesDevice = false, usesGet = false, usesImages = false;
  let usesAnim = false, usesGFont = false, usesSound = false, usesCanvas = false, usesSwipe = false, soundNet = false, requestNames = new Set(), usesFrames = false, usesSprite = false, usesVideo = false, usesRail = false, usesTapImage = false, usesAudio = false, usesPager = false, usesBottom = false, usesCall = false, usesVideoCall = false, usesPush = false, usesMesh = false, usesWorld = false, usesWebview = false, usesScene3d = false, usesMyId = false, hasBottom = false, usesRooms = false, usesHold = false, usesStick = false, usesTurn = false, spriteNet = false;
  const globalEnv = newEnv(null);
  globalEnv.top = true;
  const modules = new Map();           // imported modules, compiled once each
  const routes = new Map();            // route name -> screen name
  const screenDefs = new Map();        // screen name -> screen node
  const tabList = [];
  let themed = false;
  let darkAdded = false;
  const needsList = [];
  const tableDefs = new Map();         // table name -> its fields
  const hoisted = new Map();   // top-level variables -> Ibrion type
  const topFns = [];           // lines of top-level fun declarations
  const mainLines = [];        // top-level statements, in order
  const screenBlocks = [];     // one @Composable per screen
  const screenNames = [];

  // ---------- which of your functions may wait for an answer (they become 'suspend' in Kotlin) ----------
  function walk(node, f) {
    if (Array.isArray(node)) { node.forEach((x) => walk(x, f)); return; }
    if (!node || typeof node !== "object") return;
    f(node);
    if (node.kind === "string") {
      for (const part of node.parts) if (part.kind === "expr") {
        try { walk(parse(tokenize(part.value + "\n", undefined, { words: part.words })), f); } catch (e) { /* reported later */ }
      }
    }
    for (const k of Object.keys(node)) if (k !== "module" && k !== "parts" && k !== "line") walk(node[k], f);
  }
  const suspendNames = new Set();
  function markSuspendFns() {
    const fns = [];
    const collect = (stmts) => walk(stmts, (n) => {
      if (n.kind === "fn") fns.push(n);
      if (n.kind === "import" && n.module) collect(n.module.stmts);
    });
    collect(statements);
    const needsWait = (body) => { let hit = false; walk(body, (n) => {
      if (n.kind === "ask" || n.kind === "device" || n.kind === "permission" || n.kind === "get") hit = true;
      if (n.kind === "device" || n.kind === "permission") usesDevice = true;
      if (n.kind === "get") usesGet = true;
      if (n.kind === "call" && n.callee) {
        const nm = n.callee.kind === "variable" ? n.callee.name : n.callee.kind === "member" ? n.callee.prop : null;
        if (nm && suspendNames.has(nm)) hit = true;
      }
    }); return hit; };
    for (let changed = true; changed;) {
      changed = false;
      for (const f of fns) if (!suspendNames.has(f.name) && needsWait(f.body)) { suspendNames.add(f.name); changed = true; }
    }
    for (const f of fns) f.isSuspend = suspendNames.has(f.name);
    return needsWait;
  }
  const needsWait = markSuspendFns();

  // ---------- expressions: return { c: kotlinCode, t: ibrionType } ----------
  const toNum = (r) => (r.t === "number" ? r.c : `ibNum(${r.c})`);
  const toBool = (r) => (r.t === "bool" ? r.c : `ibTruthy(${r.c})`);
  const toText = (r) => (r.t === "text" ? r.c : `ibShow(${r.c})`);
  function coerce(r, target) {
    switch (target) {
      case "number": return toNum(r);
      case "text": return r.t === "text" ? r.c : `(${r.c} as String)`;
      case "bool": return r.t === "bool" ? r.c : `(${r.c} as Boolean)`;
      case "list": return r.t === "list" ? r.c : `(${r.c} as MutableList<Any?>)`;
      case "map": return r.t === "map" ? r.c : `(${r.c} as MutableMap<String, Any?>)`;
      default: return r.c;
    }
  }

  function strLit(node, env) {
    let out = '"';
    for (const p of node.parts) {
      if (p.kind === "text") { out += escKt(p.value); continue; }
      const sub = parse(tokenize(p.value + "\n", undefined, { words: p.words }));
      if (sub.length !== 1 || sub[0].kind !== "exprStmt") {
        throw new Error(`Invalid expression inside '{...}': ${p.value}`);
      }
      out += "${" + toText(ex(sub[0].value, env)) + "}";
    }
    return out + '"';
  }

  // alias.name where alias is an imported module: find the variable or function inside it
  function moduleMember(n, env) {
    if (n.object.kind !== "variable" || lookupVar(env, n.object.name)) return null;
    const m = lookupMod(env, n.object.name);
    if (!m) return null;
    const v = m.vars.get(n.prop), fn = m.funcs.get(n.prop);
    if (!v && !fn) throw new Error(`[Line ${n.line}] '${n.object.name}' has no '${n.prop}'`);
    return { v, fn };
  }

  // the code that runs once per row: every field of the table is a variable inside it
  function rowLambda(table, env, bodyFn) {
    const def = tableDefs.get(table);
    if (!def) throw new Error(`Unknown table '${table}'`);
    const re = newEnv(env);
    const decls = def.fields.map((f) => {
      const t = normType(f.type);
      re.vars.set(f.name, { type: t, kt: kname(f.name) });
      return `val ${kname(f.name)}: ${ktType(t)} = ${coerce({ c: `ibRow["${escKt(f.name)}"]`, t: "any" }, t)}`;
    });
    return `{ ibRow: Map<String, Any?> -> ${decls.join("; ")}${decls.length ? "; " : ""}${bodyFn(re)} }`;
  }

  function ex(n, env) {
    switch (n.kind) {
      case "inputCall": return { c: `run { print(${n.question ? toText(ex(n.question, env)) : '""'} + " "); readLine() ?: "" }`, t: "text" };
      case "literal":
        if (typeof n.value === "number") return { c: numLit(n.value), t: "number" };
        if (typeof n.value === "boolean") return { c: String(n.value), t: "bool" };
        return { c: "null", t: "any" };
      case "string": return { c: strLit(n, env), t: "text" };
      case "variable": {
        const v = lookupVar(env, n.name);
        if (!v && n.inCalc && !lookupFn(env, n.name) && Object.prototype.hasOwnProperty.call(E.CALC_CONSTANTS, n.name)) {
          return { c: String(E.CALC_CONSTANTS[n.name]), t: "number" };   // pi, e, tau, phi inside calc(...)
        }
        const fnv = !v && lookupFn(env, n.name);
        if (fnv) {                                         // one of your functions used as a value: wrap it in a lambda
          const ps = fnv.params.map((_, i) => `a${i}: Any?`);
          const as = fnv.params.map((pm, i) => coerce({ c: `a${i}`, t: "any" }, normType(pm.type)));
          return { c: `{ ${ps.length ? ps.join(", ") + " -> " : ""}${fnName(fnv)}(${as.join(", ")}) }`, t: "any" };
        }
        return { c: v ? (v.kt || kname(n.name)) : kname(n.name), t: v ? v.type : "any" };
      }
      case "neg": {
        const r = ex(n.value, env);
        return { c: `(-${toNum(r)})`, t: "number" };
      }
      case "not": return { c: `(!${toBool(ex(n.value, env))})`, t: "bool" };
      case "logic": {
        const l = ex(n.left, env), r = ex(n.right, env);
        if (l.t === "bool" && r.t === "bool") return { c: `(${l.c} ${n.op === "and" ? "&&" : "||"} ${r.c})`, t: "bool" };
        // and / or give back one of the two values, not just true or false
        return { c: `${n.op === "and" ? "ibAnd" : "ibOr"}(${l.c}, { ${r.c} })`, t: l.t === r.t ? l.t : "any" };
      }
      case "binary": {
        const l = ex(n.left, env), r = ex(n.right, env);
        switch (n.op) {
          case "-": case "*":
            return { c: `(${toNum(l)} ${n.op} ${toNum(r)})`, t: "number" };
          case "/":
            return { c: `ibDiv(${toNum(l)}, ${toNum(r)})`, t: "number" };
          case "%":
            return { c: `ibMod(${toNum(l)}, ${toNum(r)})`, t: "number" };
          case "**":
            return { c: `ibPow(${toNum(l)}, ${toNum(r)})`, t: "number" };
          case "+":
            if (l.t === "number" && r.t === "number") return { c: `(${l.c} + ${r.c})`, t: "number" };
            if (l.t === "list" && r.t === "list") return { c: `ibConcat(${l.c}, ${r.c})`, t: "list" };
            if (l.t === "text" || r.t === "text") return { c: `(${toText(l)} + ${toText(r)})`, t: "text" };
            return { c: `ibAdd(${l.c}, ${r.c})`, t: "any" };
          case "==": case "!=": {
            const same = l.t === r.t && l.t !== "any";
            const op = n.op;
            if (same) return { c: `(${l.c} ${op} ${r.c})`, t: "bool" };
            return { c: op === "==" ? `ibEq(${l.c}, ${r.c})` : `(!ibEq(${l.c}, ${r.c}))`, t: "bool" };
          }
          default: { // < > <= >=
            if ((l.t === "number" && r.t === "number") || (l.t === "text" && r.t === "text")) {
              return { c: `(${l.c} ${n.op} ${r.c})`, t: "bool" };
            }
            return { c: `(${toNum(l)} ${n.op} ${toNum(r)})`, t: "bool" };
          }
        }
      }
      case "list":
        return { c: `mutableListOf<Any?>(${n.items.map((it) => ex(it, env).c).join(", ")})`, t: "list" };
      case "map":
        return {
          c: `mutableMapOf<String, Any?>(${n.pairs.map((p) => `"${escKt(p.key)}" to ${ex(p.val, env).c}`).join(", ")})`,
          t: "map"
        };
      case "member": {
        const mm = moduleMember(n, env);
        if (mm) {
          if (mm.v) return { c: mm.v.kt, t: mm.v.type };
          unsupported(`using '${n.object.name}.${n.prop}' as a value`, n.line);
        }
        const o = ex(n.object, env);
        if (n.prop === "length") {
          if (o.t === "list") return { c: `${o.c}.size.toDouble()`, t: "number" };
          if (o.t === "text") return { c: `${o.c}.length.toDouble()`, t: "number" };
          return { c: `ibMember(${o.c}, "length")`, t: "any" };
        }
        return { c: `ibMember(${o.c}, "${escKt(n.prop)}")`, t: "any" };
      }
      case "index": {
        const o = ex(n.object, env), i = ex(n.index, env);
        return { c: `ibAt(${o.c}, ${i.c}, ${n.line || 0})`, t: "any" };
      }
      case "device":
        if (n.device === "camera" && n.action === "take") return { c: "ibCamera()", t: "any" };
        if (n.device === "camera" && n.action === "recordVideo") return { c: "ibRecordVideo()", t: "any" };
        if (n.device === "microphone" && n.action === "start") return { c: "ibMicStart()", t: "any" };
        if (n.device === "microphone" && n.action === "stop") return { c: "ibMicStop()", t: "any" };
        if (n.device === "contacts" && n.action === "list") return { c: "ibContacts()", t: "any" };
        if (n.device === "gallery" && n.action === "pick") return { c: "ibGallery()", t: "any" };
        if (n.device === "location" && n.action === "get") return { c: "ibLocation()", t: "any" };
        unsupported(`${n.device}.${n.action}()`, n.line);
      case "send": if (n.op === "myId") { usesMyId = true; return { c: "ibMyId()", t: "text" }; }
        if (n.op && n.op.startsWith("mesh_")) {
          usesMesh = true; usesDevice = true;
          const what = n.op.slice(5);
          if (what === "start") return { c: `ibMeshStart(${toText(ex(n.args[0], env))})`, t: "bool" };
          if (what === "send") return { c: `ibMeshSend(${toText(ex(n.args[0], env))})`, t: "bool" };
          return { c: what === "messages" ? "ibMeshMessages()" : "ibMeshPeers()", t: "text" };
        }
        if (n.op === "enablePush") { usesPush = true; usesDevice = true; return { c: `ibEnablePush("${escKt(n.address)}", "${escKt(n.key)}")`, t: "bool" }; }
        if (n.op) {
          usesCall = true; usesRooms = true; usesDevice = true;
          if (n.op === "callStatus") return { c: "ibCallStatus()", t: "text" };
          if (n.op === "caller") return { c: "ibCaller()", t: "text" };
          if (n.op === "answer") return { c: "ibAnswer()", t: "bool" };
          if (n.op === "hangup") return { c: "ibEnd()", t: "bool" };
          if (n.op === "listen") return { c: `ibListen("${escKt(n.address)}", "${escKt(n.key)}", ${toText(ex(n.args[0], env))})`, t: "bool" };
          if (n.op === "videoCall") usesVideoCall = true;
          return { c: `ibCall("${escKt(n.address)}", "${escKt(n.key)}", ${toText(ex(n.args[0], env))}, ${n.op === "videoCall"})`, t: "bool" };
        }
        usesRooms = true;
        return { c: `ibSend("${escKt(n.address)}", "${escKt(n.key)}", ${toText(ex(n.room, env))}, ${ex(n.data, env).c})`, t: "bool" };
      case "permission": usesDevice = true; return { c: `ibPermission("${escKt(n.device)}")`, t: "bool" };
      case "get": usesGet = true;
        if (n.cloud) return { c: `ibCloud("${escKt(n.address)}", "${escKt(n.key)}", "${n.cloud}", listOf<Any?>(${n.args.map((a) => ex(a, env).c).join(", ")}))`, t: "any" };
        return { c: `ibGet(${toText(ex(n.url, env))}${n.body ? `, ibJson(${ex(n.body, env).c})` : ""})`, t: "any" };
      case "find": {
        const where = n.where ? rowLambda(n.table, env, (re) => toBool(ex(n.where, re))) : "null";
        const by = n.orderBy ? `"${escKt(n.orderBy)}"` : "null";
        return { c: `ibTable_${n.table}.find(${where}, ${by}, ${n.desc ? "true" : "false"})`, t: "list" };
      }
      case "ifValue": {
        const c = toBool(ex(n.cond, env)), a = ex(n.thenValue, env), b = ex(n.elseValue, env);
        return { c: `(if (${c}) ${a.c} else ${b.c})`, t: a.t === b.t ? a.t : "any" };
      }
      case "call": {
        // list.add(x)
        if (n.callee.kind === "member" && n.callee.prop === "add") {
          const o = ex(n.callee.object, env), a = ex(n.args[0], env);
          if (n.callee.object.kind === "variable") {
            const v = lookupVar(env, n.callee.object.name);
            if (v && v.state) { // state lists must be replaced so Compose redraws
              const nm = kname(n.callee.object.name);
              return { c: `${nm} = (${nm} + listOf<Any?>(${a.c})).toMutableList()`, t: "none" };
            }
          }
          const target = o.t === "list" ? o.c : `(${o.c} as MutableList<Any?>)`;
          return { c: `${target}.add(${a.c})`, t: "none" };
        }
        if (n.callee.kind === "member") {
          const mm = moduleMember(n.callee, env);
          if (mm && mm.fn) {
            const args = n.args.map((a, i) => coerce(ex(a, env), normType(mm.fn.params[i] && mm.fn.params[i].type)));
            return { c: `${fnName(mm.fn)}(${args.join(", ")})`, t: mm.fn.returnType ? normType(mm.fn.returnType) : "any" };
          }
        }
        if (n.callee.kind === "member" && n.callee.prop === "insert" && n.args.length === 2) {
          return { c: `ibInsert(${ex(n.callee.object, env).c}, ${ex(n.args[0], env).c}, ${ex(n.args[1], env).c})`, t: "none" };
        }
        if (n.callee.kind === "member" && n.callee.prop === "remove" && n.args.length === 1) {
          return { c: `ibRemove(${ex(n.callee.object, env).c}, ${ex(n.args[0], env).c})`, t: "any" };
        }
        if (n.callee.kind === "variable") {
          const fn = lookupFn(env, n.callee.name);
          if (fn) {
            const args = n.args.map((a, i) => coerce(ex(a, env), normType(fn.params[i] && fn.params[i].type)));
            return { c: `${fnName(fn)}(${args.join(", ")})`, t: fn.returnType ? normType(fn.returnType) : "any" };
          }
          if (n.callee.name === "number" && n.args.length === 1) return { c: `ibNumber(${ex(n.args[0], env).c})`, t: "number" };
          if (n.callee.name === "refresh" && n.args.length === 0) return { c: "ibRefresh()", t: "none" };
          const sd = STD_KT[n.callee.name];
          if (sd && !lookupVar(env, n.callee.name)) {
            usedStd.add(n.callee.name);
            const args = n.args.map((a, i) => coerce(ex(a, env), normType(sd.types[i])));
            return { c: `${stdKtName(n.callee.name)}(${args.join(", ")})`, t: sd.ret === "any" ? "any" : normType(sd.ret) };
          }
          if (n.callee.name === "len" && n.args.length === 1) return { c: `ibLen(${ex(n.args[0], env).c})`, t: "number" };
          if (n.callee.name === "str" && n.args.length === 1) return { c: `ibShow(${ex(n.args[0], env).c})`, t: "text" };
          unsupported(`calling '${n.callee.name}'`, n.line);
        }
        unsupported("this kind of call", n.line);
      }
      default:
        unsupported(`'${n.kind}' expressions`, n.line);
    }
  }

  // ---------- statements ----------
  function block(stmts, env, ctx, ind, out) {
    for (const s of stmts) stmt(s, env, ctx, ind, out);
  }

  function emitFn(s, env, ind, out) {
    const p = pad(ind);
    env.funcs.set(s.name, s);
    const fe = newEnv(env);
    const params = s.params.map((pm) => {
      const t = normType(pm.type);
      fe.vars.set(pm.name, { type: t });
      const dflt = pm.default ? ` = ${coerce(ex(pm.default, fe), t)}` : "";
      return `${kname(pm.name)}: ${ktType(t)}${dflt}`;
    });
    const rt = s.returnType ? normType(s.returnType) : "any";
    out.push(`${p}${s.isSuspend ? "suspend " : ""}fun ${fnName(s)}(${params.join(", ")}): ${ktType(rt)} {`);
    const changed = new Set();
    (function scan(node) {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach(scan);
      if (node.kind === "function") return;
      if (node.kind === "declare" && !node.explicit) changed.add(node.name);
      if (node.kind === "assign" && node.target && node.target.kind === "identifier") changed.add(node.target.name);
      if (node.kind === "assign" && node.name) changed.add(node.name);
      Object.values(node).forEach(scan);
    })(s.body);
    for (const pm of s.params) if (changed.has(pm.name)) out.push(`${p}    var ${kname(pm.name)} = ${kname(pm.name)}`);
    block(s.body, fe, { fn: true, ret: rt }, ind + 1, out);
    const last = s.body[s.body.length - 1];
    if (!last || last.kind !== "return") {
      out.push(rt === "any"
        ? `${p}    return null`
        : `${p}    throw IbrionError("Function '${s.name}' ended without returning a value")`);
    }
    out.push(`${p}}`);
  }

  function stmt(s, env, ctx, ind, out) {
    const p = pad(ind);
    const L = (t) => out.push(p + t);
    switch (s.kind) {
      case "app": appTitle = s.title; return;
      case "screen": unsupported("a screen inside a block", s.line); return;
      case "declare": {
        const r = ex(s.value, env);
        const existing = lookupVar(env, s.name);
        if (existing && !s.explicit) {                       // plain assignment
          L(`${existing.kt || kname(s.name)} = ${coerce(r, existing.type)}`);
          return;
        }
        const t = s.declaredType ? normType(s.declaredType) : (r.t === "none" ? "any" : r.t);
        if (ctx.main && env.top) {                           // top-level variable: declared once above main
          const kt = (env.prefix || "") + (env.prefix ? s.name : kname(s.name));
          env.vars.set(s.name, { type: t, fixed: s.fixed, kt });
          hoisted.set(kt, t);
          L(`${kt} = ${coerce(r, t)}`);
        } else {
          env.vars.set(s.name, { type: t, fixed: s.fixed });
          L(`${s.fixed ? "val" : "var"} ${kname(s.name)}: ${ktType(t)} = ${coerce(r, t)}`);
        }
        return;
      }
      case "print": {
        const r = ex(s.value, env);
        L(`println(${toText(r)})`);
        return;
      }
      case "exprStmt": L(ex(s.value, env).c); return;
      case "if": {
        L(`if (${toBool(ex(s.cond, env))}) {`);
        block(s.then, newEnv(env), ctx, ind + 1, out);
        for (const el of s.elifs) {
          L(`} else if (${toBool(ex(el.cond, env))}) {`);
          block(el.body, newEnv(env), ctx, ind + 1, out);
        }
        if (s.elseBody) {
          L(`} else {`);
          block(s.elseBody, newEnv(env), ctx, ind + 1, out);
        }
        L(`}`);
        return;
      }
      case "while":
        L(`while (${toBool(ex(s.cond, env))}) {`);
        block(s.body, newEnv(env), ctx, ind + 1, out);
        L(`}`);
        return;
      case "forRange": {
        const id = ++uid;
        const a = `ibStart${id}`, b = `ibEnd${id}`, step = `ibStep${id}`, i = `ibI${id}`;
        L(`val ${a}: Double = ${toNum(ex(s.start, env))}`);
        L(`val ${b}: Double = ${toNum(ex(s.end, env))}`);
        const by = s.step ? `kotlin.math.abs(${toNum(ex(s.step, env))}).let { if (it > 0) it else 1.0 }` : "1.0";
        L(`val ${step} = (if (${a} <= ${b}) 1.0 else -1.0) * ${by}`);
        L(`var ${i} = ${a}`);
        L(`while (if (${step} > 0) ${i} <= ${b} else ${i} >= ${b}) {`);
        const le = newEnv(env);
        le.vars.set(s.varName, { type: "number" });
        L(`    var ${kname(s.varName)}: Double = ${i}`);
        L(`    ${i} += ${step}`);                       // step first, so 'continue' still moves on
        block(s.body, le, ctx, ind + 1, out);
        L(`}`);
        return;
      }
      case "forIn": if (s.indexName) {
        const id = ++uid;
        L(`for (ibItem${id} in ibEntries(${ex(s.iterable, env).c})) {`);
        const le = newEnv(env);
        le.vars.set(s.indexName, { type: "any" });
        le.vars.set(s.varName, { type: "any" });
        L(`    var ${kname(s.indexName)}: Any? = ibItem${id}.first`);
        L(`    var ${kname(s.varName)}: Any? = ibItem${id}.second`);
        block(s.body, le, ctx, ind + 1, out);
        L(`}`);
        return;
      } else {
        const id = ++uid;
        L(`for (ibItem${id} in ibIter(${ex(s.iterable, env).c})) {`);
        const le = newEnv(env);
        le.vars.set(s.varName, { type: "any" });
        L(`    var ${kname(s.varName)}: Any? = ibItem${id}`);
        block(s.body, le, ctx, ind + 1, out);
        L(`}`);
        return;
      }
      case "fn": emitFn(s, env, ind, out); return;
      case "try": {
        L(`try {`);
        block(s.body, newEnv(env), ctx, ind + 1, out);
        if (s.catchBody) {
          const ce = newEnv(env);
          L(`} catch (ibErr: Throwable) {`);
          if (s.errName) {
            ce.vars.set(s.errName, { type: "text" });
            L(`    val ${kname(s.errName)}: String = ibErr.message ?: ibErr.toString()`);
          }
          block(s.catchBody, ce, ctx, ind + 1, out);
        }
        if (s.finallyBody) {
          L(`} finally {`);
          block(s.finallyBody, newEnv(env), ctx, ind + 1, out);
        }
        L(`}`);
        return;
      }
      case "ask": {
        // the answer goes into a variable that the whole program can see (like in the terminal version)
        const nm = kname(s.name);
        if (s.mode === "request") requestNames.add(nm);
        if (!globalEnv.vars.has(s.name)) globalEnv.vars.set(s.name, { type: "any", kt: nm });
        hoisted.set(nm, "any");
        const q = s.question ? toText(ex(s.question, env)) : `"Enter ${escKt(s.name)}:"`;
        L(`${nm} = ibCollect("${escKt(s.name)}", "${s.type}", ${q}, ${s.hidden ? "true" : "false"}, ${s.required ? "true" : "false"})`);
        return;
      }
      case "toast": L(`ibToast(${toText(ex(s.value, env))})`); return;
      case "notify": L(`ibNotify(${toText(ex(s.value, env))})`); return;
      case "table":
        tableDefs.set(s.name, s);
        return;
      case "save": L(`ibTable_${s.table}.save(${ex(s.value, env).c})`); return;
      case "delete":
        L(`ibTable_${s.table}.delete(${rowLambda(s.table, env, (re) => toBool(ex(s.where, re)))})`);
        return;
      case "update": {
        const where = rowLambda(s.table, env, (re) => toBool(ex(s.where, re)));
        const vals = rowLambda(s.table, env, (re) =>
          `mapOf<String, Any?>(${s.values.pairs.map((pr) => `"${escKt(pr.key)}" to ${ex(pr.val, re).c}`).join(", ")})`);
        L(`ibTable_${s.table}.update(${where}, ${vals})`);
        return;
      }
      case "strict": case "bare": return;
      case "needs": for (const it of s.items) needsList.push(it.device || it.name || String(it)); return;
      case "platform":                                         // 'on android { }' only goes into the Android app
        if (mode === "android" && s.target === "android") block(s.body, env, ctx, ind, out);
        return;
      case "go": {
        const target = routes.get(s.target) || s.target;
        const def = screenDefs.get(target);
        if (!def) throw new Error(`[Line ${s.line}] There is no screen called '${target}'`);
        const args = s.args.map((a) => `"${escKt(a.name)}" to ${ex(a.value, env).c}`).join(", ");
        L(`IbNav.go("${target}", mapOf<String, Any?>(${args}))`);
        return;
      }
      case "back": L(`IbNav.back()`); return;                                  // a checking mode, nothing to write
      case "break": L("break"); return;
      case "continue": L("continue"); return;
      case "fail": L(`throw IbrionError(${toText(ex(s.value, env))})`); return;
      case "setField": {
        const t = s.target, v = ex(s.value, env);
        if (t.kind === "member") L(`ibSetKey(${ex(t.object, env).c}, "${escKt(t.prop)}", ${v.c})`);
        else if (t.kind === "index") L(`ibSetKey(${ex(t.object, env).c}, ${ex(t.index, env).c}, ${v.c})`);
        else unsupported("changing this kind of target", s.line);
        return;
      }
      case "return": {
        if (!s.value) {
          if (ctx.label) L(`return@${ctx.label}`);
          else if (ctx.fn) L(ctx.ret === "any" ? `return null` : `throw IbrionError("Function returned no value")`);
          else L(`return`);
          return;
        }
        const r = ex(s.value, env);
        L(`return ${ctx.fn ? coerce(r, ctx.ret) : r.c}`);
        return;
      }
      case "sound": {
        if (mode !== "android") { L(`Unit // sound needs a phone`); return; }
        usesSound = true;
        const snd = toText(ex(s.value, env));
        if (!/^"(beep|coin|win|boom)"$/.test(snd)) soundNet = true;
        L(`ibSound(${snd})`);
        return;
      }
      default:
        unsupported(`'${s.kind}' statements`, s.line);
    }
  }

  // ---------- styles (sizes: 1b = 1.02 dp / sp; aw, ah = percent of the screen width / height) ----------
  const colorKt = (name) => `Color(0xFF${(E.STYLE_COLORS[name] || name).slice(1)})`;
  const numKt = (l) => {
    if (l.calc) {   // calc(100aw - 2b) in a style
      const parts = [[l.calc.aw, "ibAw"], [l.calc.ah, "ibAh"], [E.fromB(l.calc.b), null]].filter(([v]) => v !== 0);
      let code = "";
      parts.forEach(([v, unit], k) => {
        const n = Math.round(Math.abs(v) * 1e4) / 1e4;
        const term = unit ? `${n} * ${unit}` : String(n);
        code += k === 0 ? `${v < 0 ? "-" : ""}${term}` : ` ${v < 0 ? "-" : "+"} ${term}`;
      });
      return `(${code})`;
    }
    return l.unit === "aw" ? `(${l.value} * ibAw)` : l.unit === "ah" ? `(${l.value} * ibAh)` : String(E.fromB(l.value));
  };
  const dpKt = (l) => `${numKt(l)}.dp`;
  const spKt = (l) => `${numKt(l)}.sp`;
  // the four basic fonts are built in; any other name is fetched from Google Fonts while the app runs
  const fontKt = (st) => { if (st && st.font && !["serif", "sans", "mono", "cursive"].includes(st.font)) { usesGFont = true; return `ibGoogleFont("${escKt(st.font)}")`; } const f = st && { serif: "Serif", sans: "SansSerif", mono: "Monospace", cursive: "Cursive" }[st.font]; return f ? `FontFamily.${f}` : null; };
  const alignH = { left: "Start", center: "CenterHorizontally", right: "End" };
  // margin (space outside), size and rounded corners come before background and padding
  function boxKt(st) {
    const m = [];
    if (st && (st.x || st.y)) m.push(`offset(x = ${st.x ? dpKt(st.x) : "0.dp"}, y = ${st.y ? dpKt(st.y) : "0.dp"})`);
    if (st && st.margin) m.push(`padding(${dpKt(st.margin)})`);
    if (st && st.animate) { usesAnim = true; m.push(`ibAnimate("${st.animate}")`); }
    if (st && st.width) m.push(`width(${dpKt(st.width)})`);
    if (st && st.height) m.push(`height(${dpKt(st.height)})`);
    const shape = `RoundedCornerShape(${st && st.radius ? dpKt(st.radius) : "0.dp"})`;
    if (st && st.shadow) m.push(`shadow(${dpKt(st.shadow)}, ${shape})`);
    if (st && st.border) m.push(`border(${dpKt(st.border)}, ${colorKt(st.borderColor)}, ${shape})`);
    if (st && st.radius) m.push(`clip(${shape})`);
    if (st && st.gradient) m.push(`background(Brush.linearGradient(listOf(${st.gradient.map(colorKt).join(", ")})))`);
    return m;
  }
  function modifierKt(st, widthFill) {
    const m = ["Modifier", ...boxKt(st)];
    if (widthFill && !(st && st.width)) m.push("fillMaxWidth()");
    if (st && st.background) m.push(`background(${colorKt(st.background)})`);
    if (st && st.padding) m.push(`padding(${dpKt(st.padding)})`);
    return m.length > 1 ? m.join(".") : null;
  }

  function imageModifierKt(st) {
    const m = ["Modifier", ...boxKt(st)];
    if (!st || !st.width) m.push("fillMaxWidth()");
    if (st && st.background) m.push(`background(${colorKt(st.background)})`);
    if (st && st.padding) m.push(`padding(${dpKt(st.padding)})`);
    return m.join(".");
  }

  // ---------- screens -> Jetpack Compose ----------
  // inside a button, a 'manual state' is its live value (the screen itself shows a snapshot until refresh())
  function handlerEnvOf(env) {
    const he = newEnv(env);
    for (let e = env; e; e = e.parent) {
      for (const m of e.manualStates || []) if (!he.vars.has(m.name)) he.vars.set(m.name, { type: m.type, kt: `${m.name}Live.value` });
    }
    return he;
  }

  // what comes after the tap code of a button: its colors, padding and its label
  function buttonTail(w, env) {
    const st = w.style;
    const extra = [];
    if (st && (st.background || st.color)) {
      const c = [];
      if (st.background) c.push(`containerColor = ${colorKt(st.background)}`);
      if (st.color) c.push(`contentColor = ${colorKt(st.color)}`);
      extra.push(`colors = ButtonDefaults.buttonColors(${c.join(", ")})`);
    }
    const parts = boxKt(st).filter((x) => !x.startsWith("clip("));
    if (st && st.padding) parts.push(`padding(${dpKt(st.padding)})`);
    if (st && st.radius) extra.push(`shape = RoundedCornerShape(${dpKt(st.radius)})`);
    const mod = parts.length ? "Modifier." + parts.join(".") : null;
    if (mod) extra.push(`modifier = ${mod}`);
    const label = [toText(ex(w.label, env))];
    if (st && st.size) label.push(`fontSize = ${spKt(st.size)}`);
    if (st && st.bold) label.push("fontWeight = FontWeight.Bold");
    if (fontKt(st)) label.push(`fontFamily = ${fontKt(st)}`);
    return `${extra.length ? ", " + extra.join(", ") : ""}) { Text(${label.join(", ")}) }`;
  }

  function emitWidget(w, env, ind, out) {
    const p = pad(ind);
    const kids = (list, e, i) => { for (const ch of list) emitWidget(ch, e, i, out); };
    switch (w.kind) {
      case "layout": {
        const st = w.style;
        const gap = st && st.gap ? dpKt(st.gap) : "10.dp";
        const mod = modifierKt(st, !!(st && st.align));
        const args = [];
        if (mod) args.push(`modifier = ${mod}`);
        if (w.layout === "box") {
          out.push(`${p}Box(${mod ? `modifier = ${mod.includes("height(") ? mod : mod + ".height(300.dp)"}` : "modifier = Modifier.fillMaxWidth().height(300.dp)"}) {`);
        } else if (w.layout === "row") {
          args.push(st && st.align ? `horizontalArrangement = Arrangement.spacedBy(${gap}, Alignment.${alignH[st.align]})` : `horizontalArrangement = Arrangement.spacedBy(${gap})`);
          out.push(`${p}Row(${args.join(", ")}) {`);
        } else {
          args.push(`verticalArrangement = Arrangement.spacedBy(${gap})`);
          if (st && st.align) args.push(`horizontalAlignment = Alignment.${alignH[st.align]}`);
          out.push(`${p}Column(${args.join(", ")}) {`);
        }
        kids(w.children, env, ind + 1);
        out.push(`${p}}`);
        return;
      }
      case "textWidget": {
        const st = w.style;
        const a = [`text = ${toText(ex(w.content, env))}`, `fontSize = ${st && st.size ? spKt(st.size) : "18.sp"}`];
        if (st && st.bold) a.push("fontWeight = FontWeight.Bold");
        if (fontKt(st)) a.push(`fontFamily = ${fontKt(st)}`);
        if (st && st.color) a.push(`color = ${colorKt(st.color)}`);
        if (st && st.align) a.push(`textAlign = TextAlign.${{ left: "Start", center: "Center", right: "End" }[st.align]}`);
        const mod = modifierKt(st, !!(st && st.align));
        if (mod) a.push(`modifier = ${mod}`);
        out.push(`${p}Text(${a.join(", ")})`);
        return;
      }
      case "buttonWidget":
        if (needsWait(w.action)) {                  // the tap may wait for an answer, so it runs as a coroutine
          out.push(`${p}Button(onClick = { ibLaunch {`);
          block(w.action, handlerEnvOf(env), { label: "ibLaunch" }, ind + 1, out);
          out.push(`${p}    ibPersist()`);
          out.push(`${p}} }${buttonTail(w, env)}`);
          return;
        }
        out.push(`${p}Button(onClick = {`);
        block(w.action, handlerEnvOf(env), { label: "Button" }, ind + 1, out);
        out.push(`${p}    ibPersist()`);
        out.push(`${p}}${buttonTail(w, env)}`);
        return;
      case "holdWidget": {
        usesHold = true;
        const st = w.style || {};
        const label = [toText(ex(w.label, env)), `color = ${st.color ? colorKt(st.color) : "Color.White"}`, st.size && `fontSize = ${spKt(st.size)}`, st.bold && "fontWeight = FontWeight.Bold"].filter(Boolean).join(", ");
        out.push(`${p}IbHold(`);
        for (const [name, stmts] of [["press", w.action], ["release", w.release]]) {
          const wait = needsWait(stmts);
          out.push(`${p}    ${name} = ${wait ? "{ ibLaunch {" : `ib_${name}@{`}`);
          block(stmts, handlerEnvOf(env), { label: wait ? "ibLaunch" : `ib_${name}` }, ind + 2, out);
          out.push(`${p}        ibPersist()`);
          out.push(`${p}    ${wait ? "} }" : "}"},`);
        }
        out.push(`${p}    color = ${st.background ? colorKt(st.background) : "Color(0xFF2563EB)"}) { Text(${label}) }`);
        return;
      }
      case "joystickWidget": {
        usesStick = true;
        const set = (n, value) => { const v = lookupVar(env, n); return `${v.kt || kname(n)} = ${value}`; };
        out.push(`${p}IbJoystick { ibX, ibY ->`);
        out.push(`${p}    ${set(w.xName, "ibX")}`);
        out.push(`${p}    ${set(w.yName, "ibY")}`);
        out.push(`${p}    ibPersist()`);
        out.push(`${p}}`);
        return;
      }
      case "darkWidget":
        out.push(`${p}run {`);
        out.push(`${p}    val ibWanted: Boolean = ${coerce(ex(w.value, env), "bool")}`);
        out.push(`${p}    LaunchedEffect(ibWanted) { ibDark = ibWanted }`);
        out.push(`${p}}`);
        return;
      case "choiceWidget": {
        const id = ++uid;
        const v = lookupVar(env, w.varName);
        const nm = v.kt || kname(w.varName);
        const st = w.style;
        const textArgs = (value) => [value, st && st.size && `fontSize = ${spKt(st.size)}`, st && st.color && `color = ${colorKt(st.color)}`, fontKt(st) && `fontFamily = ${fontKt(st)}`].filter(Boolean).join(", ");
        const mod = modifierKt(st, false);
        const m = mod ? `(modifier = ${mod})` : "";
        if (w.control === "dropdown") {
          out.push(`${p}var ibOpen${id} by remember { mutableStateOf(false) }`);
          out.push(`${p}Column${m} {`);
          out.push(`${p}    Button(onClick = { ibOpen${id} = true }) { Text(${textArgs(`${v.type === "text" ? nm : `ibShow(${nm})`} + "  ▾"`)}) }`);
          out.push(`${p}    DropdownMenu(expanded = ibOpen${id}, onDismissRequest = { ibOpen${id} = false }) {`);
          out.push(`${p}        for (ibOption in ibIter(${ex(w.options, env).c})) {`);
          out.push(`${p}            DropdownMenuItem(text = { Text(ibShow(ibOption)) }, onClick = { ${nm} = ibShow(ibOption); ibOpen${id} = false; ibPersist() })`);
          out.push(`${p}        }`);
          out.push(`${p}    }`);
          out.push(`${p}}`);
          return;
        }
        out.push(`${p}Row${mod ? `(modifier = ${mod}, verticalAlignment = Alignment.CenterVertically)` : "(verticalAlignment = Alignment.CenterVertically)"} {`);
        out.push(`${p}    ${w.control === "switch" ? "Switch" : "Checkbox"}(checked = ${nm}, onCheckedChange = { ${nm} = it; ibPersist() })`);
        if (w.label) out.push(`${p}    Text(${textArgs(toText(ex(w.label, env)))})`);
        out.push(`${p}}`);
        return;
      }
      case "linkWidget": {
        const id = ++uid;
        const u = toText(ex(w.url, env));
        const st = w.style;
        const a = [`fontSize = ${st && st.size ? spKt(st.size) : "18.sp"}`, `color = ${st && st.color ? colorKt(st.color) : "Color(0xFF2563EB)"}`];
        out.push(`${p}val ibUri${id} = LocalUriHandler.current`);
        out.push(`${p}TextButton(onClick = { runCatching { ibUri${id}.openUri(${u}.let { if (it.contains(":")) it else "https://" + it }) } }) { Text(${toText(ex(w.label, env))}, ${a.join(", ")}) }`);
        return;
      }
      case "canvasWidget": {
        usesCanvas = true;
        const st = w.style;
        const m = ["Modifier", ...boxKt(st)];
        if (!st || !st.width) m.push("fillMaxWidth()");
        if (!st || !st.height) m.push("aspectRatio(1f)");
        m.push("clipToBounds()");
        if (st && st.background) m.push(`background(${colorKt(st.background)})`);
        const hasSprite = JSON.stringify(w.shapes).includes('"shape":"sprite"');
        if (hasSprite) out.push(`${p}val ibSprites = rememberIbSprites()`);
        out.push(`${p}Canvas(modifier = ${m.join(".")}) {`);
        out.push(`${p}    val u = minOf(size.width, size.height) / 100f`);
        const moving = JSON.stringify(w.shapes).includes('"shape":"camera"') ? "var" : "val";
        out.push(`${p}    ${moving} ox = (size.width - 100f * u) / 2f`);
        out.push(`${p}    ${moving} oy = (size.height - 100f * u) / 2f`);
        const draw = (items, cenv, pad) => {
        for (const sh of items) {
          const p = pad;
          const env = cenv;
          if (sh.shape === "for") {
            const id = ++uid;
            const inner = newEnv(env);
            if (sh.end) {
              inner.vars.set(sh.varName, { type: "number" });
              out.push(`${p}    val ibA${id}: Double = ${coerce(ex(sh.start, env), "number")}`);
              out.push(`${p}    val ibB${id}: Double = ${coerce(ex(sh.end, env), "number")}`);
              out.push(`${p}    for (ibK${id} in 0..kotlin.math.abs(ibB${id} - ibA${id}).toInt()) {`);
              out.push(`${p}        val ${kname(sh.varName)}: Double = ibA${id} + (if (ibA${id} <= ibB${id}) ibK${id} else -ibK${id})`);
            } else {
              inner.vars.set(sh.varName, { type: "any" });
              out.push(`${p}    for (ibItem${id} in ibEntries(${ex(sh.start, env).c})) {`);
              out.push(`${p}        val ${kname(sh.varName)}: Any? = ibItem${id}.second`);
                if (sh.indexName) { inner.vars.set(sh.indexName, { type: "any" }); out.push(`${p}        val ${kname(sh.indexName)}: Any? = ibItem${id}.first`); }
            }
            draw(sh.items, inner, pad + "    ");
            out.push(`${p}    }`);
            continue;
          }
          if (sh.shape === "if") {
            sh.branches.forEach((br, n) => {
              out.push(`${p}    ${n ? "} else " : ""}if (${toBool(ex(br.cond, env))}) {`);
              draw(br.items, newEnv(env), pad + "    ");
            });
            if (sh.other) { out.push(`${p}    } else {`); draw(sh.other, newEnv(env), pad + "    "); }
            out.push(`${p}    }`);
            continue;
          }
          if (sh.shape === "camera") {
            const at = (k) => `(${coerce(ex(sh.args[k], env), "number")}).toFloat()`;
            out.push(`${p}    ox = (size.width - 100f * u) / 2f + (50f - ${at(0)}) * u`);
            out.push(`${p}    oy = (size.height - 100f * u) / 2f + (50f - ${at(1)}) * u`);
            continue;
          }
          if (sh.shape === "sprite") {
            usesSprite = true;
            const src = toText(ex(sh.args[0], env));
            if (!/^"images\//.test(src)) spriteNet = true;
            const num = (k) => `(${coerce(ex(sh.args[k], env), "number")}).toFloat()`;
            const place = `ibSprites.get(${src}), ox + ${num(1)} * u, oy + ${num(2)} * u, ${num(3)} * u, ${num(4)} * u`;
            if (sh.frame || sh.rotate) {
              usesTurn = true;
              const opt = (node, d) => node ? `(${coerce(ex(node, env), "number")}).toFloat()` : d;
              out.push(`${p}    ibSpriteTurn(${place}, ${opt(sh.frame, "0f")}, ${opt(sh.frames, "1f")}, ${opt(sh.rotate, "0f")})`);
            } else out.push(`${p}    ibSprite(${place})`);
            continue;
          }
          const color = sh.style && sh.style.color ? colorKt(sh.style.color) : "Color(0xFF10B981)";
          const n = (k) => `(${coerce(ex(sh.args[k], env), "number")}).toFloat()`;
          const X = (k) => `ox + ${n(k)} * u`, Y = (k) => `oy + ${n(k)} * u`;
          if (sh.shape === "circle") out.push(`${p}    drawCircle(color = ${color}, radius = maxOf(0f, ${n(2)} * u), center = Offset(${X(0)}, ${Y(1)}))`);
          else if (sh.shape === "rect") out.push(`${p}    drawRect(color = ${color}, topLeft = Offset(${X(0)}, ${Y(1)}), size = Size(maxOf(0f, ${n(2)} * u), maxOf(0f, ${n(3)} * u)))`);
          else if (sh.shape === "triangle" || sh.shape === "polygon") out.push(`${p}    drawPath(androidx.compose.ui.graphics.Path().apply { moveTo(${X(0)}, ${Y(1)}); ${sh.args.map((a, k) => k).filter((k) => k > 1 && k % 2 === 0).map((k) => `lineTo(${X(k)}, ${Y(k + 1)})`).join("; ")}; close() }, color = ${color})`);
          else if (sh.shape === "figure") {
            usesWorld = true;
            const num = (k) => `(${coerce(ex(sh.args[k], env), "number")}).toDouble()`;
            out.push(`${p}    ibFigure(${ex(sh.args[0], env).c}, ${num(1)}, ${num(2)}, ${num(3)}, ox, oy, u, ${color})`);
          }
          else if (sh.shape === "world") {
            usesWorld = true;
            const num = (k) => `(${coerce(ex(sh.args[k], env), "number")}).toDouble()`;
            out.push(`${p}    ibWorld(${ex(sh.args[0], env).c}, ${num(1)}, ${num(2)}, ${num(3)}, ox, oy, u)`);
          }
          else if (sh.shape === "line") out.push(`${p}    drawLine(color = ${color}, start = Offset(${X(0)}, ${Y(1)}), end = Offset(${X(2)}, ${Y(3)}), strokeWidth = u)`);
          else out.push(`${p}    ibLabel(${toText(ex(sh.args[2], env))}, ${X(0)}, ${Y(1)}, 7f * u, ${color})`);
        }
        };
        draw(w.shapes, env, p);
        out.push(`${p}}`);
        return;
      }
      case "bottomWidget": return;
      case "receiveWidget": return;   // handled by the screen itself
      case "swipeWidget": return;   // handled by the screen itself
      case "timerWidget": {
        out.push(`${p}LaunchedEffect(Unit) {`);
        const fast = w.seconds < 0.1;   // fast timers follow the screen's refresh rate
        if (fast) {
          usesFrames = true;
          out.push(`${p}    var ibLast = 0L`);
          out.push(`${p}    var ibWaited = 0L`);
          out.push(`${p}    while (true) {`);
          out.push(`${p}        withFrameNanos { now -> if (ibLast != 0L) ibWaited += minOf(now - ibLast, 100_000_000L); ibLast = now }`);
          out.push(`${p}        while (ibWaited >= ${Math.round(w.seconds * 1e9) - 1000000}L) {`);
          out.push(`${p}            ibWaited -= ${Math.round(w.seconds * 1e9)}L`);
          block(w.action, handlerEnvOf(env), { label: "LaunchedEffect" }, ind + 3, out);
          out.push(`${p}            ibPersist()`);
          out.push(`${p}        }`);
        } else {
          out.push(`${p}    while (true) {`);
          out.push(`${p}        delay(${Math.round(w.seconds * 1000)}L)`);
          block(w.action, handlerEnvOf(env), { label: "LaunchedEffect" }, ind + 2, out);
          out.push(`${p}        ibPersist()`);
        }
        out.push(`${p}    }`);
        out.push(`${p}}`);
        return;
      }
      case "inputWidget": {
        const v = lookupVar(env, w.varName);
        if (!v) throw new Error(`[Line ${w.line}] Unknown variable '${w.varName}'`);
        const nm = v.kt || kname(w.varName);
        const val = v.type === "text" ? nm : `(${nm} as? String ?: "")`;
        out.push(`${p}OutlinedTextField(`);
        out.push(`${p}    value = ${val},`);
        out.push(`${p}    onValueChange = { ${nm} = it; ibPersist() },`);
        const ist = w.style;
        if (ist) {
          const mod = modifierKt(ist, !!ist.align);
          if (mod) out.push(`${p}    modifier = ${mod},`);
          const ts = [];
          if (ist.size) ts.push(`fontSize = ${spKt(ist.size)}`);
          if (ist.bold) ts.push("fontWeight = FontWeight.Bold");
          if (fontKt(ist)) ts.push(`fontFamily = ${fontKt(ist)}`);
          if (ist.color) ts.push(`color = ${colorKt(ist.color)}`);
          if (ist.align) ts.push(`textAlign = TextAlign.${{ left: "Start", center: "Center", right: "End" }[ist.align]}`);
          if (ts.length) out.push(`${p}    textStyle = TextStyle(${ts.join(", ")}),`);
        }
        if (w.placeholder) out.push(`${p}    label = { Text(${toText(ex(w.placeholder, env))}) },`);
        if (w.required) out.push(`${p}    isError = ${val}.isEmpty(),`);
        if (w.hidden) out.push(`${p}    visualTransformation = PasswordVisualTransformation(),`);
        out.push(`${p}    ${w.multiline ? "minLines = 4" : "singleLine = true"}`);
        out.push(`${p})`);
        return;
      }
      case "scene3dWidget": {
        usesScene3d = true;
        const f = (e) => `ibF(${ex(e, env).c})`;
        const c = w.cam ? w.cam.map(f) : ["0f", "5f", "10f", "0f", "1f", "0f"];
        const sun = w.sun ? w.sun.map(f) : ["45f", "60f"];
        const list = `ibModels${++uid}`;
        out.push(`${p}val ${list} = mutableListOf<IbModel3d>()`);
        const build = (items, env, p) => {
          for (const m of items) {
            if (m.shape === "for") {
              const id = ++uid;
              const inner = newEnv(env);
              if (m.end) {
                inner.vars.set(m.varName, { type: "number" });
                out.push(`${p}val ibA${id}: Double = ${coerce(ex(m.start, env), "number")}`);
                out.push(`${p}val ibB${id}: Double = ${coerce(ex(m.end, env), "number")}`);
                out.push(`${p}for (ibK${id} in 0..kotlin.math.abs(ibB${id} - ibA${id}).toInt()) {`);
                out.push(`${p}    val ${kname(m.varName)}: Double = ibA${id} + (if (ibA${id} <= ibB${id}) ibK${id} else -ibK${id})`);
              } else {
                inner.vars.set(m.varName, { type: "any" });
                out.push(`${p}for (ibItem${id} in ibEntries(${ex(m.start, env).c})) {`);
                out.push(`${p}    val ${kname(m.varName)}: Any? = ibItem${id}.second`);
                if (m.indexName) { inner.vars.set(m.indexName, { type: "any" }); out.push(`${p}    val ${kname(m.indexName)}: Any? = ibItem${id}.first`); }
              }
              build(m.items, inner, p + "    ");
              out.push(`${p}}`);
            } else if (m.shape === "if") {
              m.branches.forEach((br, n) => {
                out.push(`${p}${n ? "} else " : ""}if (${toBool(ex(br.cond, env))}) {`);
                build(br.items, newEnv(env), p + "    ");
              });
              if (m.other) { out.push(`${p}} else {`); build(m.other, newEnv(env), p + "    "); }
              out.push(`${p}}`);
            } else {
              const g = (e) => `ibF(${ex(e, env).c})`;
              out.push(`${p}${list}.add(IbModel3d(${toText(ex(m.path, env))}, ${m.at.map(g).join(", ")}, ${m.yaw ? g(m.yaw) : "0f"}))`);
            }
          }
        };
        build(w.models, env, p);
        // a Compose background would paint over the 3D surface, so take it off
        const mod = imageModifierKt(w.style).replace(/\.background\(Color\([^)]*\)\)/g, "") + (w.style && w.style.height != null ? "" : ".height(450.dp)");
        out.push(`${p}IbScene3d(${mod}, floatArrayOf(${c.slice(0, 3).join(", ")}), floatArrayOf(${c.slice(3).join(", ")}), floatArrayOf(${sun.join(", ")}), ${list}))`);
        return;
      }
      case "webviewWidget": {
        usesWebview = true;
        const m = imageModifierKt(w.style) + (w.style && w.style.height != null ? "" : ".height(450.dp)");
        out.push(`${p}IbWebView(${toText(ex(w.src, env))}, ${m})`);
        return;
      }
      case "imageWidget": {
        let tap = "";
        if (w.action) {
          usesTapImage = true;
          const wait = needsWait(w.action);
          const body = [];
          block(w.action, handlerEnvOf(env), { label: wait ? "ibLaunch" : "ibTap" }, ind + 2, body);
          const inside = body.join("\n") + `\n${p}        ibPersist()`;
          tap = wait ? `.clickable { ibLaunch {\n${inside}\n${p}    } }` : `.clickable ibTap@{\n${inside}\n${p}    }`;
        }
        const alt = w.alt ? toText(ex(w.alt, env)) : toText(ex(w.src, env));
        if (!opts.coil) {
          // Pictures need the Coil library. In a single pasted file there is none, so the app shows the description instead.
          // (Use:  node ibrion.js app.box --android myproject   to get a project that has Coil.)
          out.push(`${p}Text(text = "[image: " + ${alt} + "]", fontSize = 18.sp${tap ? `, modifier = Modifier${tap}` : ""})`);
          return;
        }
        usesImages = true;
        const src = toText(ex(w.src, env));
        out.push(`${p}if (ibIsImage(${src})) {`);
        out.push(`${p}    AsyncImage(model = ibImageModel(${src}), contentDescription = ${alt}, modifier = ${imageModifierKt(w.style)}${tap})`);
        out.push(`${p}} else {`);
        out.push(`${p}    Text(text = "[image: " + ${alt} + "]", fontSize = 18.sp${tap ? `, modifier = Modifier${tap}` : ""})`);
        out.push(`${p}}`);
        return;
      }
      case "callViewWidget": {
        usesCall = true; usesRooms = true; usesDevice = true;
        usesVideoCall = true;
        out.push(`${p}IbCallView()`);
        return;
      }
      case "audioWidget": {
        usesAudio = true;
        out.push(`${p}IbAudio(${toText(ex(w.src, env))})`);
        return;
      }
      case "videoWidget": {
        usesVideo = true;
        const id = ++uid;
        out.push(`${p}IbVideo(${toText(ex(w.src, env))}, ${w.autoplay}, ${w.loop})`);
        return;
      }
      case "listWidget": {
        const id = ++uid;
        const items = ex(w.items, env).c;
        const lst = w.style;
        const lmod = modifierKt(lst, false);
        const largs = [];
        if (lmod) largs.push(`modifier = ${lmod}`);
        if (lst && lst.gap) largs.push(`verticalArrangement = Arrangement.spacedBy(${dpKt(lst.gap)})`);
        if (!w.itemName) {
          out.push(`${p}Column(${largs.join(", ")}) {`);
          out.push(`${p}    for (ibItem${id} in ibIter(${items})) Text(text = "• " + ibShow(ibItem${id}), fontSize = 18.sp)`);
          out.push(`${p}}`);
          return;
        }
        const le = newEnv(env);
        le.vars.set(w.itemName, { type: "any" });
        if (w.pager) {
          usesPager = true;
          out.push(`${p}val ibItems${id} = ibIter(${items}).toList()`);
          out.push(`${p}val ibPages${id} = rememberPagerState { ibItems${id}.size }`);
          out.push(`${p}VerticalPager(state = ibPages${id}, modifier = Modifier.fillMaxWidth().height(560.dp)) { ibPage ->`);
          out.push(`${p}    val ${kname(w.itemName)}: Any? = ibItems${id}[ibPage]`);
          out.push(`${p}    CompositionLocalProvider(LocalIbPageActive provides (ibPages${id}.settledPage == ibPage)) {`);
          out.push(`${p}        Column(modifier = Modifier.fillMaxSize()) {`);
          kids(w.children, le, ind + 3);
          out.push(`${p}        }`);
          out.push(`${p}    }`);
          out.push(`${p}}`);
          if (hasBottom) {
            out.push(`${p}LaunchedEffect(ibPages${id}.settledPage, ibItems${id}.size) {`);
            out.push(`${p}    if (ibItems${id}.isNotEmpty() && ibPages${id}.settledPage == ibItems${id}.size - 1) ibBottom()`);
            out.push(`${p}}`);
          }
          return;
        }
        if (w.sideways) {
          usesRail = true;
          const gap = lst && lst.gap ? dpKt(lst.gap) : "10.dp";
          out.push(`${p}Row(modifier = ${lmod || "Modifier"}.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(${gap})) {`);
          out.push(`${p}    for (ibItem${id} in ibIter(${items})) {`);
          out.push(`${p}        val ${kname(w.itemName)}: Any? = ibItem${id}`);
          out.push(`${p}        Column(modifier = Modifier.width(140.dp)) {`);
          kids(w.children, le, ind + 3);
          out.push(`${p}        }`);
          out.push(`${p}    }`);
          out.push(`${p}}`);
          return;
        }
        if (!(lst && lst.gap)) largs.push(`verticalArrangement = Arrangement.spacedBy(10.dp)`);
        out.push(`${p}Column(${largs.join(", ")}) {`);
        out.push(`${p}    for (ibItem${id} in ibIter(${items})) {`);
        out.push(`${p}        val ${kname(w.itemName)}: Any? = ibItem${id}`);
        kids(w.children, le, ind + 2);
        out.push(`${p}    }`);
        out.push(`${p}}`);
        return;
      }
      case "ifWidget": {
        w.branches.forEach((b, i) => {
          out.push(`${p}${i === 0 ? "if" : "} else if"} (${toBool(ex(b.cond, env))}) {`);
          kids(b.body, env, ind + 1);
        });
        if (w.elseBody) { out.push(`${p}} else {`); kids(w.elseBody, env, ind + 1); }
        out.push(`${p}}`);
        return;
      }
      case "useWidget": {
        const id = ++uid;
        const inner = newEnv(globalEnv);
        out.push(`${p}run {`);
        w.args.forEach((a, k) => out.push(`${p}    val ibArg${id}_${k} = ${coerce(ex(a, env), normType(w.params[k].type))}`));
        w.params.forEach((q, k) => {
          inner.vars.set(q.name, { type: normType(q.type) });
          out.push(`${p}    val ${kname(q.name)} = ibArg${id}_${k}`);
        });
        kids(w.body, inner, ind + 1);
        out.push(`${p}}`);
        return;
      }
      case "platformWidget":
        if (w.target === "android") kids(w.children, env, ind);
        return;
      default:
        unsupported(`the '${w.kind}' widget`, w.line);
    }
  }

  function emitScreen(s) {
    const env = newEnv(globalEnv);
    env.manualStates = [];
    const out = [];
    const savedStates = s.states.filter((st) => st.saved);
    const keyOf = (st) => escKt(`${appTitle}:${s.name}.${st.name}`);
    out.push(`@Composable`);
    const sps = (s.params || []).map((pm) => {
      const t = normType(pm.type);
      env.vars.set(pm.name, { type: t, fixed: true });
      return `${kname(pm.name)}: ${ktType(t)}`;
    });
    out.push(`fun ${s.name}Screen(${sps.join(", ")}) {`);
    if (savedStates.length) out.push(`    val ibCtx = LocalContext.current`);
    for (const st of s.states) {
      const r = ex(st.value, env);
      const t = st.declaredType ? normType(st.declaredType) : (r.t === "none" ? "any" : r.t);
      const init = st.saved ? coerce({ c: `ibLoad(ibCtx, "${keyOf(st)}", ${r.c})`, t: "any" }, t) : coerce(r, t);
      const nm = kname(st.name);
      if (st.manual) {   // the screen shows a snapshot (nameView); buttons change the live value (nameLive) until refresh()
        env.manualStates.push({ name: st.name, type: t });
        env.vars.set(st.name, { type: t, kt: `${nm}View` });
        out.push(`    val ${nm}Live = remember { IbBox<${ktType(t)}>(${init}) }`);
        out.push(`    var ${nm}View by remember { mutableStateOf<${ktType(t)}>(${nm}Live.value) }`);
      } else {
        env.vars.set(st.name, { type: t, state: true });
        out.push(`    var ${nm} by remember { mutableStateOf<${ktType(t)}>(${init}) }`);
      }
    }
    const manual = env.manualStates;
    const live = s.states.filter((st) => st.liveTables);
    if (live.length) {   // re-run "find" states when their table changes
      out.push(`    ibOnTable = { ibName: String ->`);
      for (const st of live) {
        const t = env.vars.get(st.name).type;
        out.push(`        if (${st.liveTables.map((n) => `ibName == "${escKt(n)}"`).join(" || ")}) ${kname(st.name)} = ${coerce(ex(st.value, env), t)}`);
      }
      out.push(`    }`);
    }
    out.push(`    val ibPersist: () -> Unit = { ${savedStates.map((st) => `ibSave(ibCtx, "${keyOf(st)}", ${st.manual ? kname(st.name) + "Live.value" : kname(st.name)})`).join("; ")} }`);
    out.push(`    val ibRefresh: () -> Unit = { ${manual.map((m) => `${kname(m.name)}View = ${kname(m.name)}Live.value`).join("; ")} }`);
    for (const w of s.widgets.filter((x) => x.kind === "receiveWidget")) {
      usesRooms = true;
      const label = `ibReceive${++uid}`;
      const he = handlerEnvOf(env);
      he.vars.set(w.as, { type: "any" });
      const room = toText(ex(w.room, env));
      const wait = needsWait(w.action);   // loading from the database waits, so it runs in the background
      out.push(`    DisposableEffect(${room}) {`);   // join again when the room name changes
      out.push(`        val room = ibRoom("${escKt(w.address)}", "${escKt(w.key)}", ${room})`);
      out.push(`        room.on = ${label}@{ ${kname(w.as)}: Any? ->${wait ? " ibLaunch {" : ""}`);
      block(w.action, he, { label: wait ? "ibLaunch" : label }, 3, out);
      out.push(`            ibPersist()`);
      out.push(`        ${wait ? "} }" : "}"}`);
      out.push(`        onDispose { room.close() }`);
      out.push(`    }`);
    }
    const bottom = s.widgets.find((w) => w.kind === "bottomWidget");
    hasBottom = !!bottom;
    if (bottom) {
      usesBottom = true;
      const wait = needsWait(bottom.action);
      out.push(`    val ibScroll = rememberScrollState()`);
      out.push(`    val ibBottom: () -> Unit = ${wait ? "{ ibLaunch {" : "ibEnd@{"}`);
      block(bottom.action, handlerEnvOf(env), { label: wait ? "ibLaunch" : "ibEnd" }, 2, out);
      out.push(`        ibPersist()`);
      out.push(`    ${wait ? "} }" : "}"}`);
      out.push(`    val ibAtEnd = ibScroll.maxValue in 1..100000 && ibScroll.value >= ibScroll.maxValue - 200`);
      out.push(`    LaunchedEffect(ibAtEnd) { if (ibAtEnd) ibBottom() }`);
    }
    const swipes = s.widgets.filter((w) => w.kind === "swipeWidget");
    for (const w of swipes) {
      usesSwipe = true;
      const label = `ibSwipe_${w.dir}`;
      out.push(`    val ${label}: () -> Unit = ${label}@{`);
      block(w.action, handlerEnvOf(env), { label }, 2, out);
      out.push(`        ibPersist()`);
      out.push(`    }`);
    }
    if (themed) {   // dark mode and the bottom bar need a theme and a Scaffold around the screen
      out.push(`    MaterialTheme(colorScheme = if (ibDark) darkColorScheme() else lightColorScheme()) {`);
      out.push(`    Scaffold(bottomBar = {`);
      if (tabList.some((t) => t.screen === s.name)) {
        out.push(`        Row(modifier = Modifier.systemBarsPadding(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {`);
        for (const t of tabList) out.push(`            Button(onClick = { ${t.screen === s.name ? "" : `IbNav.go("${t.screen}", mapOf<String, Any?>())`} }) { Text("${escKt(t.label)}"${t.screen === s.name ? ", fontWeight = FontWeight.Bold" : ""}) }`);
        out.push(`        }`);
      }
      out.push(`    }) { ibInner ->`);
    }
    out.push(`    Column(`);
    const has = (d) => swipes.some((w) => w.dir === d) ? `ibSwipe_${d}()` : "Unit";
    const upDown = swipes.some((w) => w.dir === "up" || w.dir === "down");
    const scroll = swipes.length   // only up or down swipes stop the screen from scrolling
      ? `${upDown ? "fillMaxSize()" : "verticalScroll(rememberScrollState())"}.ibSwipes(${upDown}, { ${has("left")} }, { ${has("right")} }, { ${has("up")} }, { ${has("down")} })`
      : "verticalScroll(rememberScrollState())";
    const shown = bottom ? scroll.replace("verticalScroll(rememberScrollState())", "verticalScroll(ibScroll)") : scroll;   // 'on bottom' watches it
    out.push(`        modifier = Modifier.${themed ? "padding(ibInner)" : "systemBarsPadding()"}.${shown}.padding(24.dp),`);
    out.push(`        verticalArrangement = Arrangement.spacedBy(10.dp)`);
    out.push(`    ) {`);
    for (const w of s.widgets) emitWidget(w, env, 2, out);
    out.push(`    }`);
    if (themed) out.push(`    } }`);
    out.push(`}`);
    const body = out.join("\n");
    const sizes = [];                                          // screen width and height in "percent" units, only if used
    if (/\bibAw\b/.test(body)) sizes.push(`    val ibAw = LocalConfiguration.current.screenWidthDp / 100.0`);
    if (/\bibAh\b/.test(body)) sizes.push(`    val ibAh = LocalConfiguration.current.screenHeightDp / 100.0`);
    if (sizes.length) out.splice(out.findIndex((l) => l.startsWith("fun ")) + 1, 0, ...sizes);
    screenBlocks.push(out.join("\n"));
    if (themed && !darkAdded) { screenBlocks.unshift("var ibDark by mutableStateOf(false)"); darkAdded = true; }
    screenNames.push(s.name);
  }

  // ---------- walk the program (the main file, and every imported module) ----------
  function compileTop(stmts, env) {
    if (env === globalEnv) walk(stmts, (n) => {                       // answers live in global variables
      if (n.kind === "ask" && !globalEnv.vars.has(n.name)) { globalEnv.vars.set(n.name, { type: "any", kt: kname(n.name) }); hoisted.set(kname(n.name), "any"); }
    });
    for (const s of stmts) {
      if (s.kind === "fn") env.funcs.set(s.name, s);               // functions can be called from anywhere
      if (s.kind === "screen") screenDefs.set(s.name, s);
      if (s.kind === "table") tableDefs.set(s.name, s);
      if (s.kind === "tabs") { tabList.push(...s.entries); themed = true; }
      if (s.kind === "screen" && JSON.stringify(s.widgets).includes('"kind":"darkWidget"')) themed = true;
      if (s.kind === "routes") for (const r of s.entries) routes.set(r.name, r.screen);
    }
    for (const s of stmts) {
      if (s.kind === "app") appTitle = s.title;
      else if (s.kind === "routes" || s.kind === "tabs") continue;
      else if (s.kind === "screen") { if (mode === "android") emitScreen(s); }
      else if (s.kind === "fn") {
        if (env.prefix) s.ktName = env.prefix + s.name;
        emitFn(s, env, 0, topFns); topFns.push("");
      } else if (s.kind === "import") {
        if (!s.module) unsupported("this import", s.line);
        let m = modules.get(s.module.path);
        if (!m) {
          const menv = newEnv(null);
          menv.top = true;
          let prefix = `${s.alias}__`;
          while ([...modules.values()].some((x) => x.prefix === prefix)) prefix = `${s.alias}${modules.size}__`;
          menv.prefix = prefix;
          m = { env: menv, prefix };
          modules.set(s.module.path, m);
          compileTop(s.module.stmts, menv);                       // the module runs once, where it is imported
        }
        env.mods.set(s.alias, m.env);
      } else stmt(s, env, { main: true }, 1, mainLines);
    }
  }
  compileTop(statements, globalEnv);
  const startScreen = (() => {
    const first = statements.find((x) => x.kind === "routes");
    return first ? first.entries[0].screen : screenNames[0];
  })();

  // ---------- assemble the file ----------
  const header = [];
  header.push(`// Generated by Ibrion (M6 Kotlin output). Do not edit by hand: change the .box file instead.`);
  header.push(`// App: ${String(appTitle).replace(/[\r\n]+/g, " ")}`);
  const PERM = { camera: "CAMERA", microphone: "RECORD_AUDIO", contacts: "READ_CONTACTS", location: "ACCESS_FINE_LOCATION", notifications: "POST_NOTIFICATIONS", internet: "INTERNET" };
  const meshNames = ["BLUETOOTH", "BLUETOOTH_ADMIN", "BLUETOOTH_SCAN", "BLUETOOTH_ADVERTISE", "BLUETOOTH_CONNECT", "NEARBY_WIFI_DEVICES", "ACCESS_WIFI_STATE", "CHANGE_WIFI_STATE", "ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"];
  for (const p of meshNames) PERM["mesh_" + p] = p;
  Object.assign(PERM, { audioSettings: "MODIFY_AUDIO_SETTINGS", network: "ACCESS_NETWORK_STATE" });
  const callNeeds = usesCall ? ["microphone", "audioSettings", "network", "internet", ...(usesVideoCall ? ["camera"] : [])] : [];
  const wanted = [...new Set([...needsList, ...(usesGet ? ["internet"] : []), ...callNeeds, ...(usesMesh ? meshNames.map((p) => "mesh_" + p) : []), ...(usesPush ? ["notifications", "internet"] : [])])].filter((n) => PERM[n]);
  if (wanted.length && mode === "android") {
    header.push(`// Add these lines inside <manifest> in AndroidManifest.xml (the app needs them):`);
    for (const n of wanted) header.push(`//   <uses-permission android:name="android.permission.${PERM[n]}"/>`);
  }
  header.push(`package ${pkg}`);
  header.push(``);
  const parts = [header.join("\n")];
  parts.push("import kotlin.coroutines.*\n");
  const extras = Object.entries({ anim: usesAnim, font: usesGFont, sound: usesSound, canvas: usesCanvas, sprite: usesSprite, swipe: usesSwipe, frames: usesFrames }).filter(([, on]) => on).map(([k]) => EXTRA_RUNTIME[k]);
  const extraImports = [...new Set(extras.flatMap(([list]) => list.split(" ").filter(Boolean)))].map((n) => `import androidx.compose.${n}\n`).join("");
  const gameImports = [...new Set([
    ...(usesVideo || usesPager ? ["runtime.compositionLocalOf"] : []),
    ...(usesPager ? ["foundation.pager.VerticalPager", "foundation.pager.rememberPagerState", "runtime.CompositionLocalProvider", "runtime.LaunchedEffect", "foundation.layout.fillMaxSize"] : []),
    ...(usesBottom ? ["runtime.LaunchedEffect"] : []),
    ...(usesRooms || usesAudio ? ["runtime.DisposableEffect"] : []),
    ...(usesHold || usesStick ? ["foundation.background", "foundation.gestures.awaitEachGesture", "foundation.gestures.awaitFirstDown", "foundation.layout.Box", "foundation.layout.size", "foundation.layout.padding", "ui.input.pointer.pointerInput", "ui.graphics.Color", "runtime.rememberUpdatedState", "ui.Alignment"] : []),
    ...(usesStick ? ["foundation.shape.CircleShape", "foundation.layout.offset"] : []),
    ...(usesTurn ? ["ui.graphics.drawscope.rotate"] : [])])].map((n) => `androidx.compose.${n}`);
  const mediaImports = [usesVideo && "androidx.compose.ui.viewinterop.AndroidView", usesRail && "androidx.compose.foundation.horizontalScroll", usesTapImage && "androidx.compose.foundation.clickable", ...gameImports].filter(Boolean).filter((n) => !(COMPOSE_IMPORTS + extraImports).includes(`import ${n}\n`)).map((n) => `import ${n}\n`).join("");
  const callImports = !usesCall ? "" : ["org.webrtc.*", ...["ui.viewinterop.AndroidView", "foundation.layout.height", "foundation.layout.width", "runtime.key", "ui.unit.dp", "runtime.DisposableEffect"].map((n) => `androidx.compose.${n}`)]
    .filter((n) => !(COMPOSE_IMPORTS + extraImports + mediaImports).includes(`import ${n}\n`)).map((n) => `import ${n}\n`).join("");
  if (mode === "android") parts.push(COMPOSE_IMPORTS + extraImports + mediaImports + callImports + (usesMesh ? "import com.google.android.gms.nearby.Nearby\nimport com.google.android.gms.nearby.connection.*\n" : "") + (usesImages ? "import coil.compose.AsyncImage\n" : "") + (usesScene3d ? ["io.github.sceneview.SceneView", "io.github.sceneview.rememberEngine", "io.github.sceneview.rememberModelLoader", "io.github.sceneview.rememberCameraNode", "io.github.sceneview.rememberModelInstance", "io.github.sceneview.math.Position", "io.github.sceneview.math.Rotation", "io.github.sceneview.math.Direction", "com.google.android.filament.LightManager", "androidx.compose.runtime.SideEffect", "androidx.compose.ui.input.pointer.pointerInput"].map((n) => "import " + n + "\n").join("") : ""));
  parts.push(PRELUDE.trim());
  parts.push(ASK_RUNTIME.trim());
  parts.push((mode === "android" ? ANDROID_DEVICE : CONSOLE_DEVICE).trim());
  if (mode === "android" && screenBlocks.length) parts.push(SCREEN_RUNTIME.trim());
  for (const [, code] of extras) if (code) parts.push(code.trim());
  if (usesAudio && mode === "android") parts.push(`// ---- play button for a sound or voice note ----
@Composable
fun IbAudio(src: String) {
    val player = remember(src) { android.media.MediaPlayer() }
    var state by remember(src) { mutableStateOf("Play") }
    DisposableEffect(src) { onDispose { player.release() } }
    Button(onClick = {
        if (state == "Stop") { player.pause(); player.seekTo(0); state = "Play" }
        else if (state == "Play") {
            state = "Loading"
            runCatching {
                player.reset()
                player.setDataSource(src)
                player.setOnPreparedListener { it.start(); state = "Stop" }
                player.setOnCompletionListener { state = "Play" }
                player.prepareAsync()
            }.onFailure { state = "Play" }
        }
    }) { Text(state) }
}`);
  if ((usesVideo || usesPager) && mode === "android") parts.push(`val LocalIbPageActive = compositionLocalOf { true }`);
  if (usesMyId) parts.push(mode === "android" ? `fun ibMyId(): String = ibUid` : `fun ibMyId(): String = ""`);
  if (usesMesh) parts.push(mode === "android" ? MESH_RUNTIME.trim() : `fun ibMeshStart(name: String): Boolean = false
fun ibMeshSend(text: String): Boolean = false
fun ibMeshMessages(): String = "Mesh works on Android only"
fun ibMeshPeers(): String = "0"`);
  if (usesScene3d && mode === "android") parts.push(SCENE3D_RUNTIME.trim());
  if (usesWorld && mode === "android") parts.push(WORLD_RUNTIME.trim());
  if (usesPush) parts.push(mode === "android" ? PUSH_RUNTIME.trim() : `fun ibEnablePush(base: String, key: String): Boolean = false`);
  if (usesCall) parts.push(mode === "android" ? CALL_RUNTIME.trim() : `fun ibCall(base: String, key: String, name: String, video: Boolean): Boolean = throw IbrionError("calls only work in web and Android screens")
fun ibListen(base: String, key: String, name: String): Boolean = throw IbrionError("calls only work in web and Android screens")
fun ibAnswer(): Boolean = false
fun ibCaller(): String = ""
fun ibEnd(): Boolean = true
fun ibCallStatus(): String = "off"
fun IbCallView() {}`);
  if (usesRooms && mode !== "android") parts.push(`fun ibSend(base: String, key: String, name: String, data: Any?): Boolean = throw IbrionError("cloud only works in web and Android screens")`);
  if (usesRooms && mode === "android") parts.push(`// ---- live rooms: one connection per room (Supabase Realtime broadcast) ----
private val ibRooms = java.util.concurrent.ConcurrentHashMap<String, IbRoom>()
private val ibNet by lazy { okhttp3.OkHttpClient.Builder().pingInterval(20, java.util.concurrent.TimeUnit.SECONDS).build() }
class IbRoom(private val base: String, private val key: String, private val name: String) : okhttp3.WebSocketListener() {
    var on: ((Any?) -> Unit)? = null
    @Volatile var ready = false
    @Volatile private var closed = false
    private var socket: okhttp3.WebSocket? = null
    private var ref = 0
    private val queue = java.util.ArrayDeque<Any?>()
    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private val beat: Runnable = object : Runnable {
        override fun run() { say("phoenix", "heartbeat", mapOf<String, Any?>()); main.postDelayed(this, 25000) }
    }
    fun open() {
        if (closed) return
        val url = base.replaceFirst("http", "ws") + "/realtime/v1/websocket?apikey=" + java.net.URLEncoder.encode(key, "UTF-8") + "&vsn=1.0.0"
        socket = ibNet.newWebSocket(okhttp3.Request.Builder().url(url).build(), this)
    }
    private fun say(topic: String, event: String, payload: Any?) {
        socket?.send(ibJson(mapOf("topic" to topic, "event" to event, "payload" to payload, "ref" to (++ref).toString())))
    }
    @Synchronized fun post(data: Any?) {
        if (ready) say("realtime:" + name, "broadcast", mapOf("type" to "broadcast", "event" to "ib", "payload" to mapOf("data" to data)))
        else { queue.addLast(data); if (queue.size > 20) queue.removeFirst() }
    }
    @Synchronized private fun joined() {
        ready = true
        while (queue.isNotEmpty()) post(queue.removeFirst())
    }
    override fun onOpen(webSocket: okhttp3.WebSocket, response: okhttp3.Response) {
        val config = mapOf("broadcast" to mapOf("self" to false, "ack" to false), "presence" to mapOf("key" to ""), "private" to false)
        say("realtime:" + name, "phx_join", mapOf("config" to config))
        main.removeCallbacks(beat)
        main.postDelayed(beat, 25000)
    }
    override fun onMessage(webSocket: okhttp3.WebSocket, text: String) {
        val message = runCatching { IbJsonReader(text).value() }.getOrNull() as? Map<*, *> ?: return
        if (message["topic"] != "realtime:" + name) return
        val payload = message["payload"] as? Map<*, *> ?: return
        if (message["event"] == "phx_reply" && !ready && payload["status"] == "ok") joined()
        else if (message["event"] == "broadcast" && payload["event"] == "ib") {
            val data = (payload["payload"] as? Map<*, *>)?.get("data")
            main.post { if (!closed) on?.invoke(data) }
        }
    }
    override fun onClosed(webSocket: okhttp3.WebSocket, code: Int, reason: String) = again()
    override fun onFailure(webSocket: okhttp3.WebSocket, t: Throwable, response: okhttp3.Response?) = again()
    override fun onClosing(webSocket: okhttp3.WebSocket, code: Int, reason: String) { webSocket.close(1000, null) }
    private fun again() {
        ready = false
        main.removeCallbacks(beat)
        if (!closed) main.postDelayed({ open() }, 2000)
    }
    fun close() {
        closed = true
        main.removeCallbacks(beat)
        socket?.close(1000, null)
        ibRooms.remove(name, this)
    }
}
fun ibRoom(base: String, key: String, name: String): IbRoom = ibRooms.getOrPut(name) { IbRoom(base, key, name).also { it.open() } }
fun ibSend(base: String, key: String, name: String, data: Any?): Boolean {
    val room = ibRoom(base, key, name)
    room.post(data)
    return room.ready
}`);
  if (usesHold && mode === "android") parts.push(`// ---- a button that knows when it is pressed and let go ----
@Composable
fun IbHold(press: () -> Unit, release: () -> Unit, color: Color, label: @Composable () -> Unit) {
    val onPress by rememberUpdatedState(press)
    val onRelease by rememberUpdatedState(release)
    Box(contentAlignment = Alignment.Center, modifier = Modifier.background(color).pointerInput(Unit) {
        awaitEachGesture {
            val down = awaitFirstDown()
            down.consume()
            onPress()
            try {
                while (true) {
                    val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                    change.consume()
                    if (!change.pressed) break
                }
            } finally { onRelease() }
        }
    }.padding(20.dp)) { label() }
}`);
  if (usesStick && mode === "android") parts.push(`// ---- joystick: gives x and y from -1 to 1, and 0, 0 when let go ----
@Composable
fun IbJoystick(move: (Double, Double) -> Unit) {
    val onMove by rememberUpdatedState(move)
    var kx by remember { mutableStateOf(0f) }
    var ky by remember { mutableStateOf(0f) }
    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(120.dp).background(Color(0x44888888), CircleShape).pointerInput(Unit) {
        awaitEachGesture {
            val down = awaitFirstDown()
            var spot = down.position
            down.consume()
            try {
                while (true) {
                    var x = (spot.x - size.width / 2f) / (size.width / 2f)
                    var y = (spot.y - size.height / 2f) / (size.height / 2f)
                    val length = kotlin.math.sqrt(x * x + y * y)
                    if (length > 1f) { x /= length; y /= length }
                    kx = x
                    ky = y
                    onMove(x.toDouble(), y.toDouble())
                    val change = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                    change.consume()
                    if (!change.pressed) break
                    spot = change.position
                }
            } finally { kx = 0f; ky = 0f; onMove(0.0, 0.0) }
        }
    }) {
        Box(Modifier.offset((kx * 35).dp, (ky * 35).dp).size(50.dp).background(Color.Gray, CircleShape))
    }
}`);
  if (usesTurn && mode === "android") parts.push(`// ---- a sprite strip (frames side by side) and turning ----
fun DrawScope.ibSpriteTurn(image: ImageBitmap?, x: Float, y: Float, w: Float, h: Float, frame: Float, frames: Float, degrees: Float) {
    if (image == null || w < 1f || h < 1f) return
    val count = maxOf(1, frames.toInt())
    val index = ((frame.toInt() % count) + count) % count
    val wide = maxOf(1, image.width / count)
    rotate(degrees, Offset(x + w / 2f, y + h / 2f)) {
        drawImage(image, srcOffset = IntOffset(index * wide, 0), srcSize = IntSize(wide, image.height),
            dstOffset = IntOffset(x.toInt(), y.toInt()), dstSize = IntSize(w.toInt(), h.toInt()))
    }
}`);
  if (usesVideo && mode === "android") parts.push(`// ---- video player: Android's own VideoView with play/pause controls ----
@Composable
fun IbVideo(src: String, autoplay: Boolean, loop: Boolean) {
    val active = LocalIbPageActive.current   // in a pager, only the page on screen plays
    AndroidView(
        modifier = Modifier.fillMaxWidth().height(220.dp),
        factory = { context ->
            android.widget.VideoView(context).also { view ->
                val controls = android.widget.MediaController(context)
                controls.setAnchorView(view)
                view.setMediaController(controls)
            }
        },
        update = { view ->
            if (!active) view.pause() else if (autoplay && view.tag == src) view.start()
            if (view.tag != src) {
                view.tag = src
                view.setOnPreparedListener { player ->
                    player.isLooping = loop
                    if (autoplay && active) view.start() else view.seekTo(1)
                }
                view.setVideoURI(android.net.Uri.parse(src))
            }
        })
}`);
  if (usesWebview) parts.push(`// ---- a web page inside the app ----
@Composable
fun IbWebView(address: String, modifier: Modifier) {
    val trimmed = address.trim()
    val url = if (trimmed.isEmpty() || Regex("^[a-zA-Z][a-zA-Z0-9+.-]*:").containsMatchIn(trimmed)) trimmed else "https://" + trimmed
    val safe = if (url.startsWith("https://", true) || url.startsWith("http://", true)) url else "about:blank"
    androidx.compose.ui.viewinterop.AndroidView(
        modifier = modifier,
        factory = { context ->
            android.webkit.WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                webViewClient = android.webkit.WebViewClient()
            }
        },
        update = { view -> if (view.tag != safe) { view.tag = safe; view.loadUrl(safe) } }
    )
}
`);
  if (usesImages) parts.push(`// ---- pictures: a web address, or a photo from camera.take() ----
fun ibIsImage(src: String): Boolean = src.startsWith("http://") || src.startsWith("https://") || src.startsWith("data:image") || src.startsWith("images/")
fun ibImageModel(src: String): Any =
    if (src.startsWith("data:image")) android.util.Base64.decode(src.substringAfter(","), android.util.Base64.DEFAULT) else if (src.startsWith("images/")) "file:///android_asset/" + src else src`);
  const globals = [...hoisted].map(([n, t]) => `var ${n}: ${ktType(t)} = ${ktDefault(t)}`);
  if (tableDefs.size) {
    parts.push(TABLE_RUNTIME.trim());
    parts.push((mode === "android" ? TABLE_HOOKS_ANDROID : TABLE_HOOKS_CONSOLE).trim());
    parts.push([...tableDefs.values()].map((t) =>
      `val ibTable_${t.name} = IbTable("${escKt(t.name)}", listOf(${t.fields.map((f) => `"${escKt(f.name)}" to "${f.type === "number" || f.type === "text" || f.type === "bool" || f.type === "list" || f.type === "map" ? f.type : "any"}"`).join(", ")}))`).join("\n"));
  }
  if (globals.length) parts.push("// ---- your top-level variables ----\n" + globals.join("\n"));
  if (usedStd.size) parts.push("// ---- standard library functions your program uses ----\n" + [...usedStd].map((n) => STD_KT[n].kt.trim()).join("\n\n"));
  if (topFns.length) parts.push("// ---- your functions ----\n" + topFns.join("\n").trim());
  parts.push(`// ---- your top-level statements, in order ----\nsuspend fun ibrionMain() {\n${mainLines.join("\n")}\n}`);
  if (screenBlocks.length) parts.push("// ---- your screens (Jetpack Compose) ----\n" + screenBlocks.join("\n\n"));
  if (mode === "android") {
    const cases = screenNames.map((n) => {
      const ps = (screenDefs.get(n).params || []).map((pm) => {
        const t = normType(pm.type);
        return t === "any" ? `args["${pm.name}"]` : `args["${pm.name}"] as ${ktType(t)}`;
      });
      return `        "${n}" -> ${n}Screen(${ps.join(", ")})`;
    });
    parts.push(
`@Composable
fun IbrionApp() {
    IbAskDialog()
    ${screenNames.length ? "IbScreens()" : ""}
}`);
    if (screenNames.length) parts.push(
`// ---- moving between screens: 'go' adds a screen to the stack, 'back' removes it ----
object IbNav {
    val stack = mutableStateListOf<Pair<String, Map<String, Any?>>>()
    fun go(screen: String, args: Map<String, Any?> = emptyMap()) { stack.add(Pair(screen, args)) }
    fun back() { if (stack.size > 1) stack.removeAt(stack.size - 1) }
}

@Composable
fun IbScreens() {
    BackHandler(enabled = IbNav.stack.size > 1) { IbNav.back() }
    val (name, args) = IbNav.stack.last()${usesCall ? "\n    DisposableEffect(name) { onDispose { ibEndCalls() } }   // leaving a screen ends its call, as on the web" : ""}
    when (name) {
${cases.join("\n")}
    }
}`);
    parts.push(
`class MainActivity : ComponentActivity() {
${usesDevice ? `    private val ibPhoto = registerForActivityResult(ActivityResultContracts.TakePicturePreview()) { bmp -> IbDevice.photoDone?.invoke(bmp) }
    private val ibFullPhoto = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        IbDevice.photoDone?.invoke(if (ok) ibReadPhoto(java.io.File(cacheDir, "ib_photo.jpg")) else null)
    }
    private val ibClip = registerForActivityResult(ActivityResultContracts.CaptureVideo()) { ok -> IbDevice.videoDone?.invoke(ok) }
    private val ibPick = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> IbDevice.pickDone?.invoke(uri) }
    private val ibPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> IbDevice.permDone?.invoke(ok) }

` : ""}${requestNames.size ? `    // 'request' answers are forgotten when the app is hidden\n    override fun onStop() {\n        super.onStop()\n        if (!isChangingConfigurations) {\n${[...requestNames].map((n) => `            ${n} = null\n`).join("")}        }\n    }\n\n` : ""}    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        IbApp.context = applicationContext
        IbApp.title = "${escKt(String(appTitle).replace(/[\r\n]+/g, " "))}"
${usesDevice ? `        IbDevice.takePhoto = {
            // the full photo goes to a file; a pasted project without that setting falls back to the small preview
            val uri = runCatching { androidx.core.content.FileProvider.getUriForFile(this, packageName + ".photos", java.io.File(cacheDir, "ib_photo.jpg")) }.getOrNull()
            if (uri != null) ibFullPhoto.launch(uri) else ibPhoto.launch(null)
        }
        IbDevice.recordVideo = { file ->
            runCatching { ibClip.launch(androidx.core.content.FileProvider.getUriForFile(this, packageName + ".photos", file)) }.isSuccess
        }
        IbDevice.pickPhoto = { ibPick.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
        IbDevice.askPermission = { name -> ibPerm.launch(name) }
` : ""}${tableDefs.size ? `        ibTablesLoad(listOf(${[...tableDefs.keys()].map((n) => "ibTable_" + n).join(", ")}))
` : ""}
${needsList.includes("notifications") ? `        if (android.os.Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 1)\n` : ""}        ${startScreen ? `IbNav.go("${startScreen}")` : "// no screen in this program"}
        ibLaunch { ibrionMain() }
        setContent {
            MaterialTheme {
                IbrionApp()
            }
        }
    }
}`);
  } else {
    parts.push(`fun main() {\n    System.setOut(java.io.PrintStream(System.out, true, "UTF-8"))\n    ibLaunch { ibrionMain() }\n}`);
  }
  if (opts.info) Object.assign(opts.info, { permissions: wanted.map((n) => PERM[n]), title: String(appTitle).replace(/[\r\n]+/g, " "), usesImages, usesScene3d, usesRooms, usesCall, usesPush, usesMesh, needsInternet: usesWebview || usesRooms || usesVideo || usesGFont || soundNet || spriteNet });
  return parts.join("\n\n") + "\n";
}

// ============================================================
// CLI
// ============================================================
if (require.main === module) {
  const args = process.argv.slice(2);
  const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--pkg");
  if (!file) {
    console.log("node ibrion_kotlin.js <file.box> [--console] [--pkg com.me.app]");
    process.exit(0);
  }
  try {
    const { tokenize, parse, typecheck, loadProgram } = loadEngine();
    const ast = loadProgram ? loadProgram(file) : parse(tokenize(fs.readFileSync(file, "utf-8")));
    typecheck(ast);
    const pkgIdx = args.indexOf("--pkg");
    const code = compileToKotlin(ast, {
      mode: args.includes("--console") ? "console" : undefined,
      pkg: pkgIdx >= 0 ? args[pkgIdx + 1] : undefined
    });
    const out = file.replace(/\.box$/, "") + ".kt";
    fs.writeFileSync(out, code, "utf-8");
    console.log(`Wrote ${out}`);
  } catch (e) {
    console.error("Ibrion Error:", e.message);
    process.exit(1);
  }
}

module.exports = { compileToKotlin };
