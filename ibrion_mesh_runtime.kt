// ---- offline mesh: nearby phones pass messages on to each other (Google Nearby Connections) ----
object IbMesh {
    const val SERVICE = "ng.ibrion.mesh"
    var name = ""
    var tag = ""
    val log = mutableStateOf("")
    val count = mutableStateOf(0)
    val peers = mutableSetOf<String>()
    val seen = mutableSetOf<String>()
    var client: ConnectionsClient? = null
}
fun ibMeshMessages(): String = IbMesh.log.value
fun ibMeshPeers(): String = IbMesh.count.value.toString()

private fun ibMeshAdd(line: String) { IbMesh.log.value = (IbMesh.log.value + "\n" + line).trim().lines().takeLast(100).joinToString("\n") }

// packet: id, hops left, sender, text
private fun ibMeshPass(packet: String, except: String?) {
    val to = IbMesh.peers.filter { it != except }
    if (to.isNotEmpty()) IbMesh.client?.sendPayload(to, Payload.fromBytes(packet.toByteArray()))
}

private val ibMeshPayload = object : PayloadCallback() {
    override fun onPayloadReceived(id: String, payload: Payload) {
        val part = String(payload.asBytes() ?: return).split("\t", limit = 4)
        if (part.size < 4 || !IbMesh.seen.add(part[0])) return
        ibMeshAdd(part[2] + ": " + part[3])
        val hops = (part[1].toIntOrNull() ?: 0).coerceAtMost(5) - 1
        if (hops > 0) ibMeshPass(listOf(part[0], hops.toString(), part[2], part[3]).joinToString("\t"), id)
    }
    override fun onPayloadTransferUpdate(id: String, update: PayloadTransferUpdate) {}
}

private val ibMeshLink = object : ConnectionLifecycleCallback() {
    override fun onConnectionInitiated(id: String, info: ConnectionInfo) { IbMesh.client?.acceptConnection(id, ibMeshPayload) }
    override fun onConnectionResult(id: String, result: ConnectionResolution) {
        if (result.status.isSuccess) { IbMesh.peers.add(id); IbMesh.count.value = IbMesh.peers.size }
    }
    override fun onDisconnected(id: String) { IbMesh.peers.remove(id); IbMesh.count.value = IbMesh.peers.size }
}

fun ibMeshStart(name: String): Boolean {
    ibLaunch {
        val sdk = android.os.Build.VERSION.SDK_INT
        val needed = mutableListOf<String>()
        if (sdk >= 31) needed.addAll(listOf("android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_ADVERTISE", "android.permission.BLUETOOTH_CONNECT"))
        if (sdk >= 33) needed.add("android.permission.NEARBY_WIFI_DEVICES")
        if (sdk < 33) needed.add("android.permission.ACCESS_FINE_LOCATION")
        for (p in needed) if (!ibPermission(p)) { ibMeshAdd("(permission refused)"); return@ibLaunch }
        val context = IbApp.context ?: return@ibLaunch
        val client = Nearby.getConnectionsClient(context)
        IbMesh.client = client
        client.stopAllEndpoints(); client.stopAdvertising(); client.stopDiscovery()
        IbMesh.peers.clear(); IbMesh.count.value = 0
        IbMesh.name = name.replace("\t", " ").replace("|", " ").ifBlank { "Someone" }
        IbMesh.tag = java.util.UUID.randomUUID().toString().take(8)
        client.startAdvertising(IbMesh.tag + "|" + IbMesh.name, IbMesh.SERVICE, ibMeshLink, AdvertisingOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build())
            .addOnFailureListener { ibMeshAdd("(could not start: turn on Bluetooth and Location)") }
        client.startDiscovery(IbMesh.SERVICE, object : EndpointDiscoveryCallback() {
            override fun onEndpointFound(id: String, info: DiscoveredEndpointInfo) {
                // only one of the two phones asks, so they don't collide
                if (IbMesh.tag < info.endpointName.substringBefore("|")) client.requestConnection(IbMesh.tag + "|" + IbMesh.name, id, ibMeshLink)
            }
            override fun onEndpointLost(id: String) {}
        }, DiscoveryOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build())
            .addOnFailureListener { ibMeshAdd("(could not search: turn on Bluetooth and Location)") }
    }
    return true
}

fun ibMeshSend(text: String): Boolean {
    if (IbMesh.client == null || text.isBlank()) return false
    val id = java.util.UUID.randomUUID().toString()
    IbMesh.seen.add(id)
    ibMeshAdd("Me: " + text)
    ibMeshPass(listOf(id, "5", IbMesh.name, text.take(1000)).joinToString("\t"), null)
    return IbMesh.peers.isNotEmpty()
}
