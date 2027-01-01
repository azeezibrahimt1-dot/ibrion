// ---- notifications while the app is closed (Firebase Cloud Messaging) ----
// asks for permission, then tells the server which phone belongs to the logged-in user
fun ibEnablePush(base: String, key: String): Boolean {
    if (ibToken.isEmpty()) return false
    ibLaunch {
        if (ibPermission("notifications")) runCatching {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().token.addOnSuccessListener { device ->
                val session = ibToken
                if (session.isNotEmpty()) {
                    kotlin.concurrent.thread { ibDeviceCall(base, key, session, "register_device", device) }
                    ibPushLogout = { ibDeviceCall(base, key, ibToken, "remove_device", device) }
                }
            }
        }
    }
    return true
}

private fun ibDeviceCall(base: String, key: String, session: String, name: String, device: String) {
    runCatching {
        val conn = java.net.URL(base + "/rest/v1/rpc/" + name).openConnection() as java.net.HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 15000
        conn.requestMethod = "POST"
        conn.doOutput = true
        conn.setRequestProperty("apikey", key)
        conn.setRequestProperty("Authorization", "Bearer " + session)
        conn.setRequestProperty("Content-Type", "application/json")
        conn.outputStream.use { it.write(ibJson(mapOf("device_token" to device)).toByteArray()) }
        conn.responseCode
    }
}
