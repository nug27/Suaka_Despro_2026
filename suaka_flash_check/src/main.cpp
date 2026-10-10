#define TEST_WITH_MODEL 1
#define INFERENCE_INTERVAL_MS 5000  
#define RAW_PRINT_INTERVAL_MS 1000  
#define FINGER_STABLE_MS 3000       

#include <Arduino.h>
#include <Wire.h>
#include "MAX30105.h"

#if TEST_WITH_MODEL
#include "model.h"
Eloquent::ML::Port::RandomForest clf;
#endif

#define I2C_SDA_PIN 5
#define I2C_SCL_PIN 6
#define MAX30102_I2C_ADDR 0x57
#define LED_BRIGHTNESS 0x3F
#define FINGER_THRESHOLD 30000
#define DC_SHIFT_THRESHOLD 5000  // Jika Var > ini tapi NO_FINGER = artefak cahaya

MAX30105 particleSensor;
unsigned long lastInferenceTime = 0;
unsigned long lastRawPrint = 0;

// State tracking untuk deteksi transisi & stabilitas
static bool prevFingerOn = false;
static unsigned long fingerStableSince = 0;
static uint32_t max_ir = 0;
static uint32_t min_ir = 65535;

void setup() {
    Serial.begin(115200);
    delay(2000);
    Serial.println("\n========================================");
    Serial.println("  SUAKA EDGE AI - DEMO MODE");
    Serial.println("  Sensor: MAX30102 (PPG)");
    Serial.println("  Model:  Random Forest (micromlgen)");
    Serial.println("========================================\n");

    Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
    Wire.setClock(400000);

    if (!particleSensor.begin(Wire, I2C_SPEED_STANDARD, MAX30102_I2C_ADDR)) {
        Serial.println("[ERROR] MAX30102 tidak terdeteksi!");
        while (true) { delay(1000); }
    }

    particleSensor.setup(LED_BRIGHTNESS, 4, 2, 400, 411, 16384);
    Serial.println("[OK] Sensor & Model siap.");
    Serial.println("[INFO] Tempelkan jari ke sensor untuk memulai.\n");
}

void loop() {
    particleSensor.check();

    while (particleSensor.available()) {
        uint32_t irRaw = particleSensor.getIR();
        uint32_t redRaw = particleSensor.getRed();
        bool fingerOn = (irRaw > FINGER_THRESHOLD);

        // Tracking min/max untuk hitung variasi
        if (irRaw > max_ir) max_ir = irRaw;
        if (irRaw < min_ir) min_ir = irRaw;

        // Deteksi TRANSISI status jari (event-driven)
        if (fingerOn != prevFingerOn) {
            if (fingerOn) {
                fingerStableSince = millis();
                Serial.println("\n>>> [EVENT] JARI TERDETEKSI - Mulai membaca sinyal PPG...");
            } else {
                Serial.println("\n>>> [EVENT] JARI DILEPAS - Sinyal PPG hilang.");
                fingerStableSince = 0;
            }
            prevFingerOn = fingerOn;
        }

        if (millis() - lastRawPrint >= RAW_PRINT_INTERVAL_MS) {
            lastRawPrint = millis();
            Serial.printf("[RAW] IR: %6lu | RED: %6lu | Status: %s\n",
                          irRaw, redRaw, fingerOn ? "FINGER_ON" : "NO_FINGER");
        }

        particleSensor.nextSample();
    }

    // === INFERENCE MODEL (setiap 5 detik) ===
    #if TEST_WITH_MODEL
    if (millis() - lastInferenceTime >= INFERENCE_INTERVAL_MS) {
        lastInferenceTime = millis();

        uint32_t ir_variation = max_ir - min_ir;
        bool fingerStable = (fingerStableSince > 0) && 
                            (millis() - fingerStableSince >= FINGER_STABLE_MS);

        float pseudo_hr = 0.0;
        char context[64] = "";

        if (!prevFingerOn) {
            // Kasus 1: Tidak ada jari
            pseudo_hr = 0.0;
            if (ir_variation > DC_SHIFT_THRESHOLD) {
                snprintf(context, sizeof(context), "WARN: DC shift/artefak cahaya (bukan denyut)");
            } else {
                snprintf(context, sizeof(context), "No contact - sensor idle");
            }
        } else if (!fingerStable) {
            // Kasus 2: Jari baru ditempel (< 3 detik), sinyal belum stabil
            pseudo_hr = 0.0;
            snprintf(context, sizeof(context), "Stabilizing... (%.1fs)", 
                     (millis() - fingerStableSince) / 1000.0);
        } else {
            // Kasus 3: Jari stabil, gunakan variasi IR sebagai proxy HR
            pseudo_hr = 60.0 + (ir_variation / 500.0);
            if (pseudo_hr > 120.0) pseudo_hr = 120.0;
            if (pseudo_hr < 60.0) pseudo_hr = 60.0;
            snprintf(context, sizeof(context), "Active reading");
        }

        // Urutan fitur: [hr, hrv_sdnn, hrv_rmssd, scl, scr_count, delta_temp]
        float sample[6] = {
            pseudo_hr,  
            45.0,       
            35.0,       
            2.5,        
            1.0,        
            0.1         
        };

        unsigned long t0 = micros();
        int prediction = clf.predict(sample);
        unsigned long t1 = micros();

        Serial.println("----------------------------------------");
        Serial.printf("[AI]  Status    : %s\n", context);
        Serial.printf("[AI]  HR Proxy  : %.1f BPM\n", pseudo_hr);
        Serial.printf("[AI]  IR Var    : %lu\n", ir_variation);
        Serial.printf("[AI]  Prediction: %s\n", prediction == 1 ? "STRESS" : "NORMAL");
        Serial.printf("[AI]  Time      : %lu us | Heap: %u bytes\n", (t1 - t0), ESP.getFreeHeap());
        Serial.println("----------------------------------------");

        // Reset untuk window berikutnya
        max_ir = 0;
        min_ir = 65535;
    }
    #endif

    delay(10);
}