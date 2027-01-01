class IbPart(val round: Boolean, val tint: String, val a: Float, val b: Float, val c: Float, val d: Float, val w: Float)
val ibModels = mapOf(
    "person" to listOf(IbPart(false, "#1E293B", 4.30f, 6.30f, 3.90f, 9.50f, 1.10f), IbPart(false, "#1E293B", 5.70f, 6.30f, 6.10f, 9.50f, 1.10f), IbPart(false, "#0F172A", 3.90f, 9.60f, 3.30f, 9.60f, 0.70f), IbPart(false, "#0F172A", 6.10f, 9.60f, 6.70f, 9.60f, 0.70f), IbPart(false, "d", 3.80f, 3.90f, 2.70f, 6.00f, 0.80f), IbPart(false, "d", 6.20f, 3.90f, 7.30f, 6.00f, 0.80f), IbPart(true, "#C68642", 2.70f, 6.20f, 0.45f, 0.00f, 0.00f), IbPart(true, "#C68642", 7.30f, 6.20f, 0.45f, 0.00f, 0.00f), IbPart(false, "", 5.00f, 4.20f, 5.00f, 6.00f, 2.70f), IbPart(false, "#C68642", 5.00f, 2.70f, 5.00f, 3.20f, 0.80f), IbPart(true, "#1F130A", 5.00f, 1.55f, 1.30f, 0.00f, 0.00f), IbPart(true, "#C68642", 5.00f, 1.85f, 1.15f, 0.00f, 0.00f)),
    "dog" to listOf(IbPart(false, "", 2.20f, 5.60f, 0.90f, 3.80f, 0.60f), IbPart(false, "d", 3.20f, 7.00f, 2.80f, 9.40f, 0.80f), IbPart(false, "d", 6.60f, 7.00f, 6.30f, 9.40f, 0.80f), IbPart(false, "", 3.20f, 6.30f, 6.40f, 6.30f, 2.60f), IbPart(false, "", 3.80f, 7.00f, 4.00f, 9.50f, 0.85f), IbPart(false, "", 7.00f, 7.00f, 7.30f, 9.50f, 0.85f), IbPart(false, "", 6.60f, 5.80f, 7.60f, 4.40f, 1.70f), IbPart(true, "", 7.80f, 3.90f, 1.35f, 0.00f, 0.00f), IbPart(false, "", 8.20f, 4.30f, 9.40f, 4.40f, 1.10f), IbPart(false, "d", 7.10f, 3.10f, 6.50f, 5.00f, 0.85f))
)

class IbBox(val x: Double, val z: Double, val w: Double, val h: Double, val d: Double, val y: Double, val tint: String)
val ibSolids = mapOf(
    "person" to listOf(IbBox(-0.17, 0.00, 0.22, 0.80, 0.24, 0.00, "#1E293B"), IbBox(0.17, 0.00, 0.22, 0.80, 0.24, 0.00, "#1E293B"), IbBox(0.00, 0.00, 0.62, 0.65, 0.34, 0.80, ""), IbBox(-0.42, 0.00, 0.17, 0.62, 0.20, 0.82, "d"), IbBox(0.42, 0.00, 0.17, 0.62, 0.20, 0.82, "d"), IbBox(0.00, 0.00, 0.36, 0.35, 0.34, 1.45, "#C68642")),
    "dog" to listOf(IbBox(-0.40, -0.15, 0.14, 0.45, 0.14, 0.00, "d"), IbBox(-0.40, 0.15, 0.14, 0.45, 0.14, 0.00, "d"), IbBox(0.35, -0.15, 0.14, 0.45, 0.14, 0.00, "d"), IbBox(0.35, 0.15, 0.14, 0.45, 0.14, 0.00, "d"), IbBox(0.00, 0.00, 1.05, 0.42, 0.46, 0.45, ""), IbBox(-0.60, 0.00, 0.14, 0.45, 0.12, 0.75, "d"), IbBox(0.62, 0.00, 0.42, 0.42, 0.40, 0.72, ""), IbBox(0.92, 0.00, 0.24, 0.20, 0.24, 0.74, "d"), IbBox(0.55, -0.17, 0.14, 0.20, 0.08, 1.14, "d"), IbBox(0.55, 0.17, 0.14, 0.20, 0.08, 1.14, "d"))
)

// shade a colour, then fade it into the haze (fog 0 to 1)
fun ibTone(rgb: Int, light: Double, fog: Double): androidx.compose.ui.graphics.Color {
    fun part(bits: Int, haze: Int) = (((rgb shr bits) and 255) * light * (1 - fog) + haze * fog).toInt().coerceIn(0, 255)
    return androidx.compose.ui.graphics.Color(part(16, 186), part(8, 230), part(0, 253))
}

fun androidx.compose.ui.graphics.drawscope.DrawScope.ibModel(name: String, left: Float, top: Float, size: Float, rgb: Int, fog: Double) {
    fun at(x: Float, y: Float) = androidx.compose.ui.geometry.Offset(left + x / 10f * size, top + y / 10f * size)
    ibModels[name]?.forEach { p ->
        val color = when (p.tint) {
            "" -> ibTone(rgb, 1.0, fog)
            "d" -> ibTone(rgb, 0.65, fog)
            else -> ibTone(p.tint.drop(1).toInt(16), 1.0, fog)
        }
        if (p.round) drawCircle(color, p.c / 10f * size, at(p.a, p.b))
        else drawLine(color, at(p.a, p.b), at(p.c, p.d), p.w / 10f * size, cap = androidx.compose.ui.graphics.StrokeCap.Round)
    }
}

// the camera glides to its new place instead of jumping
val ibCamTick = androidx.compose.runtime.mutableStateOf(0)
val ibCam = doubleArrayOf(0.0, 0.0, 0.0)
var ibCamTime = 0L

// ---- a walkable 3D world: blocks are [x, z, width, height, depth, "#color"] on flat ground ----
fun androidx.compose.ui.graphics.drawscope.DrawScope.ibWorld(blocks: Any?, cx: Double, toX: Double, toZ: Double, toTurn: Double, ox: Float, oy: Float, u: Float) {
    ibCamTick.value   // redraw when the camera is still moving
    val now = System.nanoTime()
    val ease = 1 - kotlin.math.exp(-minOf((now - ibCamTime) / 1e6, 50.0) / 70)
    ibCamTime = now
    if (kotlin.math.hypot(toX - ibCam[0], toZ - ibCam[1]) > 4) { ibCam[0] = toX; ibCam[1] = toZ; ibCam[2] = toTurn }
    ibCam[0] += (toX - ibCam[0]) * ease
    ibCam[1] += (toZ - ibCam[1]) * ease
    ibCam[2] += (toTurn - ibCam[2]) * ease
    if (kotlin.math.abs(toX - ibCam[0]) + kotlin.math.abs(toZ - ibCam[1]) + kotlin.math.abs(toTurn - ibCam[2]) / 30 > 0.01) ibCamTick.value = ibCamTick.value + 1
    val cx = ibCam[0]
    val cz = ibCam[1]
    val turn = ibCam[2]
    val eye = 2.0
    val t = Math.toRadians(turn)
    val c = kotlin.math.cos(t)
    val s = kotlin.math.sin(t)
    fun fill(points: List<Pair<Double, Double>>, color: androidx.compose.ui.graphics.Color) {
        val path = androidx.compose.ui.graphics.Path()
        points.forEachIndexed { i, p ->
            val x = ox + p.first.toFloat() * u
            val y = oy + p.second.toFloat() * u
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        drawPath(path, color = color)
    }
    for (i in 0..24) {
        val y = i * 2.0
        fill(listOf(0.0 to y, 100.0 to y, 100.0 to y + 2.3, 0.0 to y + 2.3), ibTone(0x3B82F6, 1.0, i / 25.0))
        fill(listOf(0.0 to 50 + y, 100.0 to 50 + y, 100.0 to 52.3 + y, 0.0 to 52.3 + y), ibTone(0x4D7C0F, 1 - i * 0.01, maxOf(0.0, 0.7 - i * 0.08)))
    }
    fun flat(corners: List<Pair<Double, Double>>, color: androidx.compose.ui.graphics.Color) {   // a shape lying on the ground
        val v = corners.map { val dx = it.first - cx; val dz = it.second - cz; (dx * c - dz * s) to (dx * s + dz * c) }
        val cut = mutableListOf<Pair<Double, Double>>()
        v.forEachIndexed { i, p ->
            val q = v[(i + 1) % v.size]
            if (p.second >= 0.2) cut.add(p)
            if ((p.second >= 0.2) != (q.second >= 0.2)) cut.add((p.first + (q.first - p.first) * (0.2 - p.second) / (q.second - p.second)) to 0.2)
        }
        if (cut.size > 2) fill(cut.map { (50 + it.first / it.second * 60) to (50 + eye / it.second * 60) }, color)
    }
    for (n in -6..6) {
        val gx = Math.round(cx / 4) * 4.0 + n * 4
        val gz = Math.round(cz / 4) * 4.0 + n * 4
        flat(listOf(gx to cz - 24, gx + 0.08 to cz - 24, gx + 0.08 to cz + 24, gx to cz + 24), ibTone(0x84CC16, 0.8, 0.2))
        flat(listOf(cx - 24 to gz, cx + 24 to gz, cx + 24 to gz + 0.08, cx - 24 to gz + 0.08), ibTone(0x84CC16, 0.8, 0.2))
    }
    fun num(b: List<*>, i: Int) = (b.getOrNull(i) as? Number)?.toDouble() ?: 0.0
    fun gap(b: List<*>) = kotlin.math.hypot(maxOf(kotlin.math.abs(num(b, 0) - cx) - num(b, 2) / 2, 0.0), maxOf(kotlin.math.abs(num(b, 1) - cz) - num(b, 4) / 2, 0.0))
    (blocks as? List<*> ?: return).filterIsInstance<List<*>>().forEach { b ->   // ground shadows
        flat((0..7).map { (num(b, 0) + 0.3 + kotlin.math.cos(it * Math.PI / 4) * num(b, 2) * 0.6) to (num(b, 1) - 0.2 + kotlin.math.sin(it * Math.PI / 4) * num(b, 4) * 0.6) }, ibTone(0x365314, 1.0, minOf(gap(b) / 60, 0.6)))
    }
    (blocks as? List<*> ?: return).filterIsInstance<List<*>>().sortedByDescending { gap(it) }.forEach { b ->
        val x0 = num(b, 0) - num(b, 2) / 2
        val x1 = num(b, 0) + num(b, 2) / 2
        val z0 = num(b, 1) - num(b, 4) / 2
        val z1 = num(b, 1) + num(b, 4) / 2
        val h = num(b, 3)
        val rgb = b.getOrNull(5)?.toString()?.removePrefix("#")?.toIntOrNull(16) ?: 0x94A3B8
        val fog = minOf(gap(b) / 50, 0.75)
        val model = b.getOrNull(6) as? String
        if (model != null) {   // a solid figure made of boxes, drawn far faces first
            val size = h / 1.8
            val faces = mutableListOf<Pair<Double, Pair<List<Triple<Double, Double, Double>>, androidx.compose.ui.graphics.Color>>>()
            ibSolids[model]?.forEach { q ->
                val ax = num(b, 0) + (q.x - q.w / 2) * size
                val bx = ax + q.w * size
                val az = num(b, 1) + (q.z - q.d / 2) * size
                val bz = az + q.d * size
                val lo = q.y * size
                val hi = lo + q.h * size
                val col = if (q.tint.startsWith("#")) q.tint.drop(1).toInt(16) else rgb
                val dim = if (q.tint == "d") 0.65 else 1.0
                fun add(seen: Boolean, light: Double, vararg pts: Triple<Double, Double, Double>) {
                    if (!seen) return
                    val v = pts.map { val dx = it.first - cx; val dz = it.third - cz; Triple(dx * c - dz * s, it.second, dx * s + dz * c) }
                    faces.add(v.sumOf { it.first * it.first + (it.second - eye) * (it.second - eye) + it.third * it.third } to (v to ibTone(col, light * dim, fog)))
                }
                add(cz < az, 0.9, Triple(ax, lo, az), Triple(bx, lo, az), Triple(bx, hi, az), Triple(ax, hi, az))
                add(cz > bz, 0.62, Triple(ax, lo, bz), Triple(bx, lo, bz), Triple(bx, hi, bz), Triple(ax, hi, bz))
                add(cx < ax, 0.75, Triple(ax, lo, az), Triple(ax, lo, bz), Triple(ax, hi, bz), Triple(ax, hi, az))
                add(cx > bx, 0.52, Triple(bx, lo, az), Triple(bx, lo, bz), Triple(bx, hi, bz), Triple(bx, hi, az))
                add(eye > hi, 1.0, Triple(ax, hi, az), Triple(bx, hi, az), Triple(bx, hi, bz), Triple(ax, hi, bz))
            }
            faces.sortedByDescending { it.first }.forEach { f ->
                val v = f.second.first
                if (v.all { it.third >= 0.2 }) fill(v.map { (50 + it.first / it.third * 60) to (50 + (eye - it.second) / it.third * 60) }, f.second.second)
            }
            return@forEach
        }
        val outline = b.getOrNull(6) as? List<*>
        if (outline != null) {   // a person or animal: a flat outline that always faces you
            val dx = num(b, 0) - cx
            val dz = num(b, 1) - cz
            val rx = dx * c - dz * s
            val rz = dx * s + dz * c
            if (rz >= 0.5) fill(outline.filterIsInstance<List<*>>().map { p -> (50 + (rx + (num(p, 0) / 10 - 0.5) * num(b, 2)) / rz * 60) to (50 + (eye - (1 - num(p, 1) / 10) * h) / rz * 60) }, androidx.compose.ui.graphics.Color(((rgb shr 16) and 255), ((rgb shr 8) and 255), (rgb and 255)))
            return@forEach
        }
        fun face(seen: Boolean, light: Double, vararg corners: Triple<Double, Double, Double>) {
            if (!seen) return
            val v = corners.map { val dx = it.first - cx; val dz = it.third - cz; Triple(dx * c - dz * s, it.second, dx * s + dz * c) }
            val cut = mutableListOf<Triple<Double, Double, Double>>()
            v.forEachIndexed { i, p ->
                val q = v[(i + 1) % v.size]
                if (p.third >= 0.2) cut.add(p)
                if ((p.third >= 0.2) != (q.third >= 0.2)) {
                    val k = (0.2 - p.third) / (q.third - p.third)
                    cut.add(Triple(p.first + (q.first - p.first) * k, p.second + (q.second - p.second) * k, 0.2))
                }
            }
            if (cut.size < 3) return
            fill(cut.map { (50 + it.first / it.third * 60) to (50 + (eye - it.second) / it.third * 60) }, ibTone(rgb, light, fog))
        }
        fun windows(seen: Boolean, light: Double, ax: Double, az: Double, bx: Double, bz: Double) {
            if (!seen || h < 2.5) return
            val cols = maxOf(1, kotlin.math.hypot(bx - ax, bz - az).toInt())
            var y = 1.0
            while (y + 0.8 < h) {
                for (i in 0 until cols) {
                    val a = (i + 0.25) / cols
                    val e = (i + 0.75) / cols
                    val pts = listOf(a to y, e to y, e to y + 0.8, a to y + 0.8).map { q ->
                        val dx = ax + (bx - ax) * q.first - cx
                        val dz = az + (bz - az) * q.first - cz
                        Triple(dx * c - dz * s, q.second, dx * s + dz * c)
                    }
                    if (pts.all { it.third >= 0.2 }) fill(pts.map { (50 + it.first / it.third * 60) to (50 + (eye - it.second) / it.third * 60) }, ibTone(0x1E3A8A, light + 0.15, fog))
                }
                y += 1.4
            }
        }
        face(cz < z0, 0.9, Triple(x0, 0.0, z0), Triple(x1, 0.0, z0), Triple(x1, h, z0), Triple(x0, h, z0))
        windows(cz < z0, 0.9, x0, z0, x1, z0)
        face(cz > z1, 0.6, Triple(x0, 0.0, z1), Triple(x1, 0.0, z1), Triple(x1, h, z1), Triple(x0, h, z1))
        windows(cz > z1, 0.6, x0, z1, x1, z1)
        face(cx < x0, 0.7, Triple(x0, 0.0, z0), Triple(x0, 0.0, z1), Triple(x0, h, z1), Triple(x0, h, z0))
        windows(cx < x0, 0.7, x0, z0, x0, z1)
        face(cx > x1, 0.5, Triple(x1, 0.0, z0), Triple(x1, 0.0, z1), Triple(x1, h, z1), Triple(x1, h, z0))
        windows(cx > x1, 0.5, x1, z0, x1, z1)
        face(eye > h, 1.0, Triple(x0, h, z0), Triple(x1, h, z0), Triple(x1, h, z1), Triple(x0, h, z1))
    }
}

// your own outline: points from 0 to 10, placed with its middle at x, y
fun androidx.compose.ui.graphics.drawscope.DrawScope.ibFigure(outline: Any?, x: Double, y: Double, size: Double, ox: Float, oy: Float, u: Float, color: androidx.compose.ui.graphics.Color) {
    if (outline is String) {
        val rgb = ((color.red * 255).toInt() shl 16) or ((color.green * 255).toInt() shl 8) or (color.blue * 255).toInt()
        ibModel(outline, ox + (x - size / 2).toFloat() * u, oy + (y - size / 2).toFloat() * u, size.toFloat() * u, rgb, 0.0)
        return
    }
    val path = androidx.compose.ui.graphics.Path()
    (outline as? List<*> ?: return).filterIsInstance<List<*>>().forEachIndexed { i, p ->
        val px = ox + (x + (((p.getOrNull(0) as? Number)?.toDouble() ?: 0.0) / 10 - 0.5) * size).toFloat() * u
        val py = oy + (y + (((p.getOrNull(1) as? Number)?.toDouble() ?: 0.0) / 10 - 0.5) * size).toFloat() * u
        if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
    }
    path.close()
    drawPath(path, color = color)
}
