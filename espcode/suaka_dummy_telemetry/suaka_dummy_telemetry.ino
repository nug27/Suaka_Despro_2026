#include <WiFi.h>
#include <PubSubClient.h>

/*
  SUAKA dummy telemetry for ESP32

  The sketch publishes the same concepts as the wireframe:
  - survivor/profile       : profile, posko, assignment and emergency contact
  - device/status          : device state, battery, connection and last sync
  - telemetry              : physiological values and stress prediction
  - haptic_events          : grounding cue history
  - heartbeat              : device availability

  Topic layout:
    wokwi/project/<device-id>/<resource>

  The payloads are JSON so a website can subscribe to the device root with:
    wokwi/project/esp32-suaka-demo/#

  This file intentionally uses dummy values and does not require sensors.
*/

const char* WIFI_SSID = "Aveo_5G";
const char* WIFI_PASSWORD = "aveosilver";
const char* MQTT_SERVER = "192.168.1.30";
const uint16_t MQTT_PORT = 1883;

const char* DEVICE_ID = "esp32-suaka-demo";
const char* MQTT_BASE_TOPIC = "wokwi/project";

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

const unsigned long TELEMETRY_INTERVAL_MS = 5000;
const unsigned long DEVICE_STATUS_INTERVAL_MS = 10000;
const unsigned long HAPTIC_INTERVAL_MS = 30000;
const unsigned long WIFI_TIMEOUT_MS = 20000;

unsigned long lastTelemetryAt = 0;
unsigned long lastDeviceStatusAt = 0;
unsigned long lastHapticAt = 0;
unsigned long telemetrySequence = 0;

String topicFor(const char* resource) {
  return String(MQTT_BASE_TOPIC) + "/" + DEVICE_ID + "/" + resource;
}

void publishJson(const char* resource, const String& payload, bool retained = false) {
  const String topic = topicFor(resource);
  if (!mqtt.publish(topic.c_str(), payload.c_str(), retained)) {
    Serial.print("Publish gagal: ");
    Serial.println(topic);
  }
}

void connectWifi() {
  WiFi.disconnect(true);
  delay(300);
  Serial.print("Menghubungkan WiFi ke ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  const unsigned long startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  if (WiFi.status() != WL_CONNECTED) {
    Serial.print("WiFi gagal, status code: ");
    Serial.println(WiFi.status());
    Serial.println("Periksa jaringan 2.4 GHz, SSID, password, dan jarak ke router.");
    return;
  }

  Serial.print("WiFi terhubung, IP: ");
  Serial.println(WiFi.localIP());
}

void connectMqtt() {
  while (!mqtt.connected()) {
    String clientId = String(DEVICE_ID) + "-" + String(random(0xffff), HEX);
    Serial.print("Menghubungkan MQTT...");

    const String availabilityTopic = topicFor("heartbeat");
    if (mqtt.connect(
          clientId.c_str(),
          availabilityTopic.c_str(),
          0,
          true,
          "{\"is_online\":false,\"status\":\"offline\"}")) {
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
  const unsigned long now = millis();
  String payload = "{\"device_id\":\"" + String(DEVICE_ID) +
                   "\",\"is_online\":" + (isOnline ? "true" : "false") +
                   ",\"last_sync_ms\":" + String(now) +
                   ",\"recorded_at_ms\":" + String(now) + "}";
  publishJson("heartbeat", payload, true);
}

void publishSurvivorProfile() {
  const String payload =
    "{\"survivor_id\":\"SURV-001\",\"name\":\"Siti Aminah\","
    "\"gender\":\"perempuan\",\"birth_date\":\"1992-06-14\","
    "\"current_address\":\"Barak 3, Posko Merapi Barat\","
    "\"posko_id\":\"POSKO-BARAT\",\"posko_name\":\"Posko Merapi Barat\","
    "\"assigned_staff_id\":\"STAFF-001\",\"assigned_staff_name\":\"Ns. Ratna Wulandari\","
    "\"emergency_contact\":{\"name\":\"Budi Amin\",\"relationship\":\"saudara kandung\","
    "\"phone\":\"081200000001\"},\"device_id\":\"" + String(DEVICE_ID) + "\"}";
  publishJson("survivor/profile", payload, true);
}

const char* currentStatus() {
  // Change scenario every minute so the website can exercise every badge.
  switch ((millis() / 60000UL) % 5) {
    case 1: return "calibrating";
    case 2: return "error_contact";
    case 3: return "offline";
    case 4: return "running";
    default: return "running";
  }
}

bool isAnomaly() {
  return (telemetrySequence % 6) == 4;
}

void publishDeviceStatus() {
  const char* status = currentStatus();
  const bool simulatedOffline = strcmp(status, "offline") == 0;
  const int battery = 76 - static_cast<int>((telemetrySequence / 12) % 5);
  const unsigned long now = millis();

  String payload = "{\"device_id\":\"" + String(DEVICE_ID) +
                   "\",\"survivor_id\":\"SURV-001\",\"posko_id\":\"POSKO-BARAT\","
                   "\"current_status\":\"" + String(status) + "\",\"battery_percent\":" +
                   String(battery) + ",\"is_online\":" + (simulatedOffline ? "false" : "true") +
                   ",\"last_sync_ms\":" + String(now) +
                   ",\"mac_address\":\"24:6F:28:9B:A1:02\","
                   "\"haptic_events_24h\":6}";
  publishJson("device/status", payload, true);
}

void publishTelemetry() {
  const char* status = currentStatus();
  const bool calibrating = strcmp(status, "calibrating") == 0;
  const bool anomaly = isAnomaly();
  const int heartRate = anomaly ? 112 : 76 + static_cast<int>(telemetrySequence % 5);
  const float eda = anomaly ? 5.4f : 3.1f + (telemetrySequence % 4) * 0.1f;
  const float temperature = 36.1f + (telemetrySequence % 3) * 0.1f;
  const unsigned long now = millis();

  String payload = "{\"telemetry_id\":\"TEL-" + String(telemetrySequence) +
                   "\",\"device_id\":\"" + String(DEVICE_ID) +
                   "\",\"survivor_id\":\"SURV-001\",\"recorded_at_ms\":" + String(now) +
                   ",\"avg_hr_bpm\":" + String(heartRate) +
                   ",\"avg_eda_us\":" + String(eda, 2) +
                   ",\"avg_temp_c\":" + String(temperature, 1) +
                   ",\"stress_prediction\":";

  if (calibrating || strcmp(status, "error_contact") == 0) {
    payload += "null";
  } else {
    payload += anomaly ? "1" : "0";
  }

  payload += ",\"model_version\":\"dummy-v1.0\",\"status\":\"" + String(status) + "\"}";
  publishJson("telemetry", payload);
  telemetrySequence++;
}

void publishHapticEvent() {
  const String payload =
    "{\"event_id\":\"HAP-001\",\"device_id\":\"" + String(DEVICE_ID) +
    "\",\"survivor_id\":\"SURV-001\",\"event_type\":\"grounding_cue\","
    "\"intensity\":35,\"duration_ms\":1200,\"result\":\"success\","
    "\"recorded_at_ms\":" + String(millis()) + "}";
  publishJson("haptic_events", payload);
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println();
  Serial.println("=== SUAKA ESP32 BOOT ===");
  Serial.println("Serial aktif pada 115200 baud");
  randomSeed(micros());

  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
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