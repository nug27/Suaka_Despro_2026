#include "mqtt_link.h"
#include <ctype.h>
#include "config.h"

#if __has_include("secrets.h")
#include "secrets.h"
#else
#define SUAKA_WIFI_SSID ""
#define SUAKA_WIFI_PASSWORD ""
#endif

namespace {
constexpr uint32_t WIFI_RETRY_MS = 10000UL;
constexpr uint32_t MQTT_RETRY_MS = 5000UL;
constexpr uint32_t HEARTBEAT_MS = 5000UL;
constexpr uint32_t TELEMETRY_MS = 10000UL;
// Existing device row used by the local SUAKA database/demo data.
constexpr const char* DEVICE_UUID = "d1000000-0000-0000-0000-000000000001";
}

void SuakaMqttLink::begin() {
    mqtt_.setServer(WiFi.gatewayIP(), SUAKA_MQTT_PORT);
    mqtt_.setBufferSize(512);
    deviceId_ = mac12();
    clientId_ = String("suaka-") + deviceId_;
    WiFi.mode(WIFI_STA);
    nextWifiAttemptMs_ = 0;
    nextMqttAttemptMs_ = 0;
    lastHeartbeatMs_ = millis();
    lastTelemetryMs_ = millis();
}

String SuakaMqttLink::mac12() const {
    String mac = WiFi.macAddress();
    String out;
    out.reserve(12);
    for (size_t i = 0; i < mac.length(); ++i) {
        if (mac[i] != ':') out += (char)toupper((unsigned char)mac[i]);
    }
    return out;
}

bool SuakaMqttLink::connected() {
    return mqtt_.connected();
}

void SuakaMqttLink::startWifiIfDue(uint32_t now) {
    if (WiFi.status() == WL_CONNECTED || (int32_t)(now - nextWifiAttemptMs_) < 0) return;
    Serial.println("I,MQTT,WiFi connecting");
    WiFi.begin(SUAKA_WIFI_SSID, SUAKA_WIFI_PASSWORD);
    nextWifiAttemptMs_ = now + WIFI_RETRY_MS;
    wifiAnnounced_ = false;
}

void SuakaMqttLink::connectMqttIfDue(uint32_t now) {
    if (WiFi.status() != WL_CONNECTED || mqtt_.connected() || (int32_t)(now - nextMqttAttemptMs_) < 0) return;
    // IPAddress broker = WiFi.gatewayIP();
    IPAddress broker(192, 168, 137, 1);
    mqtt_.setServer(broker, SUAKA_MQTT_PORT);
    Serial.println("I,MQTT,MQTT connecting");
    if (mqtt_.connect(clientId_.c_str())) {
        Serial.println("I,MQTT,MQTT connected");
        mqttAnnounced_ = true;
        lastHeartbeatMs_ = now - HEARTBEAT_MS;
    } else {
        Serial.printf("I,MQTT,MQTT failed rc=%d\n", mqtt_.state());
        nextMqttAttemptMs_ = now + MQTT_RETRY_MS;
    }
}

void SuakaMqttLink::publishHeartbeat(uint32_t now) {
    if (!mqtt_.connected() || now - lastHeartbeatMs_ < HEARTBEAT_MS) return;
    String payload = String("{\"device_id\":\"") + deviceId_ +
                     "\",\"device_ts_ms\":" + String(now) + "}";
    if (!mqtt_.publish("suaka/test/heartbeat", payload.c_str())) {
        Serial.println("I,MQTT,heartbeat publish failed");
    }
    lastHeartbeatMs_ = now;
}

void SuakaMqttLink::publishTelemetry(uint32_t now, float gsrMv, float tempC) {
    if (!mqtt_.connected() || now - lastTelemetryMs_ < TELEMETRY_MS) return;

    char id[40];
    snprintf(id, sizeof(id), "%08lX-0000-4000-8000-%s",
             static_cast<unsigned long>(telemetrySequence_++),
             deviceId_.substring(0, 12).c_str());

    char payload[320];
    const bool hasTemp = !isnan(tempC);
    if (hasTemp) {
        snprintf(payload, sizeof(payload),
                 "{\"id\":\"%s\",\"device_id\":\"%s\",\"avg_hr_bpm\":null,\"avg_eda_us\":%.2f,\"avg_temp_c\":%.2f}",
                 id, DEVICE_UUID, static_cast<double>(gsrMv), static_cast<double>(tempC));
    } else {
        snprintf(payload, sizeof(payload),
                 "{\"id\":\"%s\",\"device_id\":\"%s\",\"avg_hr_bpm\":null,\"avg_eda_us\":%.2f,\"avg_temp_c\":null}",
                 id, DEVICE_UUID, static_cast<double>(gsrMv));
    }

    if (mqtt_.publish("suaka/test/telemetry", payload)) {
        Serial.println("I,MQTT,telemetry published");
    } else {
        Serial.println("I,MQTT,telemetry publish failed");
    }
    lastTelemetryMs_ = now;
}

void SuakaMqttLink::service() {
    uint32_t now = millis();
    if (WiFi.status() == WL_CONNECTED) {
        if (!wifiAnnounced_) {
            Serial.print("I,MQTT,WiFi connected IP=");
            Serial.print(WiFi.localIP());
            Serial.print(" gateway=");
            Serial.println(WiFi.gatewayIP());
            wifiAnnounced_ = true;
            nextMqttAttemptMs_ = now;
        }
    } else {
        if (wifiAnnounced_) {
            Serial.println("I,MQTT,WiFi disconnected");
            wifiAnnounced_ = false;
        }
        if (mqtt_.connected()) mqtt_.disconnect();
        startWifiIfDue(now);
        return;
    }
    connectMqttIfDue(now);
    if (mqtt_.connected()) {
        mqtt_.loop();
        publishHeartbeat(now);
    }
}
