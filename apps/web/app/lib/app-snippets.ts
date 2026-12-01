// What an App project's Setup page shows: the same request
// in six languages, each the shortest version of the matching runnable example
// in the public repository, with the project's own write key filled in. The
// full examples add the retry and the queue; each snippet links its example.

export const EXAMPLES_URL =
    "https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples";

// The collector's address: analyticstrend.com's, or a self-hosted copy's own.
export type AppLanguage = {
    id: string;
    label: string;
    example: string;
    snippet: (writeKey: string, endpoint?: string | null) => string;
};

const ENDPOINT = "https://analyticstrend.com";

export const APP_LANGUAGES: readonly AppLanguage[] = [
    {
        id: "swift",
        label: "Swift",
        example: "app-swift",
        snippet: (
            writeKey,
            endpoint,
        ) => `// Keep one random id per user, in UserDefaults: never the IDFA.
let defaults = UserDefaults.standard
let anonymousId = defaults.string(forKey: "analyticstrend-id") ?? {
    let made = UUID().uuidString.lowercased()
    defaults.set(made, forKey: "analyticstrend-id")
    return made
}()

let batch: [String: Any] = [
    "writeKey": "${writeKey}",
    "client": "app",
    "clientVersion": "my-app-1.0.0",
    "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
    "anonymousId": anonymousId,
    "events": [["id": UUID().uuidString, "name": "app_opened",
                "ts": ISO8601DateFormatter().string(from: Date())]],
]
var request = URLRequest(url: URL(string: "${endpoint ?? ENDPOINT}/v1/collect")!)
request.httpMethod = "POST"
request.setValue("application/json", forHTTPHeaderField: "content-type")
request.httpBody = try JSONSerialization.data(withJSONObject: batch)
URLSession.shared.dataTask(with: request).resume()`,
    },
    {
        id: "kotlin",
        label: "Kotlin",
        example: "app-kotlin",
        snippet: (
            writeKey,
            endpoint,
        ) => `// Keep one random id per user, in SharedPreferences: never the Android ID.
val prefs = context.getSharedPreferences("analyticstrend", Context.MODE_PRIVATE)
val anonymousId = prefs.getString("id", null)
    ?: UUID.randomUUID().toString().also { prefs.edit().putString("id", it).apply() }

val batch = JSONObject()
    .put("writeKey", "${writeKey}")
    .put("client", "app")
    .put("clientVersion", "my-app-1.0.0")
    .put("appVersion", BuildConfig.VERSION_NAME)
    .put("anonymousId", anonymousId)
    .put("events", JSONArray().put(JSONObject()
        .put("id", UUID.randomUUID().toString())
        .put("name", "app_opened")
        .put("ts", Instant.now().toString())))

// Off the main thread: a coroutine on Dispatchers.IO, or WorkManager.
val connection = URL("${endpoint ?? ENDPOINT}/v1/collect").openConnection() as HttpURLConnection
connection.requestMethod = "POST"
connection.doOutput = true
connection.setRequestProperty("content-type", "application/json")
connection.outputStream.use { it.write(batch.toString().toByteArray()) }
connection.responseCode`,
    },
    {
        id: "rust",
        label: "Rust",
        example: "app-rust",
        snippet: (
            writeKey,
            endpoint,
        ) => `// Cargo.toml: ureq = "2", serde_json = "1", uuid = { version = "1", features = ["v4"] }
// Keep one random id per user, in the app's data directory.
let batch = serde_json::json!({
    "writeKey": "${writeKey}",
    "client": "app",
    "clientVersion": "my-app-1.0.0",
    "appVersion": env!("CARGO_PKG_VERSION"),
    "anonymousId": anonymous_id,
    "events": [{ "id": uuid::Uuid::new_v4().to_string(), "name": "app_opened", "ts": now_rfc3339() }],
});
ureq::post("${endpoint ?? ENDPOINT}/v1/collect")
    .set("content-type", "application/json")
    .send_string(&batch.to_string())?;`,
    },
    {
        id: "javascript",
        label: "JavaScript",
        example: "app-node",
        snippet: (
            writeKey,
            endpoint,
        ) => `// From a server, or a desktop app's webview such as Tauri's.
await fetch("${endpoint ?? ENDPOINT}/v1/collect", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    writeKey: "${writeKey}",
    client: "app",
    clientVersion: "my-app-1.0.0",
    appVersion: "1.0.0",
    anonymousId, // one random id per user, kept: crypto.randomUUID() the first time
    events: [{ id: crypto.randomUUID(), name: "app_opened", ts: new Date().toISOString() }],
  }),
});`,
    },
    {
        id: "python",
        label: "Python",
        example: "app-python",
        snippet: (writeKey, endpoint) => `import json, urllib.request, uuid
from datetime import datetime, timezone

batch = {
    "writeKey": "${writeKey}",
    "client": "app",
    "clientVersion": "my-app-1.0.0",
    "appVersion": "1.0.0",
    "anonymousId": anonymous_id,  # the id the user's app keeps
    # A server's address is not its user's: no country or region from it.
    "location": False,
    "events": [{"id": str(uuid.uuid4()), "name": "report_exported",
                "ts": datetime.now(timezone.utc).isoformat()}],
}
request = urllib.request.Request("${endpoint ?? ENDPOINT}/v1/collect", data=json.dumps(batch).encode(),
                                 headers={"content-type": "application/json"}, method="POST")
urllib.request.urlopen(request)`,
    },
    {
        id: "csharp",
        label: "C#",
        example: "app-dotnet",
        snippet: (
            writeKey,
            endpoint,
        ) => `// In Unity: keep the id in PlayerPrefs and send with UnityWebRequest.
var batch = new
{
    writeKey = "${writeKey}",
    client = "app",
    clientVersion = "my-app-1.0.0",
    appVersion = "1.0.0",
    anonymousId, // one random id per user, kept: Guid.NewGuid() the first time
    events = new[] { new { id = Guid.NewGuid().ToString(), name = "app_opened", ts = DateTime.UtcNow.ToString("o") } },
};
await new HttpClient().PostAsync("${endpoint ?? ENDPOINT}/v1/collect",
    new StringContent(JsonSerializer.Serialize(batch), Encoding.UTF8, "application/json"));`,
    },
];
