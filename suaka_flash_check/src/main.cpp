/*
 * SUAKA - Flash/RAM Size Check untuk model.h hasil micromlgen
 * Referensi: DOKUMEN_RANCANGAN_SISTEM_SUAKA_V3.md - Section 3
 *   ("cek ukuran hasil compile micromlgen dari awal, jangan nunggu akurasi
 *    bagus dulu baru dicek muat di flash")
 *
 * CARA PAKAI:
 *  1. Copy model.h hasil training kamu ke folder src/ ini (sejajar file ini).
 *  2. Set TEST_WITH_MODEL ke 0 dulu -> pio run -> catat baseline flash/RAM.
 *  3. Set TEST_WITH_MODEL ke 1       -> pio run -> catat angka baru.
 *  4. Delta (langkah 3 - langkah 2) = kontribusi murni model RF kamu.
 *  5. Upload ke board asli buat verifikasi inferensi jalan & tidak crash:
 *     pio run -t upload -t monitor
 */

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
    // sengaja kosong - ini cuma buat size check, bukan firmware final
}
