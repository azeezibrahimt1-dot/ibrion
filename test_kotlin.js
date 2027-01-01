// ============================================================
// IBRION M6 — KOTLIN OUTPUT TESTS (differential)
// Each program runs two ways: in the Ibrion interpreter, and as real
// Kotlin compiled by kotlinc. The two outputs must match exactly.
//
// Run:  node test_kotlin.js            (needs kotlinc + java on PATH, or KOTLINC=/path/to/kotlinc)
// Screens are type-checked against small Compose stubs (no Android SDK needed).
// ============================================================
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
let engine;
try { engine = require("./ibrion.js"); } catch (e) { engine = require("./boxlang.js"); }
const { tokenize, parse, typecheck, run } = engine;
const { compileToKotlin } = require("./ibrion_kotlin.js");

const WORK = path.join(process.env.TMPDIR || "/tmp", "ibrion_kt_tests");
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const logicTests = {
  "Abdul snippet + comma range": `
name = "Abdul"
print "Hello, {name}!"
for i in 1, 5 {
  print i * i
}`,
  "Fixed value and VAT": `
!vat = 5
price = 2000
print "VAT: {price * vat / 100}"`,
  "Typed function": `
fn total(p: number, q: number) -> number {
  return p * q
}
print total(1500, 3)`,
  "Lists, maps, backward range": `
items = [
  "soap",
  "bag",
  "pen"
]
items.add("book")
print items.length
print items[0]
prices = {
  soap: 1500,
  bag: 4000
}
print prices.soap
for i in 3 to 1 {
  print i
}`,
  "Escapes, nested braces, !=": `
!fixedVal = 10
if fixedVal!=5 {
  msg = "Line1\\nLine2: { { a: 42 }.a }"
  print msg
}`,
  "if / elif / else + while": `
score = 72
if score >= 80 {
  print "Great"
} elif score >= 70 {
  print "Pass"
} else {
  print "Try again"
}
count = 3
while count > 0 {
  print count
  count = count - 1
}`,
  "for..in over list and text": `
for n in [1, 2, 3] {
  print n * 2
}
for ch in "abc" {
  print ch
}`,
  "Recursion (untyped params)": `
fn fact(n) {
  if n <= 1 {
    return 1
  }
  return n * fact(n - 1)
}
print fact(5)
print "fact: {fact(6)}"`,
  "Text + number, decimals, none": `
x = 2.5
print "x is " + x
print 1 / 4
print [1, "two", 3.5]
print { a: 1, b: "hi" }
print 0.1 + 0.2
y = none
print y`,
  "Logic and equality by value": `
a = [1, 2]
b = [1, 2]
print a == b
print 1 < 2 and not (2 < 1)
print "ab" == "ab"
print 3 != 4`,
};

// ---------- tiny Compose stubs, so generated screens can be type-checked ----------
const STUBS = {
  "StubsPath.kt": `
package androidx.compose.ui.graphics
class Path { fun moveTo(x: Float, y: Float) {}; fun lineTo(x: Float, y: Float) {}; fun close() {} }
`,
  "StubsNearby.kt": `
package com.google.android.gms.nearby
import com.google.android.gms.nearby.connection.ConnectionsClient
object Nearby { fun getConnectionsClient(c: android.content.Context) = ConnectionsClient() }
`,
  "StubsNearbyConnection.kt": `
package com.google.android.gms.nearby.connection
class Task { fun addOnFailureListener(f: (Exception) -> Unit) = this }
class Strategy { companion object { val P2P_CLUSTER = Strategy() } }
class Opts
class AdvertisingOptions { class Builder { fun setStrategy(s: Strategy) = this; fun build() = Opts() } }
class DiscoveryOptions { class Builder { fun setStrategy(s: Strategy) = this; fun build() = Opts() } }
class Payload { fun asBytes(): ByteArray? = null; companion object { fun fromBytes(b: ByteArray) = Payload() } }
class PayloadTransferUpdate
class ConnectionInfo
class Status { val isSuccess = true }
class ConnectionResolution { val status = Status() }
class DiscoveredEndpointInfo { val endpointName = "" }
abstract class PayloadCallback { abstract fun onPayloadReceived(id: String, payload: Payload); abstract fun onPayloadTransferUpdate(id: String, update: PayloadTransferUpdate) }
abstract class ConnectionLifecycleCallback { abstract fun onConnectionInitiated(id: String, info: ConnectionInfo); abstract fun onConnectionResult(id: String, result: ConnectionResolution); abstract fun onDisconnected(id: String) }
abstract class EndpointDiscoveryCallback { abstract fun onEndpointFound(id: String, info: DiscoveredEndpointInfo); abstract fun onEndpointLost(id: String) }
class ConnectionsClient {
    fun startAdvertising(n: String, s: String, c: ConnectionLifecycleCallback, o: Opts) = Task()
    fun startDiscovery(s: String, c: EndpointDiscoveryCallback, o: Opts) = Task()
    fun requestConnection(n: String, id: String, c: ConnectionLifecycleCallback) = Task()
    fun acceptConnection(id: String, c: PayloadCallback) = Task()
    fun sendPayload(ids: List<String>, p: Payload) = Task()
    fun stopAllEndpoints() {}; fun stopAdvertising() {}; fun stopDiscovery() {}
}
`,
  "StubsFirebase.kt": `
package com.google.firebase.messaging
class TokenTask { fun addOnSuccessListener(f: (String) -> Unit) {} }
class FirebaseMessaging { val token = TokenTask(); companion object { fun getInstance() = FirebaseMessaging() } }
`,
  "StubsWebRtc.kt": `
package org.webrtc
import android.content.Context
interface EglBase { interface Context; val eglBaseContext: Context
    companion object { fun create(): EglBase = object : EglBase { override val eglBaseContext = object : Context {} } } }
class MediaConstraints
open class MediaStreamTrack { fun dispose() {} }
class AudioTrack : MediaStreamTrack()
class VideoTrack : MediaStreamTrack() { fun addSink(s: VideoSink) {}; fun removeSink(s: VideoSink) {} }
interface VideoSink
class AudioSource { fun dispose() {} }
interface CapturerObserver
class VideoSource { val capturerObserver = object : CapturerObserver {}; fun dispose() {} }
class SurfaceTextureHelper { fun dispose() {}; companion object { fun create(n: String, c: EglBase.Context) = SurfaceTextureHelper() } }
class CameraVideoCapturer { fun initialize(h: SurfaceTextureHelper, c: Context, o: CapturerObserver) {}; fun startCapture(w: Int, h: Int, f: Int) {}; fun stopCapture() {}; fun dispose() {} }
class Camera2Enumerator(c: Context) { val deviceNames = arrayOf("0"); fun isFrontFacing(n: String) = true
    fun createCapturer(n: String, h: Any?) = CameraVideoCapturer() }
class MediaStream
class DataChannel
class RtpReceiver { fun track(): MediaStreamTrack? = null }
class RtpSender
class IceCandidate(val sdpMid: String, val sdpMLineIndex: Int, val sdp: String)
class SessionDescription(val type: Type, val description: String) {
    enum class Type { OFFER, ANSWER; fun canonicalForm() = name.lowercase()
        companion object { fun fromCanonicalForm(s: String) = valueOf(s.uppercase()) } } }
interface SdpObserver { fun onCreateSuccess(d: SessionDescription); fun onSetSuccess(); fun onCreateFailure(e: String); fun onSetFailure(e: String) }
class PeerConnection {
    enum class SignalingState { STABLE }
    enum class IceConnectionState { NEW }
    enum class IceGatheringState { NEW }
    enum class PeerConnectionState { CONNECTED, FAILED }
    class IceServer { class Builder { fun createIceServer() = IceServer() }; companion object { fun builder(u: String) = Builder() } }
    class RTCConfiguration(s: List<IceServer>)
    interface Observer {
        fun onSignalingChange(newState: SignalingState); fun onIceConnectionChange(newState: IceConnectionState)
        fun onConnectionChange(newState: PeerConnectionState) {}
        fun onIceConnectionReceivingChange(receiving: Boolean); fun onIceGatheringChange(newState: IceGatheringState)
        fun onIceCandidate(candidate: IceCandidate); fun onIceCandidatesRemoved(candidates: Array<IceCandidate>)
        fun onAddStream(stream: MediaStream); fun onRemoveStream(stream: MediaStream); fun onDataChannel(dataChannel: DataChannel)
        fun onRenegotiationNeeded(); fun onAddTrack(receiver: RtpReceiver, mediaStreams: Array<MediaStream>) {}
    }
    fun createOffer(o: SdpObserver, c: MediaConstraints) {}
    fun createAnswer(o: SdpObserver, c: MediaConstraints) {}
    fun setLocalDescription(o: SdpObserver, d: SessionDescription) {}
    fun setRemoteDescription(o: SdpObserver, d: SessionDescription) {}
    fun addIceCandidate(c: IceCandidate): Boolean = true
    fun addTrack(t: MediaStreamTrack, ids: List<String>) = RtpSender()
    fun dispose() {}
}
class DefaultVideoEncoderFactory(c: EglBase.Context, a: Boolean, b: Boolean)
class DefaultVideoDecoderFactory(c: EglBase.Context)
class PeerConnectionFactory {
    class InitializationOptions { class Builder { fun createInitializationOptions() = InitializationOptions() }
        companion object { fun builder(c: Context) = Builder() } }
    class Builder { fun setVideoEncoderFactory(f: DefaultVideoEncoderFactory) = this; fun setVideoDecoderFactory(f: DefaultVideoDecoderFactory) = this; fun createPeerConnectionFactory() = PeerConnectionFactory() }
    companion object { fun initialize(o: InitializationOptions) {}; fun builder() = Builder() }
    fun createAudioSource(c: MediaConstraints) = AudioSource()
    fun createAudioTrack(id: String, s: AudioSource) = AudioTrack()
    fun createVideoSource(screencast: Boolean) = VideoSource()
    fun createVideoTrack(id: String, s: VideoSource) = VideoTrack()
    fun createPeerConnection(c: PeerConnection.RTCConfiguration, o: PeerConnection.Observer): PeerConnection? = PeerConnection()
}
class SurfaceViewRenderer(c: Context) : VideoSink { fun init(e: EglBase.Context, r: Any?) {}; fun setZOrderMediaOverlay(b: Boolean) {}; fun setMirror(b: Boolean) {}; fun release() {} }
`,
  "StubsContacts.kt": `
package android.provider
object ContactsContract { object CommonDataKinds { object Phone {
    val CONTENT_URI = android.net.Uri()
    const val DISPLAY_NAME = "display_name"
    const val NUMBER = "data1"
} } }
`,
  "StubsPager.kt": `
package androidx.compose.foundation.pager
import androidx.compose.runtime.Composable
class PagerState { val settledPage = 0 }
@Composable fun rememberPagerState(pageCount: () -> Int): PagerState = PagerState()
@Composable fun VerticalPager(state: PagerState, modifier: androidx.compose.ui.Modifier, pageContent: @Composable (Int) -> Unit) {}
`,
  "StubsMedia.kt": `
package android.media
class MediaRecorder {
    object AudioSource { const val MIC = 1 }
    object OutputFormat { const val MPEG_4 = 2 }
    object AudioEncoder { const val AAC = 3 }
    fun setAudioSource(x: Int) {}
    fun setOutputFormat(x: Int) {}
    fun setAudioEncoder(x: Int) {}
    fun setOutputFile(path: String) {}
    fun prepare() {}
    fun start() {}
    fun stop() {}
    fun release() {}
}
`,
  "StubsOk.kt": `
package okhttp3
class Response
class Request { class Builder { fun url(u: String) = this; fun build() = Request() } }
interface WebSocket { fun send(text: String): Boolean; fun close(code: Int, reason: String?): Boolean }
abstract class WebSocketListener {
    open fun onOpen(webSocket: WebSocket, response: Response) {}
    open fun onMessage(webSocket: WebSocket, text: String) {}
    open fun onClosing(webSocket: WebSocket, code: Int, reason: String) {}
    open fun onClosed(webSocket: WebSocket, code: Int, reason: String) {}
    open fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {}
}
class OkHttpClient {
    class Builder { fun pingInterval(n: Long, unit: java.util.concurrent.TimeUnit) = this; fun build() = OkHttpClient() }
    fun newWebSocket(request: Request, listener: WebSocketListener): WebSocket? = null
}
`,
  "StubsDisposable.kt": `
package androidx.compose.runtime
class DisposableHandle2
class DisposableScope { fun onDispose(f: () -> Unit): DisposableHandle2 = DisposableHandle2() }
@Composable fun DisposableEffect(key: Any?, effect: DisposableScope.() -> DisposableHandle2) {}
`,
  "StubsVideo1.kt": `
package androidx.compose.ui.viewinterop
import androidx.compose.runtime.Composable
@Composable fun <T> AndroidView(modifier: androidx.compose.ui.Modifier, factory: (android.content.Context) -> T, update: (T) -> Unit = {}, onRelease: (T) -> Unit = {}) {}
`,
  "StubsVideo2.kt": `
package android.widget
class MediaController(c: android.content.Context) { fun setAnchorView(v: VideoView) {} }
class VideoView(c: android.content.Context) {
    var tag: Any? = null
    fun setMediaController(m: MediaController) {}
    fun setOnPreparedListener(f: (android.media.MediaPlayerStub) -> Unit) {}
    fun setVideoURI(u: android.net.Uri) {}
    fun start() {}
    fun seekTo(ms: Int) {}
    fun pause() {}
}
`,
  "StubsVideo3.kt": `
package android.media
class MediaPlayerStub { var isLooping = false }
`,
  "StubsVideo4.kt": `
package androidx.compose.foundation
fun androidx.compose.ui.Modifier.horizontalScroll(s: Any): androidx.compose.ui.Modifier = this
fun androidx.compose.ui.Modifier.clickable(onClick: () -> Unit): androidx.compose.ui.Modifier = this
`,
  "StubsNU.kt": `
package android.net
class Uri { companion object { fun parse(s: String): Uri = Uri() } }
`,
  "StubsFP.kt": `
package androidx.core.content
object FileProvider { fun getUriForFile(c: android.content.Context, a: String, f: java.io.File): android.net.Uri = android.net.Uri() }
`,
  "StubsFR.kt": `
package androidx.compose.runtime
suspend fun <T> withFrameNanos(onFrame: (Long) -> T): T = onFrame(0L)
`,
  "StubsSM.kt": `
package androidx.compose.runtime
fun <K, V> mutableStateMapOf() = mutableMapOf<K, V>()
@Composable fun <T> key(vararg keys: Any?, block: @Composable () -> T): T = block()
`,
  "StubsAM.kt": `
package android.content.res
class AssetManager { fun open(name: String): java.io.InputStream = java.io.ByteArrayInputStream(ByteArray(0)) }
`,
  "StubsSP.kt": `
package androidx.compose.ui.unit
class IntOffset(val x: Int, val y: Int)
class IntSize(val width: Int, val height: Int)
`,
  "StubsMM.kt": `
package kotlinx.coroutines
object Dispatchers { val IO = 0 }
suspend fun <T> withContext(context: Int, block: suspend () -> T): T = block()
`,
  "StubsMA.kt": `
package androidx.compose.animation.core
object LinearEasing
enum class RepeatMode { Restart, Reverse }
class Spec
fun tween(durationMillis: Int = 300, easing: Any = LinearEasing) = Spec()
fun infiniteRepeatable(animation: Spec, repeatMode: RepeatMode = RepeatMode.Restart) = Spec()
class Animatable(var value: Float) { suspend fun animateTo(t: Float, s: Spec) { value = t } }
class InfiniteTransition
fun rememberInfiniteTransition(label: String = "") = InfiniteTransition()
fun InfiniteTransition.animateFloat(a: Float, b: Float, s: Spec, label: String = "") = androidx.compose.runtime.MutableState(a)
`,
  "StubsMB.kt": `
package androidx.compose.ui
fun Modifier.composed(f: Modifier.() -> Modifier): Modifier = f()
`,
  "StubsMC.kt": `
package androidx.compose.ui.geometry
class Offset(val x: Float, val y: Float)
class Size(val width: Float, val height: Float)
`,
  "StubsMD.kt": `
package androidx.compose.ui.graphics
import androidx.compose.ui.Modifier
class Layer { var alpha = 1f; var translationX = 0f; var translationY = 0f; var rotationZ = 0f; var scaleX = 1f; var scaleY = 1f; val size = androidx.compose.ui.geometry.Size(1f, 1f); fun androidx.compose.ui.unit.Dp.toPx() = 1f }
fun Modifier.graphicsLayer(f: Layer.() -> Unit): Modifier = this
class ImageBitmap { val width = 1; val height = 1 }
fun android.graphics.Bitmap.asImageBitmap() = ImageBitmap()
class NativeCanvas { fun drawText(t: String, x: Float, y: Float, p: android.graphics.Paint) {} }
class DrawCanvas
val DrawCanvas.nativeCanvas: NativeCanvas get() = NativeCanvas()
fun Color.toArgb(): Int = 0
`,
  "StubsME.kt": `
package androidx.compose.ui.graphics.drawscope
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
class Context2 { val canvas = DrawCanvas() }
class DrawScope {
    fun drawImage(image: ImageBitmap, dstOffset: androidx.compose.ui.unit.IntOffset, dstSize: androidx.compose.ui.unit.IntSize) {}
    val size = Size(1f, 1f); val drawContext = Context2()
    fun drawImage(image: ImageBitmap, srcOffset: androidx.compose.ui.unit.IntOffset, srcSize: androidx.compose.ui.unit.IntSize, dstOffset: androidx.compose.ui.unit.IntOffset, dstSize: androidx.compose.ui.unit.IntSize) {}
    fun drawCircle(color: Color, radius: Float, center: Offset) {}
    fun drawRect(color: Color, topLeft: Offset, size: Size) {}
    fun drawPath(path: androidx.compose.ui.graphics.Path, color: androidx.compose.ui.graphics.Color) {}
    fun drawLine(color: Color, start: Offset, end: Offset, strokeWidth: Float) {}
}
fun DrawScope.rotate(degrees: Float, pivot: Offset, block: DrawScope.() -> Unit) {}
`,
  "StubsMF.kt": `
package androidx.compose.foundation
@androidx.compose.runtime.Composable fun Canvas(modifier: androidx.compose.ui.Modifier, onDraw: androidx.compose.ui.graphics.drawscope.DrawScope.() -> Unit) {}
`,
  "StubsMG.kt": `
package androidx.compose.foundation.layout
fun androidx.compose.ui.Modifier.aspectRatio(r: Float): androidx.compose.ui.Modifier = this
fun androidx.compose.ui.Modifier.fillMaxSize(): androidx.compose.ui.Modifier = this
`,
  "StubsMH.kt": `
package androidx.compose.ui.draw
fun androidx.compose.ui.Modifier.clipToBounds(): androidx.compose.ui.Modifier = this
`,
  "StubsMI.kt": `
package androidx.compose.ui.input.pointer
class Change { val id = 1L; val pressed = false; val position = androidx.compose.ui.geometry.Offset(0f, 0f); fun consume() {} }
class PointerEvent { val changes: List<Change> = listOf() }
class AwaitScope { val size = androidx.compose.ui.unit.IntSize(1, 1); suspend fun awaitPointerEvent(): PointerEvent = PointerEvent() }
class PointerScope { fun androidx.compose.ui.unit.Dp.toPx() = 1f }
fun androidx.compose.ui.Modifier.pointerInput(key: Any?, block: suspend PointerScope.() -> Unit): androidx.compose.ui.Modifier = this
`,
  "StubsMJ.kt": `
package androidx.compose.foundation.gestures
suspend fun androidx.compose.ui.input.pointer.PointerScope.awaitEachGesture(block: suspend androidx.compose.ui.input.pointer.AwaitScope.() -> Unit) {}
suspend fun androidx.compose.ui.input.pointer.AwaitScope.awaitFirstDown(): androidx.compose.ui.input.pointer.Change = androidx.compose.ui.input.pointer.Change()
suspend fun androidx.compose.ui.input.pointer.PointerScope.detectHorizontalDragGestures(onDragStart: (androidx.compose.ui.geometry.Offset) -> Unit = {}, onDragEnd: () -> Unit = {}, onDrag: (androidx.compose.ui.input.pointer.Change, Float) -> Unit) {}
suspend fun androidx.compose.ui.input.pointer.PointerScope.detectDragGestures(onDragStart: (androidx.compose.ui.geometry.Offset) -> Unit = {}, onDragEnd: () -> Unit = {}, onDrag: (androidx.compose.ui.input.pointer.Change, androidx.compose.ui.geometry.Offset) -> Unit) {}
`,
  "StubsMK.kt": `
package android.graphics
object BitmapFactory {
    fun decodeStream(i: java.io.InputStream): Bitmap? = null
    class Options { var inJustDecodeBounds = false; var inSampleSize = 1; var outWidth = 0; var outHeight = 0 }
    fun decodeFile(p: String, o: Options): Bitmap? = null
}
object ImageDecoder {
    class Source
    class Size { val width = 1; val height = 1 }
    class Info { val size = Size() }
    class Decoder { var allocator = 0; fun setTargetSampleSize(n: Int) {} }
    const val ALLOCATOR_SOFTWARE = 1
    fun createSource(f: java.io.File) = Source()
    fun decodeBitmap(s: Source, l: (Decoder, Info, Source) -> Unit): Bitmap = throw RuntimeException()
}
class Typeface { companion object { fun createFromFile(f: java.io.File) = Typeface() } }
class Paint { var color = 0; var textSize = 0f; var textAlign = Align.LEFT; var isAntiAlias = false; enum class Align { LEFT, CENTER } }
`,
  "StubsML.kt": `
package android.media
class MediaPlayer { fun pause() {}; fun seekTo(ms: Int) {}; fun reset() {}; fun setDataSource(s: String) {}; fun setOnPreparedListener(f: (MediaPlayer) -> Unit) {}; fun setOnCompletionListener(f: (MediaPlayer) -> Unit) {}; fun prepareAsync() {}; fun start() {}; fun release() {} }
class AudioManager { var mode = 0; var isSpeakerphoneOn = false; companion object { const val STREAM_MUSIC = 3; const val MODE_IN_COMMUNICATION = 3 } }
object AudioFormat { const val CHANNEL_OUT_MONO = 4; const val ENCODING_PCM_16BIT = 2 }
class AudioTrack(a: Int, b: Int, c: Int, d: Int, e: Int, f: Int) { fun write(d: ShortArray, o: Int, n: Int) = n; fun play() {}; fun release() {}; companion object { const val MODE_STATIC = 0 } }
`,
  "StubsA.kt": `
package android.os
class Bundle
class Build { class VERSION { companion object { const val SDK_INT = 34 } } }
`,
  "StubsO.kt": `
package androidx.activity.result
class ActivityResultLauncher<I> { fun launch(input: I) {} }
class PickVisualMediaRequest(type: Any)
`,
  "StubsP.kt": `
package androidx.activity.result.contract
abstract class ActivityResultContract<I, O>
object ActivityResultContracts {
    class TakePicturePreview : ActivityResultContract<Void?, android.graphics.Bitmap?>()
    class TakePicture : ActivityResultContract<android.net.Uri, Boolean>()
    class CaptureVideo : ActivityResultContract<android.net.Uri, Boolean>()
    class RequestPermission : ActivityResultContract<String, Boolean>()
    class PickVisualMedia : ActivityResultContract<androidx.activity.result.PickVisualMediaRequest, android.net.Uri?>() {
        object ImageOnly
    }
}
`,
  "StubsQ.kt": `
package android.graphics
class Bitmap {
    enum class CompressFormat { JPEG, PNG }
    fun compress(f: CompressFormat, q: Int, out: java.io.OutputStream): Boolean = true
}
`,
  "StubsR.kt": `
package android.util
object Base64 {
    const val NO_WRAP = 2
    const val DEFAULT = 0
    fun decode(s: String, flags: Int): ByteArray = java.util.Base64.getMimeDecoder().decode(s)
    fun encodeToString(b: ByteArray, flags: Int): String = java.util.Base64.getEncoder().encodeToString(b)
}
`,
  "StubsS.kt": `
package android.content.pm
object PackageManager { const val PERMISSION_GRANTED = 0 }
`,
  "StubsT.kt": `
package android.location
class Location { val latitude = 1.5; val longitude = 2.5 }
interface LocationListener { fun onLocationChanged(location: Location); fun onStatusChanged(p: String?, status: Int, extras: android.os.Bundle?); fun onProviderEnabled(p: String); fun onProviderDisabled(p: String) }
class LocationManager {
    companion object { const val GPS_PROVIDER = "gps"; const val NETWORK_PROVIDER = "network" }
    fun getLastKnownLocation(p: String): Location? = Location()
    fun isProviderEnabled(p: String) = true
    fun removeUpdates(l: LocationListener) {}
    fun requestSingleUpdate(p: String, l: LocationListener, looper: android.os.Looper) { l.onLocationChanged(Location()) }
}
`,
  "StubsU.kt": `
package android.os
class Looper { companion object { fun getMainLooper(): Looper = Looper() } }
class Handler(l: Looper) { fun post(r: () -> Unit): Boolean { r(); return true }; fun postDelayed(r: () -> Unit, ms: Long): Boolean = true; fun postDelayed(r: java.lang.Runnable, ms: Long): Boolean = true; fun removeCallbacks(r: java.lang.Runnable) {} }
`,
  "StubsL.kt": `
package android
object R { object drawable { const val ic_dialog_info = 1 } }
`,
  "StubsM.kt": `
package android.widget
class Toast {
    companion object {
        const val LENGTH_SHORT = 0
        const val LENGTH_LONG = 1
        fun makeText(c: android.content.Context, t: CharSequence, d: Int): Toast = Toast()
    }
    fun show() {}
}
`,
  "StubsN.kt": `
package android.app
class NotificationChannel(val id: String, val name: CharSequence, val importance: Int)
class Notification {
    class Builder {
        constructor(c: android.content.Context)
        constructor(c: android.content.Context, channel: String)
        fun setContentTitle(t: CharSequence): Builder = this
        fun setSmallIcon(i: Int): Builder = this
        fun build(): Notification = Notification()
    }
}
class NotificationManager {
    companion object { const val IMPORTANCE_DEFAULT = 3 }
    fun createNotificationChannel(c: NotificationChannel) {}
    fun notify(id: Int, n: Notification) {}
}
`,
  "StubsB.kt": `
package androidx.activity
open class ComponentActivity : android.content.Context() {
    val packageName = "p"
    val isChangingConfigurations = false
    open fun onStop() {}
    open fun onCreate(savedInstanceState: android.os.Bundle?) {}
    fun requestPermissions(p: Array<String>, code: Int) {}
    fun <I, O> registerForActivityResult(c: androidx.activity.result.contract.ActivityResultContract<I, O>, cb: (O) -> Unit): androidx.activity.result.ActivityResultLauncher<I> = androidx.activity.result.ActivityResultLauncher()
}
`,
  "StubsC.kt": `
package androidx.activity.compose
import androidx.compose.runtime.Composable
fun androidx.activity.ComponentActivity.setContent(content: @Composable () -> Unit) {}
@Composable fun BackHandler(enabled: Boolean = true, onBack: () -> Unit) {}
`,
  "StubsD.kt": `
package androidx.compose.runtime
import kotlin.reflect.KProperty
@Target(AnnotationTarget.FUNCTION, AnnotationTarget.TYPE, AnnotationTarget.TYPE_PARAMETER)
annotation class Composable
class MutableState<T>(var value: T)
fun <T> mutableStateOf(v: T) = MutableState(v)
fun <T> rememberUpdatedState(v: T) = MutableState(v)
fun <T> mutableStateListOf(): MutableList<T> = ArrayList()
fun <T> remember(calc: () -> T): T = calc()
fun <T> remember(key: Any?, calc: () -> T): T = calc()
class ProvidedValue
class ProvidableCompositionLocal<T>(val current: T) { infix fun provides(v: T) = ProvidedValue() }
fun <T> compositionLocalOf(make: () -> T): ProvidableCompositionLocal<T> = ProvidableCompositionLocal(make())
@Composable fun CompositionLocalProvider(value: ProvidedValue, content: @Composable () -> Unit) {}
operator fun <T> MutableState<T>.getValue(thisObj: Any?, p: KProperty<*>): T = value
operator fun <T> MutableState<T>.setValue(thisObj: Any?, p: KProperty<*>, v: T) { value = v }
`,
  "StubsE.kt": `
package androidx.compose.ui
interface Modifier { companion object : Modifier }
object Alignment {
    object Center
    interface Horizontal
    interface Vertical
    val CenterVertically: Vertical = object : Vertical {}
    val Start: Horizontal = object : Horizontal {}
    val CenterHorizontally: Horizontal = object : Horizontal {}
    val End: Horizontal = object : Horizontal {}
}
`,
  "StubsMore.kt": `
package androidx.compose.material3
import androidx.compose.runtime.Composable
class ColorScheme
fun darkColorScheme() = ColorScheme()
fun lightColorScheme() = ColorScheme()
@Composable fun Checkbox(checked: Boolean, onCheckedChange: (Boolean) -> Unit) {}
@Composable fun Switch(checked: Boolean, onCheckedChange: (Boolean) -> Unit) {}
@Composable fun DropdownMenu(expanded: Boolean, onDismissRequest: () -> Unit, content: @Composable () -> Unit) {}
@Composable fun DropdownMenuItem(text: @Composable () -> Unit, onClick: () -> Unit) {}
@Composable fun Scaffold(bottomBar: @Composable () -> Unit = {}, content: @Composable (androidx.compose.foundation.layout.PaddingValues) -> Unit) {}
`,
  "StubsPad.kt": `
package androidx.compose.foundation.layout
class PaddingValues
fun androidx.compose.ui.Modifier.padding(p: PaddingValues): androidx.compose.ui.Modifier = this
`,
  "StubsFont.kt": `
package androidx.compose.ui.text.font
class FontFamily(t: android.graphics.Typeface? = null) { companion object { val Default = FontFamily(); val Serif = FontFamily(); val SansSerif = FontFamily(); val Monospace = FontFamily(); val Cursive = FontFamily() } }
`,
  "StubsDesign.kt": `
package androidx.compose.foundation.layout
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
@Composable fun Box(modifier: Modifier = Modifier, contentAlignment: androidx.compose.ui.Alignment.Center? = null, content: @Composable () -> Unit) {}
@Composable fun Box(modifier: Modifier) {}
fun Modifier.size(s: Dp): Modifier = this
fun Modifier.offset(x: Dp, y: Dp): Modifier = this
`,
  "StubsBorder.kt": `
package androidx.compose.foundation
fun androidx.compose.ui.Modifier.border(w: androidx.compose.ui.unit.Dp, c: androidx.compose.ui.graphics.Color, s: androidx.compose.foundation.shape.RoundedCornerShape): androidx.compose.ui.Modifier = this
fun androidx.compose.ui.Modifier.background(b: androidx.compose.ui.graphics.Brush): androidx.compose.ui.Modifier = this
`,
  "StubsShadow.kt": `
package androidx.compose.ui.draw
fun androidx.compose.ui.Modifier.shadow(e: androidx.compose.ui.unit.Dp, s: androidx.compose.foundation.shape.RoundedCornerShape): androidx.compose.ui.Modifier = this
`,
  "StubsBrush.kt": `
package androidx.compose.ui.graphics
class Brush { companion object { fun linearGradient(colors: List<Color>) = Brush() } }
`,
  "StubsUri.kt": `
package androidx.compose.ui.platform
class UriHandler { fun openUri(u: String) {} }
object LocalUriHandler { val current = UriHandler() }
`,
  "StubsTextButton.kt": `
package androidx.compose.material3
import androidx.compose.runtime.Composable
@Composable fun TextButton(onClick: () -> Unit, content: @Composable () -> Unit) {}
`,
  "StubsDelay.kt": `
package kotlinx.coroutines
suspend fun delay(ms: Long) {}
`,
  "StubsEffect.kt": `
package androidx.compose.runtime
fun LaunchedEffect(key: Any?, block: suspend () -> Unit) {}
@Composable fun LaunchedEffect(key1: Any?, key2: Any?, block: suspend () -> Unit) {}
`,
  "StubsShape.kt": `
package androidx.compose.foundation.shape
import androidx.compose.ui.unit.Dp
class RoundedCornerShape(val r: Dp)
val CircleShape = RoundedCornerShape(Dp(1))
`,
  "StubsClip.kt": `
package androidx.compose.ui.draw
fun androidx.compose.ui.Modifier.clip(s: androidx.compose.foundation.shape.RoundedCornerShape): androidx.compose.ui.Modifier = this
`,
  "StubsF.kt": `
package androidx.compose.ui.unit
class Dp(val v: Int)
class TextUnit(val v: Int)
val Int.dp: Dp get() = Dp(this)
val Double.dp: Dp get() = Dp(this.toInt())
val Float.dp: Dp get() = Dp(this.toInt())
val Double.sp: TextUnit get() = TextUnit(this.toInt())
val Int.sp: TextUnit get() = TextUnit(this)
`,
  "StubsG.kt": `
package androidx.compose.foundation.layout
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
object Arrangement { fun spacedBy(d: Dp): Arrangement.HorizontalOrVertical = HorizontalOrVertical(); fun spacedBy(d: Dp, a: androidx.compose.ui.Alignment.Horizontal): Arrangement.HorizontalOrVertical = HorizontalOrVertical(); class HorizontalOrVertical }
@Composable fun Column(modifier: Modifier = Modifier, verticalArrangement: Arrangement.HorizontalOrVertical = Arrangement.spacedBy(Dp(0)), horizontalAlignment: androidx.compose.ui.Alignment.Horizontal = androidx.compose.ui.Alignment.Start, content: @Composable () -> Unit) { content() }
@Composable fun Row(modifier: Modifier = Modifier, verticalAlignment: androidx.compose.ui.Alignment.Vertical? = null, horizontalArrangement: Arrangement.HorizontalOrVertical = Arrangement.spacedBy(Dp(0)), content: @Composable () -> Unit) { content() }
fun Modifier.padding(all: Dp): Modifier = this
fun Modifier.fillMaxWidth(): Modifier = this
fun Modifier.width(w: Dp): Modifier = this
fun Modifier.height(h: Dp): Modifier = this
fun Modifier.systemBarsPadding(): Modifier = this
`,
  "StubsI.kt": `
package android.content
class Cursor : java.io.Closeable { fun moveToNext() = false; fun getString(i: Int): String? = null; override fun close() {} }
class ContentResolver { fun openInputStream(u: android.net.Uri): java.io.InputStream? = null; fun query(u: android.net.Uri, p: Array<String>, s: String?, a: Array<String>?, o: String?): Cursor? = null }
class SharedPreferences {
    val data = HashMap<String, String>()
    fun getString(k: String, d: String?): String? = data[k] ?: d
    fun edit(): Editor = Editor(this)
    class Editor(val p: SharedPreferences) {
        fun putString(k: String, v: String): Editor { p.data[k] = v; return this }
        fun apply() {}
    }
}
open class Context {
    val filesDir = java.io.File(".")
    val cacheDir = java.io.File(".")
    val contentResolver = ContentResolver()
    val assets = android.content.res.AssetManager()
    companion object { val prefs = SharedPreferences(); const val NOTIFICATION_SERVICE = "notification"; const val LOCATION_SERVICE = "location"; const val AUDIO_SERVICE = "audio" }
    val applicationContext: Context get() = this
    fun getSystemService(name: String): Any? = if (name == "notification") android.app.NotificationManager() else android.location.LocationManager()
    fun checkSelfPermission(p: String): Int = -1
    fun getSharedPreferences(name: String, mode: Int): SharedPreferences = prefs
}
`,
  "StubsJ.kt": `
package androidx.compose.ui.platform
import androidx.compose.runtime.Composable
object LocalContext { val current: android.content.Context get() = android.content.Context() }
`,
  "StubsK.kt": `
package androidx.compose.ui.text.input
interface VisualTransformation { companion object { val None: VisualTransformation = object : VisualTransformation {} } }
class PasswordVisualTransformation : VisualTransformation
`,
  "StubsW.kt": `
package androidx.compose.ui.graphics
class Color(val v: Long) { constructor(i: Int) : this(i.toLong()); constructor(r: Int, g: Int, b: Int) : this(0L); companion object { val White = Color(1); val Gray = Color(2) } }
`,
  "StubsXA.kt": `
package androidx.compose.ui.text
import androidx.compose.ui.unit.TextUnit
class TextStyle(val fontFamily: androidx.compose.ui.text.font.FontFamily? = null, val fontSize: TextUnit = TextUnit(14), val fontWeight: androidx.compose.ui.text.font.FontWeight? = null, val color: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0), val textAlign: androidx.compose.ui.text.style.TextAlign? = null)
`,
  "StubsX.kt": `
package androidx.compose.ui.text.font
class FontWeight { companion object { val Bold = FontWeight() } }
`,
  "StubsY.kt": `
package androidx.compose.ui.text.style
enum class TextAlign { Start, Center, End }
`,
  "StubsZ.kt": `
package androidx.compose.foundation
import androidx.compose.ui.Modifier
fun Modifier.background(c: androidx.compose.ui.graphics.Color): Modifier = this
fun Modifier.background(c: androidx.compose.ui.graphics.Color, shape: androidx.compose.foundation.shape.RoundedCornerShape): Modifier = this
`,
  "StubsAA.kt": `
package androidx.compose.ui.platform
class Configuration { val screenWidthDp = 360; val screenHeightDp = 800 }
object LocalConfiguration { val current: Configuration get() = Configuration() }
`,
  "StubsCoil.kt": `
package coil.compose
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
@Composable fun AsyncImage(model: Any?, contentDescription: String?, modifier: Modifier = Modifier) {}
`,
  "StubsV.kt": `
package androidx.compose.foundation
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
class ScrollState { val value = 0; val maxValue = 0 }
@Composable fun rememberScrollState(): ScrollState = ScrollState()
fun Modifier.verticalScroll(s: ScrollState): Modifier = this
`,
  "StubsH.kt": `
package androidx.compose.material3
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.TextUnit
class ButtonColors
object ButtonDefaults { fun buttonColors(containerColor: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0), contentColor: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0)) = ButtonColors() }
@Composable fun Button(onClick: () -> Unit, modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier, colors: ButtonColors = ButtonColors(), shape: androidx.compose.foundation.shape.RoundedCornerShape? = null, content: @Composable () -> Unit) { content() }
@Composable fun Text(text: String, fontFamily: androidx.compose.ui.text.font.FontFamily? = null, modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier, color: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color(0), fontSize: TextUnit = TextUnit(14), fontWeight: androidx.compose.ui.text.font.FontWeight? = null, textAlign: androidx.compose.ui.text.style.TextAlign? = null) {}
@Composable fun MaterialTheme(colorScheme: ColorScheme = ColorScheme(), content: @Composable () -> Unit) { content() }
@Composable fun AlertDialog(onDismissRequest: () -> Unit, confirmButton: @Composable () -> Unit, dismissButton: (@Composable () -> Unit)? = null, title: (@Composable () -> Unit)? = null, text: (@Composable () -> Unit)? = null) {}
@Composable fun OutlinedTextField(value: String, onValueChange: (String) -> Unit, label: (@Composable () -> Unit)? = null, isError: Boolean = false, visualTransformation: androidx.compose.ui.text.input.VisualTransformation? = null, minLines: Int = 1, singleLine: Boolean = false, modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier, textStyle: androidx.compose.ui.text.TextStyle? = null) {}
`,
};

const counterApp = `
app "Counter & <Demo>"

screen Home {
  state count = 0

  column {
    text "Count: {count}"
    row {
      button "+" on tap { count = count + 1 }
      button "-" on tap { count = count - 1 }
    }
  }
}
`;

// ---------- build ----------
const names = Object.keys(logicTests);
const expected = {};
const files = [];

names.forEach((label, idx) => {
  const src = logicTests[label];
  const ast = parse(tokenize(src));
  typecheck(ast);
  const lines = [];
  run(ast, (l) => lines.push(l));
  expected[label] = lines.join("\n");

  const dir = path.join(WORK, `t${idx}`);
  fs.mkdirSync(dir);
  const kt = compileToKotlin(parse(tokenize(src)), { mode: "console", pkg: `t${idx}` });
  fs.writeFileSync(path.join(dir, "Prog.kt"), kt);
  files.push(path.join(dir, "Prog.kt"));
});

// the counter screen (Android mode)
const counterDir = path.join(WORK, "counter");
fs.mkdirSync(counterDir);
const counterAst = parse(tokenize(counterApp));
typecheck(counterAst);
const counterKt = compileToKotlin(counterAst, { pkg: "counterapp" });
fs.writeFileSync(path.join(counterDir, "MainActivity.kt"), counterKt);
fs.writeFileSync(path.join(__dirname, "counter_MainActivity.kt"), counterKt.replace("package counterapp", "package com.ibrion.app"));
files.push(path.join(counterDir, "MainActivity.kt"));

// screens that move around: routes, go with values, back, screen parameters, a platform block
const navApp = `
app "Nav"
routes {
  home: Home
  details: Details
}
screen Home {
  state taps = 0
  column {
    text "Taps: {taps}"
    button "Open" on tap { taps = taps + 1
      go Details(id: taps, label: "item") }
  }
}
screen Details(id: number, label: text) {
  column {
    text "{label} number {id}"
    button "Back" on tap { back }
    button "Home" on tap { go home }
  }
}
on android {
  print "android only"
}
`;
const navDir = path.join(WORK, "nav");
fs.mkdirSync(navDir);
const navAst = parse(tokenize(navApp));
typecheck(navAst);
fs.writeFileSync(path.join(navDir, "NavActivity.kt"), compileToKotlin(navAst, { pkg: "navapp" }));
files.push(path.join(navDir, "NavActivity.kt"));

// input boxes, lists, if, manual + saved state, refresh()
const widgetsApp = `
app "Widgets"
screen Home {
  saved state name = "Ade"
  state items = ["a", "b"]
  state visible = true
  manual state cache = 0
  column {
    input name placeholder "Your name"
    list items
    list items as it {
      text "Item {it}"
      button "x" on tap { cache = cache + 1 }
    }
    if visible {
      text "shown {cache}"
    } elif cache > 0 {
      text "cached"
    } else {
      text "hidden"
    }
    on android {
      text "android only"
    }
    on web {
      text "web only"
    }
    image "logo.png" alt "Logo"
    button "Refresh" on tap { refresh() }
    button "Add" on tap { items.add("c") }
  }
}
`;
const wDir = path.join(WORK, "widgets");
fs.mkdirSync(wDir);
const wAst = parse(tokenize(widgetsApp));
typecheck(wAst);
fs.writeFileSync(path.join(wDir, "WidgetsActivity.kt"), compileToKotlin(wAst, { pkg: "widgetsapp" }));
files.push(path.join(wDir, "WidgetsActivity.kt"));
// real run: what a saved state writes to the phone must read back the same
fs.writeFileSync(path.join(wDir, "RoundTrip.kt"), `package widgetsapp
fun main() {
    val ctx = android.content.Context()
    val value = mapOf("n" to 5.0, "list" to mutableListOf<Any?>(1.5, "a\\"b", null, true), "text" to "line\\nbreak")
    ibSave(ctx, "k", value)
    println(ibEq(ibLoad(ctx, "k", "default"), value))
    println(ibShow(ibLoad(ctx, "missing", "default")))
}
`);
files.push(path.join(wDir, "RoundTrip.kt"));

// asking questions, toast, notify; a function that waits for an answer, called from a button
const askApp = `
app "Ask"
needs notifications
fn greet() {
  collect text who "Your name?" required
  toast "Hi {who}"
  notify "Welcome {who}"
}
screen Home {
  state shown = ""
  column {
    text "Name: {shown}"
    button "Ask" on tap { greet() }
    button "Pin" on tap {
      request text pin "PIN?" hidden
      shown = pin
    }
  }
}
`;
const aDir = path.join(WORK, "ask");
fs.mkdirSync(aDir);
const aAst = parse(tokenize(askApp));
typecheck(aAst);
fs.writeFileSync(path.join(aDir, "AskActivity.kt"), compileToKotlin(aAst, { pkg: "askapp" }));
files.push(path.join(aDir, "AskActivity.kt"));

// camera, location, permission, internet request, tables that survive a restart
const devApp = `
app "Dev"
needs camera, location, microphone
table Notes {
  id: number
  note: text
}
screen Home {
  state photo = none
  state place = none
  state msg = ""
  column {
    button "Photo" on tap { photo = camera.take() }
    button "Where" on tap { place = location.get() }
    button "Mic" on tap {
      ok = request microphone
      msg = "mic {ok}"
    }
    button "Load" on tap {
      try {
        data = get "https://example.com/x"
        save Notes { note: "got" }
        msg = "got {data}"
      } catch e {
        msg = e
      }
    }
  }
}
`;
const dvDir = path.join(WORK, "dev");
fs.mkdirSync(dvDir);
const dvAst = parse(tokenize(devApp));
typecheck(dvAst);
fs.writeFileSync(path.join(dvDir, "DevActivity.kt"), compileToKotlin(dvAst, { pkg: "devapp" }));
// real run: a local web server answers, and the same ibGet code the app uses reads it
fs.writeFileSync(path.join(dvDir, "GetTest.kt"), `package devapp
import kotlin.coroutines.*
fun main() {
    val server = com.sun.net.httpserver.HttpServer.create(java.net.InetSocketAddress("127.0.0.1", 0), 0)
    server.createContext("/json") { ex -> val b = "{\\"a\\":1,\\"b\\":[1,2]}".toByteArray(); ex.sendResponseHeaders(200, b.size.toLong()); ex.responseBody.use { it.write(b) } }
    server.createContext("/text") { ex -> val b = "hello".toByteArray(); ex.sendResponseHeaders(200, b.size.toLong()); ex.responseBody.use { it.write(b) } }
    server.createContext("/missing") { ex -> ex.sendResponseHeaders(404, -1); ex.close() }
    server.start()
    val base = "http://127.0.0.1:" + server.address.port
    for (path in listOf("/json", "/text", "/missing")) {
        ibLaunch { println(path + " -> " + ibShow(ibGet(base + path))) }
        Thread.sleep(700)
    }
    server.stop(0)
}
`);
files.push(path.join(dvDir, "DevActivity.kt"), path.join(dvDir, "GetTest.kt"));

// every program in examples/ must also compile as an Android app
const { loadProgram } = require("./ibrion.js");
const exDir = path.join(__dirname, "examples");
if (fs.existsSync(exDir)) {
  for (const f of fs.readdirSync(exDir).filter((f) => f.endsWith(".box"))) {
    const eAst = loadProgram(path.join(exDir, f));
    typecheck(eAst, []);
    const d = path.join(WORK, "ex_" + f.replace(/\W/g, "_"));
    fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, "Example.kt"), compileToKotlin(eAst, { pkg: "ex_" + f.replace(/\W/g, "_") }));
    files.push(path.join(d, "Example.kt"));
    console.log("example compiled to Kotlin: " + f);
  }
}

// styles: size, bold, color, background, padding, gap, alignment; units b, aw, ah
const styledApp = `
app "Styled"
screen Home {
  state n = 0
  column padding 16 gap 2ah background gray center {
    text "Count: {n}" size 24 bold color white center
    row gap 10b center {
      button "+" size 20b bold color white background blue padding 8 on tap { n = n + 1 }
      button "-" background red on tap { n = n - 1 }
    }
    text "wide" size 5aw padding 3ah background yellow
  }
}
`;
const styledApp2 = `
app "Styled2"
screen Home {
  state name = ""
  state items = ["a", "b"]
  column {
    input name size 20 bold color blue background yellow padding 8 center placeholder "Your name" required
    list items padding 12 background gray gap 3
    list items as it gap 4 background blue {
      text "{it}" color white
    }
  }
}
`;
{
  const d2 = path.join(WORK, "styled2");
  fs.mkdirSync(d2);
  const a2 = parse(tokenize(styledApp2));
  typecheck(a2);
  const k2 = compileToKotlin(a2, { pkg: "styledapp2" });
  fs.writeFileSync(path.join(d2, "Styled2Activity.kt"), k2);
  files.push(path.join(d2, "Styled2Activity.kt"));
  for (const need of ["textStyle = TextStyle(fontSize = 20.4.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0000FF), textAlign = TextAlign.Center)", "Modifier.fillMaxWidth().background(Color(0xFFFFFF00)).padding(8.16.dp)", "verticalArrangement = Arrangement.spacedBy(4.08.dp)", "Modifier.background(Color(0xFF808080)).padding(12.24.dp)"]) {
    if (!k2.includes(need)) { console.log("FAIL: styled input/list is missing: " + need); process.exit(1); }
  }
  console.log("PASS: styled input box and lists have the expected sizes and colors");
}
const stDir = path.join(WORK, "styled");
fs.mkdirSync(stDir);
const stAst = parse(tokenize(styledApp));
typecheck(stAst);
const stKt = compileToKotlin(stAst, { pkg: "styledapp" });
fs.writeFileSync(path.join(stDir, "StyledActivity.kt"), stKt);
files.push(path.join(stDir, "StyledActivity.kt"));
for (const need of ["fontSize = 24.48.sp", "FontWeight.Bold", "Color(0xFFFFFFFF)", "(2 * ibAh).dp", "(5 * ibAw).sp", "val ibAw", "val ibAh", "containerColor = Color(0xFF0000FF)", "padding(16.32.dp)", "TextAlign.Center", "Alignment.CenterHorizontally"]) {
  if (!stKt.includes(need)) { console.log("FAIL: styled screen is missing: " + need); process.exit(1); }
}
console.log("PASS: styled screen has the expected sizes, colors and units");

// pictures with Coil (only in a full Android project, where the Coil library exists)
const imgApp = `
app "Pics"
needs camera
screen Home {
  state photo = none
  column {
    image "https://example.com/a.png" alt "A picture"
    image photo alt "Your photo"
    button "Photo" on tap { photo = camera.take() }
  }
}
`;
{
  const di = path.join(WORK, "images");
  fs.mkdirSync(di);
  const ai = parse(tokenize(imgApp));
  typecheck(ai);
  const ki = compileToKotlin(ai, { pkg: "imagesapp", coil: true });
  fs.writeFileSync(path.join(di, "ImagesActivity.kt"), ki);
  files.push(path.join(di, "ImagesActivity.kt"));
  const ki2 = compileToKotlin(ai, { pkg: "imagesapp2" });   // pasted-file mode: no Coil, so a text placeholder
  if (ki2.includes("coil") || !ki2.includes('"[image: "')) { console.log("FAIL: without Coil the picture must be a text placeholder"); process.exit(1); }
  if (!ki.includes("import coil.compose.AsyncImage") || !ki.includes("fun ibImageModel")) { console.log("FAIL: with Coil the picture code is missing"); process.exit(1); }
  console.log("PASS: pictures use Coil in a project and a text placeholder in a pasted file");
}

// calc(...) in styles, and calc maths, in an Android screen
const calcApp = `
app "Calc"
screen Home {
  column padding calc(2aw + 4b) gap calc(10ah / 2) {
    text "Hello {calc(2 ** 3)} {round(calc(pi), 2)}" size calc(2 * (1aw + 4))
    text "x" padding calc(100aw - 2b)
  }
}
`;
{
  const dc = path.join(WORK, "calcstyles");
  fs.mkdirSync(dc);
  const ac = parse(tokenize(calcApp));
  typecheck(ac);
  const kc = compileToKotlin(ac, { pkg: "calcapp" });
  fs.writeFileSync(path.join(dc, "CalcActivity.kt"), kc);
  files.push(path.join(dc, "CalcActivity.kt"));
  for (const need of ["padding((2 * ibAw + 4.08).dp)", "Arrangement.spacedBy((5 * ibAh).dp)", "fontSize = (2 * ibAw + 8.16).sp", "padding((100 * ibAw - 2.04).dp)", "ibPow(2.0, 3.0)", "3.141592653589793"]) {
    if (!kc.includes(need)) { console.log("FAIL: calc styles are missing: " + need); process.exit(1); }
  }
  console.log("PASS: calc sizes and calc maths have the expected Kotlin code");
}

{
  const dm = path.join(WORK, "media");
  fs.mkdirSync(dm);
  const am = parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", "media_demo.box"), "utf-8")));
  typecheck(am);
  const km = compileToKotlin(am, { pkg: "mediademo" });
  fs.writeFileSync(path.join(dm, "MediaActivity.kt"), km);
  files.push(path.join(dm, "MediaActivity.kt"));
  console.log("PASS: drawing, swipes, sound, animation and Google Fonts compile to Kotlin");
}

{
  const dd = path.join(WORK, "cloud");
  fs.mkdirSync(dd);
  const ad = parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", "cloud_scores.box"), "utf-8")));
  typecheck(ad);
  fs.writeFileSync(path.join(dd, "CloudActivity.kt"), compileToKotlin(ad, { pkg: "cloudapp" }));
  files.push(path.join(dd, "CloudActivity.kt"));
  console.log("PASS: cloud login and database compile to Kotlin");
}

{
  const dg = path.join(WORK, "game");
  fs.mkdirSync(dg);
  const ag = parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", "dodge_game.box"), "utf-8")));
  typecheck(ag);
  fs.writeFileSync(path.join(dg, "GameActivity.kt"), compileToKotlin(ag, { pkg: "gameapp" }));
  files.push(path.join(dg, "GameActivity.kt"));
  console.log("PASS: sprites and loops in canvas compile to Kotlin");
}

{
  const dt = path.join(WORK, "tools");
  fs.mkdirSync(dt);
  const at = parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", "phone_tools.box"), "utf-8") + "\nrequest text pin\n"));
  typecheck(at);
  fs.writeFileSync(path.join(dt, "ToolsActivity.kt"), compileToKotlin(at, { pkg: "toolsapp" }));
  files.push(path.join(dt, "ToolsActivity.kt"));
  console.log("PASS: phone tools compile to Kotlin");
}

{
  const du = path.join(WORK, "upload");
  fs.mkdirSync(du);
  const au = parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", "photo_share.box"), "utf-8")));
  typecheck(au);
  fs.writeFileSync(path.join(du, "UploadActivity.kt"), compileToKotlin(au, { pkg: "uploadapp" }));
  files.push(path.join(du, "UploadActivity.kt"));
  console.log("PASS: photo upload compiles to Kotlin");
}

for (const f of ["voice_call", "video_call", "chat_app", "test_all", "shapes_3d", "world_3d", "tower_battle_3d", "fruit_catch"]) {   // calls, checked against stand-ins for the WebRTC library
  const d = path.join(WORK, f);
  fs.mkdirSync(d, { recursive: true });
  const k = compileToKotlin(parse(tokenize(fs.readFileSync(path.join(__dirname, "examples", f + ".box"), "utf-8"))), { pkg: f.replace("_", "") + "app" });
  fs.writeFileSync(path.join(d, "Call.kt"), k);
  files.push(path.join(d, "Call.kt"));
}
const stubDir = path.join(WORK, "stubs");
fs.mkdirSync(stubDir);
for (const [f, code] of Object.entries(STUBS)) {
  fs.writeFileSync(path.join(stubDir, f), code);
  files.push(path.join(stubDir, f));
}

// ---------- compile with kotlinc ----------
let kotlinc = process.env.KOTLINC;
if (!kotlinc) { try { kotlinc = execSync("which kotlinc", { encoding: "utf-8" }).trim(); } catch (e) {} }
if (!kotlinc) {
  console.log("kotlinc not found. Generated files are in " + WORK);
  console.log("Install Kotlin (or set KOTLINC=/path/to/kotlinc) to run the comparison.");
  process.exit(0);
}
const jar = path.join(WORK, "out.jar");
console.log("Compiling Kotlin (this takes a few seconds)...");
try {
  execSync(`"${kotlinc}" ${files.map((f) => `"${f}"`).join(" ")} -include-runtime -nowarn -d "${jar}"`,
    { stdio: ["ignore", "pipe", "pipe"], encoding: "utf-8" });
} catch (e) {
  console.log("FAIL: Kotlin did not compile.\n" + (e.stderr || e.message));
  process.exit(1);
}
console.log("PASS: all generated Kotlin compiled (including the Compose counter and navigation screens, checked against Compose stand-ins)\n");

// ---------- run + compare ----------
let passed = 0, failed = 0;
names.forEach((label, idx) => {
  let actual;
  try {
    actual = execSync(`java -cp "${jar}" t${idx}.ProgKt`, { encoding: "utf-8" }).replace(/\r\n/g, "\n").trim();
  } catch (e) { actual = "CRASH: " + (e.stderr || e.message); }
  if (actual === expected[label].trim()) { console.log(`PASS: ${label}`); passed++; }
  else { console.log(`FAIL: ${label}\n  Interpreter:\n${expected[label]}\n  Kotlin:\n${actual}`); failed++; }
});
// saved state round trip (runs the same helper code the Android app uses)
try {
  const rt = execSync(`java -cp "${jar}" widgetsapp.RoundTripKt`, { encoding: "utf-8" }).trim();
  const want = 'true\ndefault';
  if (rt === want) { console.log("PASS: saved state writes and reads back the same values"); passed++; }
  else { console.log("FAIL: saved state round trip\n  got:  " + rt + "\n  want: " + want); failed++; }
} catch (e) { console.log("FAIL: saved state round trip crashed: " + (e.stderr || e.message)); failed++; }
// 'get': real requests to a local server
try {
  const g = execSync(`java -cp "${jar}" devapp.GetTestKt`, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const wantG = '/json -> {"a":1,"b":[1,2]}\n/text -> hello\nERROR: Request failed (404)';
  if (g === wantG) { console.log("PASS: get reads JSON, plain text, and reports a failed request"); passed++; }
  else { console.log("FAIL: get\n  got:  " + g + "\n  want: " + wantG); failed++; }
} catch (e) { console.log("FAIL: get crashed: " + (e.stderr || e.message)); failed++; }
console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed) process.exit(1);
