// ============================================================
// IBRION M6 — STANDARD LIBRARY, KOTLIN VERSION
// One entry per standard-library function. Each has the same inputs, results and
// error messages as the JavaScript version in ibrion.js (the STD table).
// A function's Kotlin code is written into the .kt file only if the program uses it.
//   types: what each input must be ("any" = anything)   ret: what it gives back
//   min/max: how many inputs it takes                    kt: the Kotlin source
// ============================================================
const JT = "java.time";

const STD_KT = {
  // ---- numbers
  abs:   { min: 1, max: 1, types: ["number"], ret: "number", kt: `fun ibStdAbs(x: Double): Double = Math.abs(x)` },
  round: { min: 1, max: 2, types: ["number", "number"], ret: "number", kt: `
fun ibStdRound(x: Double, places: Double? = null): Double {
    if (places != null && (places != Math.rint(places) || places < 0 || places > 10)) throw IbrionError("'round' places must be a whole number from 0 to 10")
    val p = Math.pow(10.0, places ?: 0.0)
    return Math.floor(x * p + 0.5) / p
}` },
  floor: { min: 1, max: 1, types: ["number"], ret: "number", kt: `fun ibStdFloor(x: Double): Double = Math.floor(x)` },
  ceil:  { min: 1, max: 1, types: ["number"], ret: "number", kt: `fun ibStdCeil(x: Double): Double = Math.ceil(x)` },
  sqrt:  { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdSqrt(x: Double): Double {
    if (x < 0) throw IbrionError("'sqrt' needs a number that is 0 or more")
    return Math.sqrt(x)
}` },
  raycast: { min: 5, max: 5, types: ["number", "number", "number", "list", "number"], ret: "number", kt: `
fun ibStdRaycast(x: Double, y: Double, angle: Double, walls: MutableList<Any?>, range: Double): Double {
    val dx = Math.cos(angle * Math.PI / 180)
    val dy = Math.sin(angle * Math.PI / 180)
    var best = range
    for (item in walls) {
        val b = item as? Map<*, *> ?: throw IbrionError("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }")
        fun n(k: String) = b[k] as? Double ?: throw IbrionError("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }")
        var near = 0.0
        var far = best
        var hit = true
        fun side(from: Double, dir: Double, low: Double, high: Double) {
            if (Math.abs(dir) < 1e-9) { if (from < low || from > high) hit = false; return }
            val a = (low - from) / dir
            val c = (high - from) / dir
            near = maxOf(near, minOf(a, c))
            far = minOf(far, maxOf(a, c))
        }
        side(x, dx, n("x"), n("x") + n("w"))
        side(y, dy, n("y"), n("y") + n("h"))
        if (hit && near <= far) best = near
    }
    return best
}` },
  canSee: { min: 5, max: 5, types: ["number", "number", "number", "number", "list"], ret: "bool", kt: `
fun ibStdCanSee(x1: Double, y1: Double, x2: Double, y2: Double, walls: MutableList<Any?>): Boolean {
    for (item in walls) {
        val b = item as? Map<*, *> ?: throw IbrionError("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }")
        fun n(k: String) = b[k] as? Double ?: throw IbrionError("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }")
        var near = 0.0
        var far = 1.0
        var hit = true
        fun side(from: Double, dir: Double, low: Double, high: Double) {
            if (Math.abs(dir) < 1e-9) { if (from < low || from > high) hit = false; return }
            val a = (low - from) / dir
            val c = (high - from) / dir
            near = maxOf(near, minOf(a, c))
            far = minOf(far, maxOf(a, c))
        }
        side(x1, x2 - x1, n("x"), n("x") + n("w"))
        side(y1, y2 - y1, n("y"), n("y") + n("h"))
        if (hit && near <= far) return false
    }
    return true
}` },
  physics: { min: 4, max: 4, types: ["map", "list", "number", "number"], ret: "map", kt: `
fun ibStdPhysics(body: MutableMap<String, Any?>, walls: MutableList<Any?>, gravity: Double, bounce: Double): MutableMap<String, Any?> {
    fun own(k: String) = body[k] as? Double ?: throw IbrionError("a body is a map with numbers x, y, w, h, vx and vy")
    var x = own("x")
    val y = own("y")
    val w = own("w")
    val h = own("h")
    var vx = own("vx")
    var vy = own("vy") + gravity
    var ground = false
    fun n(item: Any?, k: String) = (item as? Map<*, *>)?.get(k) as? Double ?: throw IbrionError("a wall is a map like { x: 0, y: 0, w: 10, h: 10 }")
    var nx = x + vx
    for (b in walls) {
        if (y >= n(b, "y") + n(b, "h") || y + h <= n(b, "y")) continue
        if (vx > 0 && x + w <= n(b, "x") && nx + w > n(b, "x")) { nx = n(b, "x") - w; vx = -own("vx") * bounce }
        else if (vx < 0 && x >= n(b, "x") + n(b, "w") && nx < n(b, "x") + n(b, "w")) { nx = n(b, "x") + n(b, "w"); vx = -own("vx") * bounce }
    }
    x = nx
    var ny = y + vy
    val fall = vy
    for (b in walls) {
        if (x >= n(b, "x") + n(b, "w") || x + w <= n(b, "x")) continue
        if (fall > 0 && y + h <= n(b, "y") && ny + h > n(b, "y")) {
            ny = n(b, "y") - h
            vy = -fall * bounce
            if (Math.abs(vy) <= Math.abs(gravity) * 2) vy = 0.0
            ground = true
        } else if (fall < 0 && y >= n(b, "y") + n(b, "h") && ny < n(b, "y") + n(b, "h")) { ny = n(b, "y") + n(b, "h"); vy = -fall * bounce }
    }
    val out = LinkedHashMap<String, Any?>(body)
    out["x"] = x
    out["y"] = ny
    out["vx"] = vx
    out["vy"] = vy
    out["ground"] = ground
    return out
}` },
  hits: { min: 8, max: 8, types: Array(8).fill("number"), ret: "bool", kt: `
fun ibStdHits(ax: Double, ay: Double, aw: Double, ah: Double, bx: Double, by: Double, bw: Double, bh: Double): Boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}` },
  sin: { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdSin(x: Double): Double {
    return Math.sin(x)
}` },
  cos: { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdCos(x: Double): Double {
    return Math.cos(x)
}` },
  tan: { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdTan(x: Double): Double {
    return Math.tan(x)
}` },
  ln: { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdLn(x: Double): Double {
    if (x <= 0) throw IbrionError("'ln' needs a number above 0")
    return Math.log(x)
}` },
  log10: { min: 1, max: 1, types: ["number"], ret: "number", kt: `
fun ibStdLog10(x: Double): Double {
    if (x <= 0) throw IbrionError("'log10' needs a number above 0")
    return Math.log10(x)
}` },
  power: { min: 2, max: 2, types: ["number", "number"], ret: "number", kt: `fun ibStdPower(x: Double, y: Double): Double = Math.pow(x, y)` },
  min:   { min: 1, max: 2, types: ["any", "number"], ret: "number", kt: `
fun ibStdMin(a: Any?, b: Double? = null): Double {
    val xs: List<Any?> = if (b == null) (a as? List<*> ?: throw IbrionError("'min' needs two numbers, or a list of numbers that is not empty")) else listOf(a, b)
    if (xs.isEmpty() || xs.any { it !is Double }) throw IbrionError("'min' needs two numbers, or a list of numbers that is not empty")
    return xs.minOf { it as Double }
}` },
  max:   { min: 1, max: 2, types: ["any", "number"], ret: "number", kt: `
fun ibStdMax(a: Any?, b: Double? = null): Double {
    val xs: List<Any?> = if (b == null) (a as? List<*> ?: throw IbrionError("'max' needs two numbers, or a list of numbers that is not empty")) else listOf(a, b)
    if (xs.isEmpty() || xs.any { it !is Double }) throw IbrionError("'max' needs two numbers, or a list of numbers that is not empty")
    return xs.maxOf { it as Double }
}` },
  sum:   { min: 1, max: 1, types: ["list"], ret: "number", kt: `
fun ibStdSum(list: MutableList<Any?>): Double {
    var total = 0.0
    for (n in list) {
        if (n !is Double) throw IbrionError("'sum' needs a list of numbers, but found " + ibType(n))
        total += n
    }
    return total
}` },
  random: { min: 0, max: 2, types: ["number", "number"], ret: "number", kt: `
fun ibStdRandom(a: Double? = null, b: Double? = null): Double {
    if (a == null) return Math.random()
    val lo = if (b == null) 1.0 else a
    val hi = if (b == null) a else b
    if (lo != Math.rint(lo) || hi != Math.rint(hi) || hi < lo) throw IbrionError("'random' needs whole numbers: random(6) is 1 to 6, random(5, 10) is 5 to 10")
    return lo + Math.floor(Math.random() * (hi - lo + 1))
}` },
  // ---- text
  upper: { min: 1, max: 1, types: ["text"], ret: "text", kt: `fun ibStdUpper(t: String): String = t.uppercase()` },
  lower: { min: 1, max: 1, types: ["text"], ret: "text", kt: `fun ibStdLower(t: String): String = t.lowercase()` },
  trim:  { min: 1, max: 1, types: ["text"], ret: "text", kt: `fun ibStdTrim(t: String): String = t.trim()` },
  startsWith: { min: 2, max: 2, types: ["text", "text"], ret: "bool", kt: `fun ibStdStartsWith(t: String, x: String): Boolean = t.startsWith(x)` },
  endsWith: { min: 2, max: 2, types: ["text", "text"], ret: "bool", kt: `fun ibStdEndsWith(t: String, x: String): Boolean = t.endsWith(x)` },
  repeat: { min: 2, max: 2, types: ["text", "number"], ret: "text", kt: `
fun ibStdRepeat(t: String, n: Double): String {
    if (n != Math.rint(n) || n < 0) throw IbrionError("'repeat' needs a whole number of 0 or more")
    return t.repeat(n.toInt())
}` },
  replace: { min: 3, max: 3, types: ["text", "text", "text"], ret: "text", kt: `
fun ibStdReplace(t: String, from: String, to: String): String {
    if (from == "") throw IbrionError("'replace' needs some text to look for")
    return t.replace(from, to)
}` },
  split: { min: 2, max: 2, types: ["text", "text"], ret: "list", kt: `
fun ibStdSplit(t: String, sep: String): MutableList<Any?> =
    if (sep == "") ArrayList<Any?>(t.map { it.toString() }) else ArrayList<Any?>(t.split(sep))` },
  join:  { min: 1, max: 2, types: ["list", "text"], ret: "text", kt: `
fun ibStdJoin(list: MutableList<Any?>, sep: String? = null): String = list.joinToString(sep ?: ", ") { ibShow(it) }` },
  // ---- text, lists and maps
  contains: { min: 2, max: 2, types: ["any", "any"], ret: "bool", kt: `
fun ibStdContains(c: Any?, x: Any?): Boolean = when (c) {
    is String -> {
        if (x !is String) throw IbrionError("'contains' on text needs text to look for, got " + ibType(x))
        c.contains(x)
    }
    is List<*> -> c.any { ibEq(it, x) }
    is Map<*, *> -> x is String && c.containsKey(x)
    else -> throw IbrionError("'contains' needs text, a list or a map, got " + ibType(c))
}` },
  indexOf: { min: 2, max: 2, types: ["any", "any"], ret: "number", kt: `
fun ibStdIndexOf(c: Any?, x: Any?): Double {
    if (c is String) {
        if (x !is String) throw IbrionError("'indexOf' on text needs text to look for, got " + ibType(x))
        return c.indexOf(x).toDouble()
    }
    if (c is List<*>) {
        for (i in c.indices) if (ibEq(c[i], x)) return i.toDouble()
        return -1.0
    }
    throw IbrionError("'indexOf' needs text or a list, got " + ibType(c))
}` },
  slice: { min: 2, max: 3, types: ["any", "number", "number"], ret: "any", kt: `
fun ibStdSlice(c: Any?, from: Double, to: Double? = null): Any? {
    val len = when (c) {
        is String -> c.length
        is List<*> -> c.size
        else -> throw IbrionError("'slice' needs text or a list, got " + ibType(c))
    }
    fun rel(v: Double): Int {
        val t = if (v < 0) Math.ceil(v) else Math.floor(v)
        return (if (t < 0) Math.max(len + t, 0.0) else Math.min(t, len.toDouble())).toInt()
    }
    val s = rel(from)
    val e = if (to == null) len else rel(to)
    if (s >= e) return if (c is String) "" else ArrayList<Any?>()
    return if (c is String) c.substring(s, e) else ArrayList<Any?>((c as List<*>).subList(s, e))
}` },
  reverse: { min: 1, max: 1, types: ["any"], ret: "any", kt: `
fun ibStdReverse(c: Any?): Any? = when (c) {
    is String -> c.reversed()
    is List<*> -> ArrayList<Any?>(c.reversed())
    else -> throw IbrionError("'reverse' needs text or a list, got " + ibType(c))
}` },
  sort: { min: 1, max: 1, types: ["list"], ret: "list", kt: `
fun ibStdSort(list: MutableList<Any?>): MutableList<Any?> {
    val kinds = list.map { ibType(it) }.toSet()
    if (kinds.size > 1 || (kinds.size == 1 && kinds.first() != "number" && kinds.first() != "text")) throw IbrionError("'sort' needs a list of only numbers or only text")
    return ArrayList<Any?>(list.sortedWith { a, b -> ibCmp(a, b) })
}` },
  keys: { min: 1, max: 1, types: ["map"], ret: "list", kt: `fun ibStdKeys(m: MutableMap<String, Any?>): MutableList<Any?> = ArrayList<Any?>(m.keys)` },
  values: { min: 1, max: 1, types: ["map"], ret: "list", kt: `fun ibStdValues(m: MutableMap<String, Any?>): MutableList<Any?> = ArrayList<Any?>(m.values)` },
  // ---- doing something with every item (the second input is one of your functions)
  map: { min: 2, max: 2, types: ["list", "any"], ret: "list", kt: `
@Suppress("UNCHECKED_CAST")
fun ibStdMap(list: MutableList<Any?>, f: Any?): MutableList<Any?> {
    val g = f as? ((Any?) -> Any?) ?: throw IbrionError("'map' needs one of your functions as its second input")
    return ArrayList<Any?>(list.map { g(it) })
}` },
  filter: { min: 2, max: 2, types: ["list", "any"], ret: "list", kt: `
@Suppress("UNCHECKED_CAST")
fun ibStdFilter(list: MutableList<Any?>, f: Any?): MutableList<Any?> {
    val g = f as? ((Any?) -> Any?) ?: throw IbrionError("'filter' needs one of your functions as its second input")
    return ArrayList<Any?>(list.filter { ibTruthy(g(it)) })
}` },
  reduce: { min: 3, max: 3, types: ["list", "any", "any"], ret: "any", kt: `
@Suppress("UNCHECKED_CAST")
fun ibStdReduce(list: MutableList<Any?>, f: Any?, start: Any?): Any? {
    val g = f as? ((Any?, Any?) -> Any?) ?: throw IbrionError("'reduce' needs one of your functions as its second input")
    var acc = start
    for (x in list) acc = g(acc, x)
    return acc
}` },
  any: { min: 2, max: 2, types: ["list", "any"], ret: "bool", kt: `
@Suppress("UNCHECKED_CAST")
fun ibStdAny(list: MutableList<Any?>, f: Any?): Boolean {
    val g = f as? ((Any?) -> Any?) ?: throw IbrionError("'any' needs one of your functions as its second input")
    return list.any { ibTruthy(g(it)) }
}` },
  all: { min: 2, max: 2, types: ["list", "any"], ret: "bool", kt: `
@Suppress("UNCHECKED_CAST")
fun ibStdAll(list: MutableList<Any?>, f: Any?): Boolean {
    val g = f as? ((Any?) -> Any?) ?: throw IbrionError("'all' needs one of your functions as its second input")
    return list.all { ibTruthy(g(it)) }
}` },
  // ---- dates (a date is a number of milliseconds, like now() gives)
  date: { min: 3, max: 3, types: ["number", "number", "number"], ret: "number", kt: `
fun ibStdDate(y: Double, m: Double, d: Double): Double {
    val bad = IbrionError("'date' got a day that does not exist: " + ibShow(y) + "-" + ibShow(m) + "-" + ibShow(d))
    if (y != Math.rint(y) || m != Math.rint(m) || d != Math.rint(d)) throw bad
    val day = try { ${JT}.LocalDate.of(y.toInt(), m.toInt(), d.toInt()) } catch (e: Exception) { throw bad }
    return day.atStartOfDay(${JT}.ZoneId.systemDefault()).toInstant().toEpochMilli().toDouble()
}` },
  formatDate: { min: 1, max: 2, types: ["number", "text"], ret: "text", kt: `
fun ibStdFormatDate(ms: Double, pattern: String? = null): String {
    val dt = ${JT}.Instant.ofEpochMilli(ms.toLong()).atZone(${JT}.ZoneId.systemDefault())
    val months = listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
    val days = listOf("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")
    fun two(n: Int) = (if (n < 10) "0" else "") + n
    val parts = mapOf(
        "YYYY" to dt.year.toString(), "MMMM" to months[dt.monthValue - 1], "MMM" to months[dt.monthValue - 1].take(3),
        "MM" to two(dt.monthValue), "DD" to two(dt.dayOfMonth),
        "dddd" to days[dt.dayOfWeek.value % 7], "ddd" to days[dt.dayOfWeek.value % 7].take(3),
        "HH" to two(dt.hour), "mm" to two(dt.minute), "ss" to two(dt.second)
    )
    return Regex("YYYY|MMMM|MMM|MM|DD|dddd|ddd|HH|mm|ss").replace(pattern ?: "YYYY-MM-DD") { parts[it.value]!! }
}` },
  addDays: { min: 2, max: 2, types: ["number", "number"], ret: "number", kt: `
fun ibStdAddDays(ms: Double, n: Double): Double =
    ${JT}.Instant.ofEpochMilli(ms.toLong()).atZone(${JT}.ZoneId.systemDefault()).plusDays(n.toLong()).toInstant().toEpochMilli().toDouble()` },
  daysBetween: { min: 2, max: 2, types: ["number", "number"], ret: "number", kt: `fun ibStdDaysBetween(a: Double, b: Double): Double = Math.floor((b - a) / 86400000.0 + 0.5)` },
  // ---- anything, time, money
  type: { min: 1, max: 1, types: ["any"], ret: "text", kt: `fun ibStdType(x: Any?): String = ibType(x)` },
  now: { min: 0, max: 0, types: [], ret: "number", kt: `fun ibStdNow(): Double = System.currentTimeMillis().toDouble()` },
  today: { min: 0, max: 0, types: [], ret: "text", kt: `fun ibStdToday(): String = ${JT}.LocalDate.now().toString()` },
  time: { min: 0, max: 0, types: [], ret: "text", kt: `
fun ibStdTime(): String {
    val t = ${JT}.LocalTime.now()
    return (if (t.hour < 10) "0" else "") + t.hour + ":" + (if (t.minute < 10) "0" else "") + t.minute
}` },
  commas: { min: 1, max: 2, types: ["number", "number"], ret: "text", kt: `
fun ibStdCommas(x: Double, places: Double? = null): String {
    if (places != null && (places != Math.rint(places) || places < 0 || places > 10)) throw IbrionError("'commas' places must be a whole number from 0 to 10")
    val pattern = if (places == null) "#,##0.##" else if (places == 0.0) "#,##0" else "#,##0." + "0".repeat(places.toInt())
    val f = java.text.DecimalFormat(pattern, java.text.DecimalFormatSymbols(java.util.Locale.US))
    f.roundingMode = java.math.RoundingMode.HALF_UP
    return f.format(x)
}` },
};

// the helper name each function gets in Kotlin: ibStd + Name
const stdKtName = (n) => "ibStd" + n[0].toUpperCase() + n.slice(1);

module.exports = { STD_KT, stdKtName };
