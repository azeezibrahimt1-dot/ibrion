// ---- voice and video calls for two (WebRTC), speaking the same messages as the web build ----
private val ibCallState = mutableStateOf("off")
fun ibCallStatus(): String = ibCallState.value

class IbRing(val id: String, val from: String, val video: Boolean)
fun ibCaller(): String { ibCallState.value; return IbCalls.ringing?.from ?: "" }

class IbLine(val room: IbRoom, val video: Boolean) {
    var pc: PeerConnection? = null
    var audioSource: AudioSource? = null
    var audio: AudioTrack? = null
    var capturer: CameraVideoCapturer? = null
    var helper: SurfaceTextureHelper? = null
    var videoSource: VideoSource? = null
    var ready = false       // the microphone (and camera) are running
    var busy = false        // one message is handled at a time, in order
    var remoteSet = false
    var ringInbox: IbRoom? = null
    var ringId = ""
    var ringer: Runnable? = null
    var giveUp: Runnable? = null
    val waiting = mutableListOf<Map<*, *>>()
    val early = mutableListOf<IceCandidate>()
}

object IbCalls {
    var line: IbLine? = null
    var me: Triple<String, String, String>? = null   // address, key, my name
    var inbox: IbRoom? = null
    var ringing: IbRing? = null
    var expire: Runnable? = null
    var mine by mutableStateOf<VideoTrack?>(null)
    var theirs by mutableStateOf<VideoTrack?>(null)
    var factory: PeerConnectionFactory? = null
    var oldMode = 0
    var oldSpeaker = false
    val egl: EglBase by lazy { EglBase.create() }
    val main by lazy { android.os.Handler(android.os.Looper.getMainLooper()) }
}

private fun ibFactory(context: android.content.Context): PeerConnectionFactory = IbCalls.factory ?: run {
    PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(context).createInitializationOptions())
    PeerConnectionFactory.builder()
        .setVideoEncoderFactory(DefaultVideoEncoderFactory(IbCalls.egl.eglBaseContext, true, true))
        .setVideoDecoderFactory(DefaultVideoDecoderFactory(IbCalls.egl.eglBaseContext))
        .createPeerConnectionFactory()
        .also { IbCalls.factory = it }
}

private fun ibStopRinging() {
    IbCalls.expire?.let { IbCalls.main.removeCallbacks(it) }
    IbCalls.ringing = null
}

// be reachable under this name while the app is open
fun ibListen(base: String, key: String, name: String): Boolean {
    IbCalls.inbox?.close()
    IbCalls.me = Triple(base, key, name)
    val inbox = ibRoom(base, key, "ring:" + name)
    IbCalls.inbox = inbox
    inbox.on = { m ->
        if (m is Map<*, *>) {
            if (m["type"] == "ring" && IbCalls.line == null) {
                ibStopRinging()
                IbCalls.ringing = IbRing(m["id"].toString(), m["from"].toString(), m["video"] == true)
                val expire = Runnable { IbCalls.ringing = null; ibCallState.value = "off" }
                IbCalls.expire = expire
                IbCalls.main.postDelayed(expire, 6000)
                ibCallState.value = "incoming"
            } else if (m["type"] == "cancel" && IbCalls.ringing?.id == m["id"]) {
                ibStopRinging()
                ibCallState.value = "off"
            }
        }
    }
    return true
}

// ring one person
fun ibCall(base: String, key: String, name: String, video: Boolean): Boolean {
    ibStopRinging()
    ibEndCalls()
    val id = System.currentTimeMillis().toString(36) + (100000..999999).random().toString()
    return ibOpen(base, key, "call:" + name + ":" + id, video, name, id)
}

fun ibAnswer(): Boolean {
    val ring = IbCalls.ringing ?: return false
    val me = IbCalls.me ?: return false
    ibStopRinging()
    return ibOpen(me.first, me.second, "call:" + me.third + ":" + ring.id, ring.video, null, ring.id)
}

// the hang up button: ends a call, or says no to one that is ringing
fun ibEnd(): Boolean {
    val ring = IbCalls.ringing
    val me = IbCalls.me
    if (ring != null && me != null && IbCalls.line == null) {
        ibStopRinging()
        val room = ibRoom(me.first, me.second, "call:" + me.third + ":" + ring.id)
        room.post(mapOf("type" to "bye"))
        IbCalls.main.postDelayed({ room.close() }, 5000)
        ibCallState.value = "off"
        return true
    }
    return ibHangup()
}

private fun ibStopCalling(line: IbLine) {
    line.ringer?.let { IbCalls.main.removeCallbacks(it) }
    line.giveUp?.let { IbCalls.main.removeCallbacks(it) }
    line.ringer = null
}

private fun ibStartRinging(base: String, key: String, to: String, line: IbLine) {
    val inbox = ibRoom(base, key, "ring:" + to)
    line.ringInbox = inbox
    val ring = object : Runnable {
        override fun run() {
            inbox.post(mapOf("type" to "ring", "id" to line.ringId, "from" to (IbCalls.me?.third ?: "Someone"), "video" to line.video))
            IbCalls.main.postDelayed(this, 2000)
        }
    }
    line.ringer = ring
    ring.run()
    val giveUp = Runnable { if (IbCalls.line === line) ibHangup() }
    line.giveUp = giveUp
    IbCalls.main.postDelayed(giveUp, 45000)
}

private fun ibOpen(base: String, key: String, roomName: String, video: Boolean, ringTo: String?, id: String): Boolean {
    val context = IbApp.context ?: return false
    val line = IbLine(ibRoom(base, key, roomName), video)
    line.ringId = id
    IbCalls.line = line
    ibCallState.value = "calling"
    line.room.on = { message -> if (message is Map<*, *>) { line.waiting.add(message); ibNextSignal(line) } }
    ibLaunch {
        val allowed = ibPermission("microphone") && (!video || ibPermission("camera"))
        if (IbCalls.line === line) {
            if (allowed && runCatching { ibStartMedia(context, line) }.isSuccess) {
                line.ready = true
                if (ringTo == null) line.room.post(mapOf("type" to "hello"))
                else ibStartRinging(base, key, ringTo, line)
                ibNextSignal(line)
            } else ibHangup()
        }
    }
    return true
}

private fun ibStartMedia(context: android.content.Context, line: IbLine) {
    val factory = ibFactory(context)
    val manager = context.getSystemService(android.content.Context.AUDIO_SERVICE) as android.media.AudioManager
    IbCalls.oldMode = manager.mode
    @Suppress("DEPRECATION")
    IbCalls.oldSpeaker = manager.isSpeakerphoneOn
    manager.mode = android.media.AudioManager.MODE_IN_COMMUNICATION
    @Suppress("DEPRECATION")
    manager.isSpeakerphoneOn = true
    val audioSource = factory.createAudioSource(MediaConstraints())
    line.audioSource = audioSource
    line.audio = factory.createAudioTrack("ib-audio", audioSource)
    if (!line.video) return
    val cameras = Camera2Enumerator(context)
    val camera = cameras.deviceNames.firstOrNull { cameras.isFrontFacing(it) } ?: cameras.deviceNames.first()
    val capturer = cameras.createCapturer(camera, null)
    val helper = SurfaceTextureHelper.create("ib-camera", IbCalls.egl.eglBaseContext)
    val source = factory.createVideoSource(false)
    line.capturer = capturer
    line.helper = helper
    line.videoSource = source
    capturer.initialize(helper, context, source.capturerObserver)
    capturer.startCapture(640, 480, 30)
    IbCalls.mine = factory.createVideoTrack("ib-video", source)
}

private fun ibPeer(line: IbLine): PeerConnection {
    IbCalls.theirs = null
    line.pc?.dispose()
    line.remoteSet = false
    val config = PeerConnection.RTCConfiguration(listOf(PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer()))
    lateinit var made: PeerConnection
    fun now(work: () -> Unit) { IbCalls.main.post { if (IbCalls.line === line && line.pc === made) work() } }
    made = IbCalls.factory!!.createPeerConnection(config, object : PeerConnection.Observer {
        override fun onIceCandidate(candidate: IceCandidate) = now {
            line.room.post(mapOf("type" to "ice", "ice" to mapOf("candidate" to candidate.sdp, "sdpMid" to candidate.sdpMid, "sdpMLineIndex" to candidate.sdpMLineIndex.toDouble())))
        }
        override fun onAddTrack(receiver: RtpReceiver, mediaStreams: Array<MediaStream>) = now {
            val track = receiver.track()
            if (track is VideoTrack) IbCalls.theirs = track
        }
        override fun onConnectionChange(newState: PeerConnection.PeerConnectionState) = now {
            if (newState == PeerConnection.PeerConnectionState.CONNECTED) ibCallState.value = "connected"
            else if (newState == PeerConnection.PeerConnectionState.FAILED) ibCallState.value = "failed"
        }
        override fun onSignalingChange(newState: PeerConnection.SignalingState) {}
        override fun onIceConnectionChange(newState: PeerConnection.IceConnectionState) {}
        override fun onIceConnectionReceivingChange(receiving: Boolean) {}
        override fun onIceGatheringChange(newState: PeerConnection.IceGatheringState) {}
        override fun onIceCandidatesRemoved(candidates: Array<IceCandidate>) {}
        override fun onAddStream(stream: MediaStream) {}
        override fun onRemoveStream(stream: MediaStream) {}
        override fun onDataChannel(dataChannel: DataChannel) {}
        override fun onRenegotiationNeeded() {}
    })!!
    line.pc = made
    line.audio?.let { made.addTrack(it, listOf("ib")) }
    IbCalls.mine?.let { made.addTrack(it, listOf("ib")) }
    return made
}

private fun ibSdp(line: IbLine, failed: () -> Unit, created: (SessionDescription) -> Unit = {}, set: () -> Unit = {}) = object : SdpObserver {
    private fun now(work: () -> Unit) { IbCalls.main.post { if (IbCalls.line === line) work() } }
    override fun onCreateSuccess(description: SessionDescription) = now { created(description) }
    override fun onSetSuccess() = now { set() }
    override fun onCreateFailure(error: String) = now { failed() }
    override fun onSetFailure(error: String) = now { failed() }
}

private fun ibNextSignal(line: IbLine) {
    if (line.busy || !line.ready || IbCalls.line !== line || line.waiting.isEmpty()) return
    val message = line.waiting.removeAt(0)
    line.busy = true
    val done: () -> Unit = { line.busy = false; ibNextSignal(line) }
    fun describe(raw: Any?): SessionDescription {
        val map = raw as Map<*, *>
        return SessionDescription(SessionDescription.Type.fromCanonicalForm(map["type"].toString()), map["sdp"].toString())
    }
    fun addEarly(pc: PeerConnection) {
        line.remoteSet = true
        line.early.forEach { pc.addIceCandidate(it) }
        line.early.clear()
    }
    // make our own description (offer or answer), keep it, then send it to the other phone
    fun reply(pc: PeerConnection, type: String) {
        val made = ibSdp(line, done, created = { mine ->
            pc.setLocalDescription(ibSdp(line, done, set = {
                line.room.post(mapOf("type" to type, "sdp" to mapOf("type" to mine.type.canonicalForm(), "sdp" to mine.description)))
                done()
            }), mine)
        })
        if (type == "offer") pc.createOffer(made, MediaConstraints()) else pc.createAnswer(made, MediaConstraints())
    }
    runCatching {
        when (message["type"]) {
            "hello" -> { ibStopCalling(line); reply(ibPeer(line), "offer") }
            "offer" -> {
                val pc = ibPeer(line)
                pc.setRemoteDescription(ibSdp(line, done, set = { addEarly(pc); reply(pc, "answer") }), describe(message["sdp"]))
            }
            "answer" -> {
                val pc = line.pc
                if (pc == null) done()
                else pc.setRemoteDescription(ibSdp(line, done, set = { addEarly(pc); done() }), describe(message["sdp"]))
            }
            "ice" -> {
                val map = message["ice"] as Map<*, *>
                val candidate = IceCandidate(map["sdpMid"]?.toString() ?: "", (map["sdpMLineIndex"] as? Number)?.toInt() ?: 0, map["candidate"].toString())
                val pc = line.pc
                if (pc != null && line.remoteSet) pc.addIceCandidate(candidate) else line.early.add(candidate)
                done()
            }
            "bye" -> ibHangup(true)
            else -> done()
        }
    }.onFailure { done() }
}

fun ibHangup(quiet: Boolean = false): Boolean {
    val line = IbCalls.line ?: return true
    IbCalls.line = null
    if (line.ringer != null) line.ringInbox?.post(mapOf("type" to "cancel", "id" to line.ringId))
    ibStopCalling(line)
    if (!quiet) line.room.post(mapOf("type" to "bye"))
    line.room.on = null
    IbCalls.main.postDelayed({ line.room.close() }, 5000)
    val mine = IbCalls.mine
    IbCalls.mine = null
    IbCalls.theirs = null
    runCatching { line.pc?.dispose() }
    runCatching { line.capturer?.stopCapture() }
    runCatching { line.capturer?.dispose() }
    runCatching { mine?.dispose() }
    runCatching { line.videoSource?.dispose() }
    runCatching { line.helper?.dispose() }
    runCatching { line.audio?.dispose() }
    runCatching { line.audioSource?.dispose() }
    if (line.audioSource != null) IbApp.context?.let {
        val manager = it.getSystemService(android.content.Context.AUDIO_SERVICE) as android.media.AudioManager
        manager.mode = IbCalls.oldMode
        @Suppress("DEPRECATION")
        manager.isSpeakerphoneOn = IbCalls.oldSpeaker
    }
    ibCallState.value = "off"
    return true
}

// leaving the screen: hang up, then close the call's connection
fun ibEndCalls() {
    if (IbCalls.line != null) ibHangup()
}

@Composable
private fun IbVideo(track: VideoTrack, small: Boolean) {
    key(track) {
        AndroidView(
            modifier = if (small) Modifier.width(120.dp).height(160.dp) else Modifier.width(320.dp).height(240.dp),
            factory = { context ->
                SurfaceViewRenderer(context).also { view ->
                    view.init(IbCalls.egl.eglBaseContext, null)
                    if (small) { view.setZOrderMediaOverlay(true); view.setMirror(true) }
                    runCatching { track.addSink(view) }
                }
            },
            onRelease = { view -> runCatching { track.removeSink(view) }; view.release() }
        )
    }
}

// the other person, then you (small); empty when there is no video call
@Composable
fun IbCallView() {
    IbCalls.theirs?.let { IbVideo(it, false) }
    IbCalls.mine?.let { IbVideo(it, true) }
}
