#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>

const char* WIFI_SSID = "Aveo_5G";
const char* WIFI_PASSWORD = "aveosilver";
const char* MQTT_SERVER = "192.168.1.30";
const uint16_t MQTT_PORT = 1883;

// Nama device untuk path topik MQTT (harus cocok dengan wildcard node-red)
const char* MQTT_TOPIC_DEVICE = "esp32-suaka-demo";
const char* MQTT_BASE_TOPIC = "wokwi/project";

// UUID sesuai dummy data yang sudah ada di database
// Survivor: Ahmad Fauzi | Device: AA:BB:CC:DD:EE:01 | Posko: POSKO-01 | Staff: Siti Rahayu
const char* DEVICE_UUID   = "d1000000-0000-0000-0000-000000000001";
const char* SURVIVOR_UUID = "c1000000-0000-0000-0000-000000000001";
const char* POSKO_UUID    = "a1000000-0000-0000-0000-000000000001";
const char* STAFF_UUID    = "b1000000-0000-0000-0000-000000000002";
const char* MAC_ADDRESS   = "AA:BB:CC:DD:EE:01";

const unsigned long TELEMETRY_INTERVAL_MS = 5000;
const unsigned long DEVICE_STATUS_INTERVAL_MS = 10000;
const unsigned long HAPTIC_INTERVAL_MS = 30000;
const unsigned long WIFI_TIMEOUT_MS = 20000;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long lastTelemetryAt = 0;
unsigned long lastDeviceStatusAt = 0;
unsigned long lastHapticAt = 0;
unsigned long telemetrySequence = 0;

// Menyimpan UUID telemetry terakhir untuk relasi haptic_events.telemetry_log_id
String lastTelemetryId = "";

// Helper untuk menghasilkan UUID v4 acak yang valid untuk PostgreSQL
String generateUUID() {
  char uuidStr[37];
  snprintf(uuidStr, sizeof(uuidStr),
    "%08x-%04x-4%03x-%02x%02x-%012llx",
    (uint32_t)random(0xffffffff),
    (uint16_t)random(0xffff),
    (uint16_t)random(0x0fff),
    (uint8_t)(random(0x3f) | 0x80),
    (uint8_t)random(0xff),
    ((uint64_t)random(0xffffffff) << 16) | random(0xffff)
  );
  return String(uuidStr);
}

String topicFor(const char* resource);
void publishJson(const char* resource, const String& payload, bool retained = false);
void publishHeartbeat(bool isOnline);
void publishSurvivorProfile();
void publishDeviceStatus();
void publishTelemetry();
void publishHapticEvent();
void connectWifi();
void connectMqtt();

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println();
  Serial.println("=== SUAKA ESP32 DUMMY TELEMETRY ===");
  randomSeed(micros());
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  mqtt.setBufferSize(1024);
  connectWifi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWifi();
    if (WiFi.status() != WL_CONNECTED) {
      delay(1000);
      return;
    }
  }

  if (!mqtt.connected()) {
    connectMqtt();
  }
  mqtt.loop();

  const unsigned long now = millis();
  if (now - lastTelemetryAt >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryAt = now;
    publishTelemetry();
  }
  if (now - lastDeviceStatusAt >= DEVICE_STATUS_INTERVAL_MS) {
    lastDeviceStatusAt = now;
    publishDeviceStatus();
  }
  if (now - lastHapticAt >= HAPTIC_INTERVAL_MS) {
    lastHapticAt = now;
    publishHapticEvent();
  }
}

String topicFor(const char* resource) {
  return String(MQTT_BASE_TOPIC) + "/" + MQTT_TOPIC_DEVICE + "/" + resource;
}

void publishJson(const char* resource, const String& payload, bool retained) {
  const String topic = topicFor(resource);
  if (!mqtt.publish(topic.c_str(), payload.c_str(), retained)) {
    Serial.print("Publish gagal: ");
    Serial.println(topic);
    return;
  }
  Serial.print("Publish OK: ");
  Serial.println(topic);
  Serial.println(payload);
}

void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Menghubungkan WiFi");

  const unsigned long startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi terhubung, IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi gagal. Periksa SSID/password atau jaringan 2.4 GHz.");
  }
}

void connectMqtt() {
  while (!mqtt.connected() && WiFi.status() == WL_CONNECTED) {
    const String clientId = String(MQTT_TOPIC_DEVICE) + "-" + String(random(0xffff), HEX);
    const String availabilityTopic = topicFor("heartbeat");
    Serial.print("Menghubungkan MQTT...");

    if (mqtt.connect(clientId.c_str(), availabilityTopic.c_str(), 0, true,
                     "{\"is_online\":false,\"current_status\":\"offline\"}")) {
      Serial.println("terhubung");
      publishHeartbeat(true);
      publishSurvivorProfile();
      publishDeviceStatus();
    } else {
      Serial.print("gagal, rc=");
      Serial.println(mqtt.state());
      delay(5000);
    }
  }
}

void publishHeartbeat(bool isOnline) {
  // Heartbeat status device
  const String payload = "{\"id\":\"" + String(DEVICE_UUID) +
                         "\",\"is_online\":" + (isOnline ? "true" : "false") + "}";
  publishJson("heartbeat", payload, true);
}

void publishSurvivorProfile() {
  // Sesuai tabel survivors (gender: 'L' atau 'P', id & fk bertipe UUID)
  // camp_location adalah NOT NULL, wajib diisi
  const String payload =
      "{\"id\":\"" + String(SURVIVOR_UUID) + "\","
      "\"full_name\":\"Ahmad Fauzi\","
      "\"camp_location\":\"POSKO-01\","
      "\"gender\":\"L\","
      "\"date_of_birth\":\"1990-05-12\","
      "\"current_address\":\"Jl. Ciwidey No. 3, Bandung\","
      "\"posko_id\":\"" + String(POSKO_UUID) + "\","
      "\"assigned_staff_id\":\"" + String(STAFF_UUID) + "\"}";
  publishJson("survivor/profile", payload, true);
}

const char* currentStatus() {
  switch ((millis() / 60000UL) % 5) {
    case 1: return "calibrating";
    case 2: return "error_contact";
    case 3: return "offline";
    default: return "running";
  }
}

bool isAnomaly() {
  return (telemetrySequence % 6) == 4;
}

void publishDeviceStatus() {
  const char* status = currentStatus();
  const bool simulatedOffline = strcmp(status, "offline") == 0;
  const int battery = 100 - static_cast<int>((telemetrySequence / 4) % 30);

  // Jangan kirim survivor_id jika belum ada di tabel survivors
  const String payload = "{\"id\":\"" + String(DEVICE_UUID) +
                         "\",\"battery_percentage\":" + String(battery) +
                         ",\"is_online\":" + (simulatedOffline ? "false" : "true") +
                         ",\"current_status\":\"" + String(status) +
                         "\",\"mac_address\":\"" + String(MAC_ADDRESS) + "\"}";
  publishJson("device/status", payload, true);
}

void publishTelemetry() {
  const char* status = currentStatus();
  const bool predictionUnavailable = strcmp(status, "calibrating") == 0 ||
                                     strcmp(status, "error_contact") == 0;
  const bool anomaly = isAnomaly();
  const int heartRate = anomaly ? 112 : 76 + static_cast<int>(telemetrySequence % 5);
  const float eda = anomaly ? 5.4f : 3.1f + (telemetrySequence % 4) * 0.1f;
  const float temperature = 36.1f + (telemetrySequence % 3) * 0.1f;

  // Generate UUID baru untuk record log telemetri ini
  lastTelemetryId = generateUUID();

  // Sesuai kolom kotak merah pada tabel telemetry_logs
  String payload = "{\"id\":\"" + lastTelemetryId +
                   "\",\"device_id\":\"" + String(DEVICE_UUID) +
                   "\",\"avg_hr_bpm\":" + String(heartRate) +
                   ",\"avg_eda_us\":" + String(eda, 2) +
                   ",\"avg_temp_c\":" + String(temperature, 1) +
                   ",\"stress_prediction\":";
  payload += predictionUnavailable ? "null" : (anomaly ? "1" : "0");
  payload += "}";

  publishJson("telemetry", payload);
  telemetrySequence++;
}

void publishHapticEvent() {
  // Hanya publish event haptik jika ada telemetry_log_id yang valid
  if (lastTelemetryId.length() == 0) {
    return;
  }

  // Sesuai kolom kotak merah pada tabel haptic_events:
  // id, triggered_at, cooldown_applied, telemetry_log_id
  const String hapticId = generateUUID();
  const String payload =
      "{\"id\":\"" + hapticId +
      "\",\"telemetry_log_id\":\"" + lastTelemetryId +
      "\",\"cooldown_applied\":true}";
  publishJson("haptic_events", payload);
}