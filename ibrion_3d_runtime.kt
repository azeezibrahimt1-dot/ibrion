// ---- scene3d: GPU 3D with SceneView (Filament) ----
class IbModel3d(val path: String, val x: Float, val y: Float, val z: Float, val yaw: Float)

fun ibF(v: Any?): Float = (v as? Number)?.toFloat() ?: 0f

@Composable
fun IbScene3d(modifier: Modifier, eye: FloatArray, at: FloatArray, sun: FloatArray, models: List<IbModel3d>) {
    val engine = rememberEngine()
    val modelLoader = rememberModelLoader(engine)
    val camera = rememberCameraNode(engine)
    SideEffect {
        camera.position = Position(eye[0], eye[1], eye[2])
        camera.lookAt(Position(at[0], at[1], at[2]))
    }
    val across = Math.toRadians(sun[0].toDouble())
    val up = Math.toRadians(sun[1].toDouble())
    androidx.compose.foundation.layout.Box(modifier) {
    SceneView(modifier = Modifier.matchParentSize(), engine = engine, modelLoader = modelLoader, cameraNode = camera, cameraManipulator = null, autoCenterContent = false) {
        LightNode(
            type = LightManager.Type.SUN,
            intensity = 100_000f,
            direction = Direction(
                -(kotlin.math.cos(up) * kotlin.math.sin(across)).toFloat(),
                -kotlin.math.sin(up).toFloat(),
                -(kotlin.math.cos(up) * kotlin.math.cos(across)).toFloat()
            )
        )
        models.forEachIndexed { i, m ->
            androidx.compose.runtime.key(i, m.path) {
                rememberModelInstance(modelLoader, m.path)?.let {
                    ModelNode(modelInstance = it, position = Position(m.x, m.y, m.z), rotation = Rotation(y = m.yaw))
                }
            }
        }
    }
    // touches stop here and go on to the screen's swipes, not into the 3D view
    androidx.compose.foundation.layout.Box(Modifier.matchParentSize().pointerInput(Unit) {})
    }
}
