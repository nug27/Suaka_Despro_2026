#define TEST_WITH_MODEL 1  // 0 = baseline (tanpa model), 1 = dengan model

#include <Arduino.h>

#if TEST_WITH_MODEL
#include "model.h"
Eloquent::ML::Port::RandomForest clf;
#endif

void setup() {
    Serial.begin(115200);
    while (!Serial) {
    delay(3000); 
  }

    delay(1000); 

#if TEST_WITH_MODEL
    // Urutan fitur HARUS SAMA PERSIS dengan FEATURE_COLS di train_baseline_rf.py:
    // [hr, hrv_sdnn, hrv_rmssd, scl, scr_count, delta_temp]
    float sample[6] = {98.0, 42.5, 30.1, 2.1, 3.0, 0.2};

    unsigned long t0 = micros();
    int pred = clf.predict(sample);
    unsigned long t1 = micros();

    Serial.printf("[MODEL] Prediction     : %d\n", pred);
    Serial.printf("[MODEL] Inference time : %lu us\n", t1 - t0);
#else
    Serial.println("[BASELINE] Tanpa model, cuma buat baca flash/RAM dasar firmware.");
#endif

    Serial.printf("Free heap setelah init: %u bytes\n", ESP.getFreeHeap());
    Serial.println("Selesai. Lihat juga output 'pio run' di terminal untuk %flash & %RAM.");
}

void loop() {
    
}
