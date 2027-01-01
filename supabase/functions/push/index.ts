// Sends a notification to the receiver of one new chat message. Called only by the database.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// swap the Firebase service account key for a one-hour access token
async function accessToken(account: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify({
    iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }));
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + b64url(signature) }),
  });
  if (!res.ok) throw new Error("Google refused the service account key: " + res.status);
  return (await res.json()).access_token as string;
}

async function vapid() {
  const fresh = webpush.generateVAPIDKeys();   // kept only the first time
  const { data, error } = await db.rpc("vapid_keys", { new_public: fresh.publicKey, new_private: fresh.privateKey });
  if (error) throw error;
  return data[0] as { public_key: string; private_key: string };
}

const cors = { "Access-Control-Allow-Origin": "*" };

Deno.serve(async (req) => {
  // browsers ask for the PUBLIC half of the key before subscribing
  if (req.method === "GET") return new Response((await vapid()).public_key, { headers: cors });
  const { data: allowed } = await db.rpc("check_push_secret", { given: req.headers.get("x-push-secret") ?? "" });
  if (allowed !== true) return new Response("not allowed", { status: 401 });

  const { message_id } = await req.json();
  const { data: message } = await db.from("messages").select("sender, receiver, body, media").eq("id", message_id).single();
  if (!message) return new Response("no message");
  const { data: devices } = await db.from("device_tokens").select("token").eq("user_id", message.receiver);
  const { data: browsers } = await db.from("web_subscriptions").select("endpoint, p256dh, auth").eq("user_id", message.receiver);
  if (!devices?.length && !browsers?.length) return new Response("no devices");
  const { data: profile } = await db.from("profiles").select("name").eq("id", message.sender).maybeSingle();
  const title = profile?.name ?? "New message";
  const text = (message.body || "Sent a file").slice(0, 120);
  let sent = 0;

  if (browsers?.length) {
    const keys = await vapid();
    webpush.setVapidDetails("https://supabase.com", keys.public_key, keys.private_key);
    for (const b of browsers) {
      try {
        await webpush.sendNotification({ endpoint: b.endpoint, keys: { p256dh: b.p256dh, auth: b.auth } }, JSON.stringify({ title, body: text }));
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from("web_subscriptions").delete().eq("endpoint", b.endpoint);
        else console.error("web push failed", status);
      }
    }
  }

  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
  if (devices?.length && !raw) console.error("Add the FIREBASE_SERVICE_ACCOUNT secret");
  if (devices?.length && raw) {
    const account = JSON.parse(raw);
    const token = await accessToken(account);
    for (const device of devices) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { token: device.token, notification: { title, body: text }, android: { priority: "HIGH" } } }),
      });
      if (res.ok) sent++;
      else if (res.status === 404) await db.from("device_tokens").delete().eq("token", device.token);   // app was removed
      else console.error("FCM said", res.status, await res.text());
    }
  }
  return new Response("sent " + sent);
});
