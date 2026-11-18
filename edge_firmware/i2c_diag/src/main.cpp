// SUAKA I2C diagnostic: menentukan perangkat mana yang gagal di bus I2C.
// Bukan firmware produksi. Tidak ada AI, tidak ada kalibrasi.
//
// Perintah serial (ketik satu karakter lalu Enter di monitor):
//   1 = polling MAX30102 tiap 1 ms   (perilaku firmware utama)
//   2 = polling MAX30102 tiap 10 ms  (default)
//   3 = polling MAX30102 tiap 20 ms
#include <Arduino.h>
#include <Wire.h>
#include "MAX30105.h"

constexpr int SDA_PIN = 5;  // XIAO ESP32-S3 D4
constexpr int SCL_PIN = 6;  // XIAO ESP32-S3 D5
constexpr uint32_t I2C_HZ = 100000;

constexpr uint8_t ADDR_MAX30102 = 0x57;
constexpr uint8_t ADDR_MPU6050 = 0x68;
constexpr uint8_t ADDR_SHT31 = 0x44;
constexpr uint8_t ADDR_INA219 = 0x40;

MAX30105 ppg;
bool ppgReady = false;
uint32_t pollMs = 10;

uint32_t failMax = 0, failMpu = 0, failSht = 0, failIna = 0;
uint16_t lastInaConfig = 0;

const char* level(int pin) { return digitalRead(pin) == HIGH ? "HIGH" : "LOW"; }

// Bebaskan bus kalau ada perangkat yang menahan SDA tetap LOW.
void busClear() {
  pinMode(SDA_PIN, INPUT_PULLUP);
  pinMode(SCL_PIN, INPUT_PULLUP);
  delay(5);
  Serial.printf("[BUS] sebelum clear: SDA=%s SCL=%s\n", level(SDA_PIN), level(SCL_PIN));
  for (int i = 0; i < 9; i++) {
    pinMode(SCL_PIN, OUTPUT);
    digitalWrite(SCL_PIN, LOW);
    delayMicroseconds(10);
    pinMode(SCL_PIN, INPUT_PULLUP);
    delayMicroseconds(10);
  }
  pinMode(SDA_PIN, OUTPUT);  // kondisi STOP: SDA naik saat SCL HIGH
  digitalWrite(SDA_PIN, LOW);
  delayMicroseconds(10);
  pinMode(SCL_PIN, INPUT_PULLUP);
  delayMicroseconds(10);
  pinMode(SDA_PIN, INPUT_PULLUP);
  delay(5);
  Serial.printf("[BUS] sesudah clear: SDA=%s SCL=%s\n", level(SDA_PIN), level(SCL_PIN));
}

bool readRegs(uint8_t addr, uint8_t reg, uint8_t* buf, uint8_t n) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(addr, n) != n) return false;
  for (uint8_t i = 0; i < n; i++) buf[i] = Wire.read();
  return true;
}

bool probeMax() {
  uint8_t v = 0;
  return readRegs(ADDR_MAX30102, 0xFF, &v, 1) && v == 0x15;  // part ID
}

bool probeMpu() {
  uint8_t v = 0;
  return readRegs(ADDR_MPU6050, 0x75, &v, 1) && v == 0x68;  // WHO_AM_I
}

bool probeSht() {
  Wire.beginTransmission(ADDR_SHT31);
  Wire.write(0xF3);  // read status register
  Wire.write(0x2D);
  if (Wire.endTransmission() != 0) return false;
  delay(2);
  if (Wire.requestFrom(ADDR_SHT31, (uint8_t)3) != 3) return false;
  Wire.read();
  Wire.read();
  Wire.read();
  return true;
}

bool probeIna() {
  uint8_t b[2] = {0, 0};
  if (!readRegs(ADDR_INA219, 0x00, b, 2)) return false;
  lastInaConfig = (static_cast<uint16_t>(b[0]) << 8) | b[1];  // default 0x399F
  return true;
}

void initialProbe() {
  const uint8_t addrs[] = {ADDR_MAX30102, ADDR_MPU6050, ADDR_SHT31, ADDR_INA219};
  const char* names[] = {"MAX30102", "MPU6050", "SHT31", "INA219"};
  Serial.println("[SCAN] probe panjang-nol (cara scan biasa):");
  for (int i = 0; i < 4; i++) {
    Wire.beginTransmission(addrs[i]);
    Serial.printf("[SCAN]   %-8s 0x%02X: %s\n", names[i], addrs[i],
                  Wire.endTransmission() == 0 ? "ACK" : "NACK");
  }
  Serial.println("[PROBE] baca register ID x20 per perangkat:");
  int okMax = 0, okMpu = 0, okSht = 0, okIna = 0;
  for (int i = 0; i < 20; i++) {
    okMax += probeMax();
    okMpu += probeMpu();
    okSht += probeSht();
    okIna += probeIna();
    delay(50);
  }
  Serial.printf("[PROBE]   MAX30102 %d/20 | MPU6050 %d/20 | SHT31 %d/20 | INA219 %d/20\n",
                okMax, okMpu, okSht, okIna);
  Serial.printf("[PROBE]   INA219 config=0x%04X (default 0x399F)\n", lastInaConfig);
}

void setup() {
  Serial.begin(115200);
  delay(2000);
  Serial.println();
  Serial.println("=== SUAKA I2C DIAG ===");
  busClear();
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(I2C_HZ);
  initialProbe();

  ppgReady = ppg.begin(Wire, I2C_HZ, ADDR_MAX30102);
  Serial.printf("[PPG] begin: %s\n", ppgReady ? "OK" : "FAIL");
  if (ppgReady) {
    ppg.setup(0x3F, 4, 2, 400, 411, 16384);  // sama dengan firmware utama
    ppg.setPulseAmplitudeRed(0x0A);
    ppg.setPulseAmplitudeGreen(0);
  }
  Wire.setClock(I2C_HZ);
  Serial.println("[DIAG] mulai streaming. Letakkan jari di sensor setelah 20 detik.");
}

void loop() {
  static uint32_t lastPoll = 0, lastReport = 0, samples = 0, zeros = 0;
  static long irMin = 0x7FFFFFFF, irMax = 0, lastIr = 0;

  if (Serial.available()) {
    const char c = Serial.read();
    if (c == '1') pollMs = 1;
    if (c == '2') pollMs = 10;
    if (c == '3') pollMs = 20;
  }

  const uint32_t now = millis();
  if (ppgReady && now - lastPoll >= pollMs) {
    lastPoll = now;
    ppg.check();
    while (ppg.available()) {
      lastIr = ppg.getIR();
      if (lastIr == 0) zeros++;
      if (lastIr < irMin) irMin = lastIr;
      if (lastIr > irMax) irMax = lastIr;
      samples++;
      ppg.nextSample();
    }
  }

  if (now - lastReport >= 1000) {
    lastReport = now;
    if (!probeMax()) failMax++;
    if (!probeMpu()) failMpu++;
    if (!probeSht()) failSht++;
    if (!probeIna()) failIna++;
    Serial.printf(
        "[DIAG] t=%lus poll=%lums ppg_sps=%lu ir_zero=%lu ir=%ld (%ld..%ld) | "
        "gagal MAX=%lu MPU=%lu SHT=%lu INA=%lu | ina_cfg=0x%04X\n",
        static_cast<unsigned long>(now / 1000), static_cast<unsigned long>(pollMs),
        static_cast<unsigned long>(samples), static_cast<unsigned long>(zeros),
        lastIr, irMin == 0x7FFFFFFF ? 0L : irMin, irMax,
        static_cast<unsigned long>(failMax), static_cast<unsigned long>(failMpu),
        static_cast<unsigned long>(failSht), static_cast<unsigned long>(failIna),
        lastInaConfig);
    samples = 0;
    zeros = 0;
    irMin = 0x7FFFFFFF;
    irMax = 0;
  }
}