/*
  SUAKA - hardware logger (XIAO ESP32S3 Plus)

  Membaca semua modul yang terpasang di PCB matrix dan mengirim datanya lewat
  USB serial untuk GUI Python (gui/suaka_logger_gui.py).

  Pin hasil probe langsung di board (bukan asumsi):
    I2C SDA = D4 (GPIO5), SCL = D5 (GPIO6)
      INA219 0x40, SHT31 0x44, MAX30102 0x57, MPU6050 0x68
    GSR     = D0 (GPIO1, ADC1_CH0)
    MOTOR   = D8 (GPIO7)   <- dipindah dari D2 (GPIO3, strapping pin)

  Protokol (satu baris per pesan, dipisah koma):
    H,<nama kolom data>                       header, dikirim saat boot dan perintah 's'
    D,t_ms,ir,red,ax,ay,az,gx,gy,gz,gsr_mv,temp_c,rh,vbus_v,shunt_mv,i_ma,p_mw,motor
    S,t_ms,mpu,max,sht,ina,gsr,err_mpu,err_max,err_sht,err_ina,ina_retry,overrun,heap
    I,<pesan bebas>                           info / hasil cek ID

  Perintah dari host (1 karakter): s = status+header, m = pulse motor 500 ms,
  1 = motor ON, 0 = motor OFF, r = deteksi ulang sensor.
*/

#include <Arduino.h>
#include <algorithm>
#include <Wire.h>
#include "mqtt_link.h"

#define SDA_PIN   5      // D4
#define SCL_PIN   6      // D5
#define GSR_PIN   1      // D0
#define MOTOR_PIN 7      // D8

#define ADDR_INA219   0x40
#define ADDR_SHT31    0x44
#define ADDR_MAX30102 0x57
#define ADDR_MPU6050  0x68

const float INA_SHUNT_OHM = 0.1f;   // R100 di modul INA219
const float CURRENT_SIGN  = -1.0f;  // sama dengan firmware_power_test: VIN+/VIN- terbalik

const unsigned long TICK_US = 10000;        // 100 Hz, sama dengan sample rate MAX30102
// 400 kHz gagal di rakitan ini (pull-up modul paralel + kawat), 100 kHz bersih
const uint32_t I2C_HZ = 100000;
const unsigned long STATUS_MS = 1000;
const unsigned long SHT_PERIOD_MS = 250;    // 4 Hz
const unsigned long INA_PERIOD_MS = 100;    // 10 Hz
const int32_t FINGER_IR = 50000;

bool hasMpu, hasMax, hasSht, hasIna, hasGsr;
uint32_t errMpu = 0, errMax = 0, errSht = 0, errIna = 0, overrun = 0;

// Nilai terakhir (sensor lambat ditahan sampai update berikutnya)
uint32_t ir = 0, red = 0;
float ax = 0, ay = 0, az = 0, gx = 0, gy = 0, gz = 0;
float gsrMv = 0, tempC = NAN, rh = NAN;
float vbus = NAN, shuntMv = NAN, iMa = NAN, pMw = NAN;

bool motorOn = false;
unsigned long motorOffAt = 0;
unsigned long nextTickUs, lastStatusMs, lastShtMs, lastInaMs;
bool shtPending = false;
SuakaMqttLink mqttLink;

// HR tervalidasi dari sensor_evidence_lab/battery_ap:
// band-pass 0,7-3,5 Hz, peak detection, lalu median 8 IBI.
struct Biquad {
    float b0, b1, b2, a1, a2, z1 = 0, z2 = 0;
    void set(bool highPass, float f0, float fs) {
        float w = 2.0f * PI * f0 / fs, c = cosf(w);
        float alpha = sinf(w) / (2.0f * 0.7071f), a0 = 1.0f + alpha;
        if (highPass) { b0 = (1.0f + c) / 2.0f; b1 = -(1.0f + c); b2 = b0; }
        else { b0 = (1.0f - c) / 2.0f; b1 = 1.0f - c; b2 = b0; }
        b0 /= a0; b1 /= a0; b2 /= a0;
        a1 = -2.0f * c / a0; a2 = (1.0f - alpha) / a0;
    }
    float step(float x) {
        float y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
    void reset() { z1 = z2 = 0.0f; }
};

Biquad hrHighPass, hrLowPass;
float irDc = 0.0f, hrS1 = 0.0f, hrS2 = 0.0f, hrAmpAvg = 0.0f;
uint32_t hrSampleNo = 0, hrLastPeakMs = 0;
uint16_t hrIbi[8];
int hrIbiCount = 0, hrIbiIndex = 0;
float hrNow = 0.0f;

void resetHr() {
    hrHighPass.reset(); hrLowPass.reset();
    hrS1 = hrS2 = hrAmpAvg = 0.0f;
    hrLastPeakMs = 0; hrIbiCount = hrIbiIndex = 0; hrNow = 0.0f;
}

float medianHrIbi() {
    uint16_t sorted[8];
    memcpy(sorted, hrIbi, hrIbiCount * sizeof(uint16_t));
    std::sort(sorted, sorted + hrIbiCount);
    return hrIbiCount % 2 ? sorted[hrIbiCount / 2]
                           : (sorted[hrIbiCount / 2 - 1] + sorted[hrIbiCount / 2]) / 2.0f;
}

void sampleHeartRate(int32_t irValue) {
    const uint32_t tMs = hrSampleNo * 10U;
    hrSampleNo++;
    if (irDc == 0.0f) irDc = static_cast<float>(irValue);
    irDc += (static_cast<float>(irValue) - irDc) * 0.01f;
    if (irValue < FINGER_IR) {
        if (hrLastPeakMs || hrIbiCount) resetHr();
        return;
    }
    // Pada kanal IR, volume darah berupa lembah, sehingga sinyal dibalik.
    const float filtered = -hrLowPass.step(hrHighPass.step(static_cast<float>(irValue) - irDc));
    hrAmpAvg *= 0.9995f;
    if (hrS1 > hrS2 && hrS1 >= filtered && hrS1 > 0.0f) {
        const uint32_t peakMs = tMs - 10U;
        if ((!hrLastPeakMs || peakMs - hrLastPeakMs >= 330U) && hrS1 >= 0.5f * hrAmpAvg) {
            if (hrLastPeakMs) {
                const uint32_t ibiMs = peakMs - hrLastPeakMs;
                if (ibiMs >= 300U && ibiMs <= 1500U) {
                    hrIbi[hrIbiIndex] = static_cast<uint16_t>(ibiMs);
                    hrIbiIndex = (hrIbiIndex + 1) % 8;
                    if (hrIbiCount < 8) hrIbiCount++;
                } else if (ibiMs > 1500U) hrIbiCount = 0;
            }
            hrLastPeakMs = peakMs;
            hrAmpAvg = hrAmpAvg == 0.0f ? hrS1 : 0.8f * hrAmpAvg + 0.2f * hrS1;
        }
    }
    if (hrLastPeakMs && tMs - hrLastPeakMs > 3000U) {
        hrIbiCount = 0; hrLastPeakMs = 0; hrAmpAvg = 0.0f;
    }
    hrNow = hrIbiCount >= 4 ? 60000.0f / medianHrIbi() : 0.0f;
    hrS2 = hrS1; hrS1 = filtered;
}

// ---------------- I2C helper ----------------
bool i2cPresent(uint8_t addr) {
    Wire.beginTransmission(addr);
    return Wire.endTransmission() == 0;
}

bool writeReg(uint8_t addr, uint8_t reg, uint8_t val) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    Wire.write(val);
    return Wire.endTransmission() == 0;
}

bool readRegs(uint8_t addr, uint8_t reg, uint8_t *buf, uint8_t n) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    if (Wire.endTransmission(false) != 0) return false;
    if (Wire.requestFrom(addr, n) != n) return false;
    for (uint8_t i = 0; i < n; i++) buf[i] = Wire.read();
    return true;
}

int readReg8(uint8_t addr, uint8_t reg) {
    uint8_t v;
    return readRegs(addr, reg, &v, 1) ? v : -1;
}

bool writeReg16(uint8_t addr, uint8_t reg, uint16_t val) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    Wire.write(val >> 8);
    Wire.write(val & 0xFF);
    return Wire.endTransmission() == 0;
}

// INA219 di rakitan ini tidak ACK di 0x40 setelah bus idle >= 1 ms (0/200 ping), dan
// register CONFIG balik ke default 0x399F dalam 20 ms idle -> chip ter-reset. VCC
// modul tidak dapat suplai tetap (hanya parasit lewat SDA/SCL saat bus aktif).
// Sementara di-retry dan dihitung; setelah VCC INA219 dapat 3V3, inaRetry harus 0.
// LSB register shunt (10 uV) dan bus (4 mV) tidak tergantung CONFIG, jadi bacaan
// tetap valid walau config hilang.
uint32_t inaRetry = 0;

bool readReg16(uint8_t addr, uint8_t reg, uint16_t &val) {
    for (int attempt = 0; attempt < 3; attempt++) {
        if (attempt) inaRetry++;
        Wire.beginTransmission(addr);
        Wire.write(reg);
        if (Wire.endTransmission() != 0) continue;
        if (Wire.requestFrom(addr, (uint8_t)2) != 2) continue;
        val = ((uint16_t)Wire.read() << 8);
        val |= Wire.read();
        return true;
    }
    return false;
}

// ---------------- MPU6050 ----------------
bool initMpu() {
    int who = readReg8(ADDR_MPU6050, 0x75);
    Serial.printf("I,MPU6050 WHO_AM_I=0x%02X (harus 0x68)\n", who);
    if (who != 0x68) return false;
    writeReg(ADDR_MPU6050, 0x6B, 0x01);   // bangun, clock dari gyro X
    writeReg(ADDR_MPU6050, 0x1A, 0x03);   // DLPF ~44 Hz
    writeReg(ADDR_MPU6050, 0x1B, 0x00);   // gyro +-250 dps
    writeReg(ADDR_MPU6050, 0x1C, 0x00);   // accel +-2 g
    return true;
}

void readMpu() {
    uint8_t b[14];
    if (!readRegs(ADDR_MPU6050, 0x3B, b, 14)) { errMpu++; return; }
    auto s16 = [&](int i) { return (int16_t)((b[i] << 8) | b[i + 1]); };
    ax = s16(0) / 16384.0f;  ay = s16(2) / 16384.0f;  az = s16(4) / 16384.0f;
    gx = s16(8) / 131.0f;    gy = s16(10) / 131.0f;   gz = s16(12) / 131.0f;
}

// ---------------- MAX30102 ----------------
bool initMax() {
    int id = readReg8(ADDR_MAX30102, 0xFF);
    Serial.printf("I,MAX30102 PART_ID=0x%02X (harus 0x15)\n", id);
    if (id != 0x15) return false;
    writeReg(ADDR_MAX30102, 0x09, 0x40);  // reset
    delay(10);
    writeReg(ADDR_MAX30102, 0x08, 0x1F);  // FIFO: tanpa averaging, rollover on
    writeReg(ADDR_MAX30102, 0x0A, 0x27);  // SpO2: 4096 nA, 100 sps, 411 us
    writeReg(ADDR_MAX30102, 0x0C, 0x24);  // LED1 (red) ~7 mA
    writeReg(ADDR_MAX30102, 0x0D, 0x24);  // LED2 (IR)  ~7 mA
    writeReg(ADDR_MAX30102, 0x04, 0x00);
    writeReg(ADDR_MAX30102, 0x05, 0x00);
    writeReg(ADDR_MAX30102, 0x06, 0x00);
    writeReg(ADDR_MAX30102, 0x09, 0x03);  // mode SpO2 (red + IR)
    return readReg8(ADDR_MAX30102, 0x09) == 0x03;
}

// Init saat boot kadang tidak jalan (FIFO diam, IR tetap 0), jadi kalau tidak ada
// sampel baru 500 ms sensor di-init ulang dan dihitung sebagai error.
unsigned long lastMaxSampleMs = 0;

// Kuras FIFO, simpan sampel terbaru
void readMax() {
    int wr = readReg8(ADDR_MAX30102, 0x04);
    int rd = readReg8(ADDR_MAX30102, 0x06);
    if (wr < 0 || rd < 0) { errMax++; return; }
    int samples = (wr - rd) & 0x1F;
    if (samples) {
        lastMaxSampleMs = millis();
    } else if (millis() - lastMaxSampleMs > 500) {
        errMax++;
        Serial.println("I,MAX30102 FIFO diam >500 ms, init ulang");
        initMax();
        lastMaxSampleMs = millis();
        return;
    }
    for (int i = 0; i < samples; i++) {
        uint8_t b[6];
        if (!readRegs(ADDR_MAX30102, 0x07, b, 6)) { errMax++; return; }
        red = (((uint32_t)b[0] << 16) | ((uint32_t)b[1] << 8) | b[2]) & 0x3FFFF;
        ir  = (((uint32_t)b[3] << 16) | ((uint32_t)b[4] << 8) | b[5]) & 0x3FFFF;
        sampleHeartRate(static_cast<int32_t>(ir));
    }
}

// ---------------- SHT31 ----------------
uint8_t shtCrc(const uint8_t *d) {
    uint8_t crc = 0xFF;
    for (int i = 0; i < 2; i++) {
        crc ^= d[i];
        for (int k = 0; k < 8; k++) crc = (crc & 0x80) ? (crc << 1) ^ 0x31 : crc << 1;
    }
    return crc;
}

bool triggerSht() {
    Wire.beginTransmission(ADDR_SHT31);
    Wire.write(0x24);  // single shot, high repeatability, tanpa clock stretching
    Wire.write(0x00);
    return Wire.endTransmission() == 0;
}

// Pengukuran butuh ~15 ms, jadi dibaca di periode berikutnya (250 ms kemudian)
void updateSht() {
    if (shtPending) {
        uint8_t b[6];
        if (Wire.requestFrom((uint8_t)ADDR_SHT31, (uint8_t)6) == 6) {
            for (int i = 0; i < 6; i++) b[i] = Wire.read();
            if (shtCrc(b) == b[2] && shtCrc(b + 3) == b[5]) {
                tempC = -45.0f + 175.0f * (((uint16_t)b[0] << 8) | b[1]) / 65535.0f;
                rh = 100.0f * (((uint16_t)b[3] << 8) | b[4]) / 65535.0f;
            } else {
                errSht++;
            }
        } else {
            errSht++;
        }
    }
    shtPending = triggerSht();
    if (!shtPending) errSht++;
}

// ---------------- INA219 ----------------
bool initIna() {
    uint16_t cfg;
    if (!readReg16(ADDR_INA219, 0x00, cfg)) return false;
    Serial.printf("I,INA219 CONFIG=0x%04X (default reset 0x399F)\n", cfg);
    // 16 V range, PGA /2 (+-80 mV -> +-800 mA di R100), ADC 12-bit, kontinu shunt+bus
    return writeReg16(ADDR_INA219, 0x00, 0x0B9F);
}

void readIna() {
    uint16_t sv, bv;
    if (!readReg16(ADDR_INA219, 0x01, sv) || !readReg16(ADDR_INA219, 0x02, bv)) { errIna++; return; }
    shuntMv = (int16_t)sv * 0.01f;
    vbus = (bv >> 3) * 0.004f;
    iMa = CURRENT_SIGN * shuntMv / INA_SHUNT_OHM;
    pMw = vbus * iMa;
}

// ---------------- GSR ----------------
float readGsrMv() {
    uint32_t s = 0;
    for (int i = 0; i < 8; i++) s += analogReadMilliVolts(GSR_PIN);
    return s / 8.0f;
}

// Pin floating biasanya mepet 0 atau loncat-loncat, output Grove GSR ada di tengah
bool detectGsr() {
    float mn = 1e9, mx = 0, sum = 0;
    for (int i = 0; i < 40; i++) {
        float v = readGsrMv();
        mn = min(mn, v);
        mx = max(mx, v);
        sum += v;
        delay(5);
    }
    Serial.printf("I,GSR D0 mean=%.0f mV min=%.0f max=%.0f\n", sum / 40, mn, mx);
    return mn > 150 && mx < 3100;
}

// ---------------- Status ----------------
void detectAll() {
    hasMpu = i2cPresent(ADDR_MPU6050) && initMpu();
    hasMax = i2cPresent(ADDR_MAX30102) && initMax();
    hasSht = i2cPresent(ADDR_SHT31);
    hasIna = i2cPresent(ADDR_INA219) && initIna();
    hasGsr = detectGsr();
    shtPending = hasSht && triggerSht();
    errMpu = errMax = errSht = errIna = inaRetry = overrun = 0;
}

void printHeader() {
    Serial.printf("I,Pin SDA=GPIO%d(D4) SCL=GPIO%d(D5) GSR=GPIO%d(D0) MOTOR=GPIO%d(D8)\n",
                  SDA_PIN, SCL_PIN, GSR_PIN, MOTOR_PIN);
    Serial.println("H,t_ms,ir,red,ax,ay,az,gx,gy,gz,gsr_mv,temp_c,rh,vbus_v,shunt_mv,i_ma,p_mw,motor");
}

void printStatus() {
    Serial.printf("S,%lu,%d,%d,%d,%d,%d,%lu,%lu,%lu,%lu,%lu,%lu,%u\n", millis(),
                  hasMpu, hasMax, hasSht, hasIna, hasGsr,
                  errMpu, errMax, errSht, errIna, inaRetry, overrun, ESP.getFreeHeap());
}

void setMotor(bool on, unsigned long durationMs = 0) {
    motorOn = on;
    motorOffAt = (on && durationMs) ? millis() + durationMs : 0;
    digitalWrite(MOTOR_PIN, on ? HIGH : LOW);
}

void handleCommand(char c) {
    switch (c) {
        case 's': printHeader(); printStatus(); break;
        case 'm': setMotor(true, 500); Serial.println("I,motor pulse 500 ms"); break;
        case '1': setMotor(true); Serial.println("I,motor ON"); break;
        case '0': setMotor(false); Serial.println("I,motor OFF"); break;
        case 'r': detectAll(); printHeader(); printStatus(); break;
    }
}

void setup() {
    Serial.begin(115200);
    Serial.setTxTimeoutMs(0);   // jangan blok loop kalau host belum baca port
    pinMode(MOTOR_PIN, OUTPUT);
    digitalWrite(MOTOR_PIN, LOW);
    analogReadResolution(12);
    analogSetPinAttenuation(GSR_PIN, ADC_11db);

    unsigned long waitStart = millis();
    while (!Serial && millis() - waitStart < 2000) delay(10);

    Wire.begin(SDA_PIN, SCL_PIN, I2C_HZ);
    Wire.setTimeOut(20);
    detectAll();
    hrHighPass.set(true, 0.7f, 100.0f);
    hrLowPass.set(false, 3.5f, 100.0f);
    printHeader();
    printStatus();
    mqttLink.begin();

    nextTickUs = micros();
    lastStatusMs = lastShtMs = lastInaMs = millis();
}

void loop() {
    while (Serial.available()) handleCommand(Serial.read());

    mqttLink.service();

    if (motorOffAt && (long)(millis() - motorOffAt) >= 0) setMotor(false);

    unsigned long nowUs = micros();
    if ((long)(nowUs - nextTickUs) < 0) return;
    nextTickUs += TICK_US;
    if ((long)(nowUs - nextTickUs) > (long)(4 * TICK_US)) {
        overrun++;
        nextTickUs = nowUs + TICK_US;
    }

    unsigned long nowMs = millis();
    if (hasMpu) readMpu();
    if (hasMax) readMax();
    gsrMv = readGsrMv();   // selalu dikirim walau deteksi gagal, buat debug
    if (hasSht && nowMs - lastShtMs >= SHT_PERIOD_MS) { lastShtMs = nowMs; updateSht(); }
    if (hasIna && nowMs - lastInaMs >= INA_PERIOD_MS) { lastInaMs = nowMs; readIna(); }

    mqttLink.publishTelemetry(nowMs, gsrMv, tempC, hrNow > 0.0f ? hrNow : NAN, motorOn);

    Serial.printf("D,%lu,%lu,%lu,%.4f,%.4f,%.4f,%.2f,%.2f,%.2f,%.0f,%.2f,%.1f,%.3f,%.2f,%.1f,%.1f,%d\n",
                  nowMs, ir, red, ax, ay, az, gx, gy, gz, gsrMv, tempC, rh,
                  vbus, shuntMv, iMa, pMw, motorOn);

    if (nowMs - lastStatusMs >= STATUS_MS) {
        lastStatusMs = nowMs;
        printStatus();
    }
}
