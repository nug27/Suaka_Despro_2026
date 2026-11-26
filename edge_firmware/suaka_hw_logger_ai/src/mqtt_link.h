#pragma once

#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>

class SuakaMqttLink {
public:
    void begin();
    void service();
    bool connected();
    void publishTelemetry(uint32_t now, float gsrMv, float tempC, float hrBpm, bool hapticOn);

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
    double hrSum_ = 0.0;
    double gsrSum_ = 0.0;
    double tempSum_ = 0.0;
    uint32_t hrCount_ = 0;
    uint32_t gsrCount_ = 0;
    uint32_t tempCount_ = 0;
    bool wifiAnnounced_ = false;
    bool mqttAnnounced_ = false;

    void startWifiIfDue(uint32_t now);
    void connectMqttIfDue(uint32_t now);
    void publishHeartbeat(uint32_t now);
    String mac12() const;
};
