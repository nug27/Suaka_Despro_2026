#pragma once

#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>

class SuakaMqttLink {
public:
    void begin();
    void service();
    bool connected();
    void publishTelemetry(uint32_t now, float hrBpm, float rmssd, float gsrRaw,
                         float gsrMv, float tempC, bool motion, int prediction,
                         float confidence, bool hapticOn);

private:
    WiFiClient wifiClient_;
    PubSubClient mqtt_{wifiClient_};
    String deviceId_;
    String clientId_;
    uint32_t nextWifiAttemptMs_ = 0;
    uint32_t nextMqttAttemptMs_ = 0;
    uint32_t lastHeartbeatMs_ = 0;
    uint32_t lastTelemetryMs_ = 0;
    uint32_t telemetrySequence_ = 0;
    bool wifiAnnounced_ = false;
    bool mqttAnnounced_ = false;

    void startWifiIfDue(uint32_t now);
    void connectMqttIfDue(uint32_t now);
    void publishHeartbeat(uint32_t now);
    String mac12() const;
};
