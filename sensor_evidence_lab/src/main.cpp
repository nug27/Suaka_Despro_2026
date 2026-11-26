/*
  SUAKA evidence firmware (XIAO ESP32S3 Plus) - UI menu di serial monitor

  Tujuan: kumpulkan BUKTI EMPIRIS tiap tahap pembacaan sensor, dari level pin,
  register mentah, sampai angka yang dipakai firmware lain. Firmware ini sengaja
  TIDAK memproses data (tanpa filter, tanpa retry tersembunyi, tanpa simulator):
  konversi satuan & output akhir (HR, SpO2, SOC, µS) dihitung di
  tools/analyze_evidence.py supaya tiap langkah bisa diaudit.

  Cara pakai: buka `pio device monitor` (filter log2file + time aktif di platformio.ini),
  ketik perintah lalu ENTER. Selama tes, layar hanya menampilkan ringkasan 1 baris/detik;
  data mentah disimpan di PSRAM lalu di-dump setelah tes selesai (masuk ke file log).

  Pin hasil probe PCB (sama dengan suaka_hw_logger):
    I2C SDA = D4 (GPIO5), SCL = D5 (GPIO6), 100 kHz
      INA219 0x40, SHT31 0x44, MAX30102 0x57, MPU6050 0x68
    GSR   = D0 (GPIO1, ADC1_CH0)
    MOTOR = D8 (GPIO7)
  WiFi dimatikan supaya tidak mengganggu ADC / suplai.

  Format data (dump, 1 baris per record, t = micros() saat baca):
    B,<jenis>,...                 diagnosa (pin, scan I2C, ID, readback config, uji idle INA)
    F,t,seq,red,ir,wr,ovf,rd,k    1 sampel FIFO MAX30102 (18-bit mentah), k = urutan di burst
    X,t,temp_int,temp_frac,int1,int2   suhu die + status interrupt MAX30102 (1 Hz)
    M,t,ax,ay,az,tmp,gx,gy,gz,ok,dur_us   register mentah MPU6050 int16 (100 Hz)
    T,t,hex6,ok,dur_us            6 byte mentah SHT31 (T msb,lsb,crc, RH msb,lsb,crc) 4 Hz
    U,t,status,ok                 status register SHT31 (1 Hz)
    P,t,ack,cfg,shunt,bus,power,current,cal,dur_us   register mentah INA219 (10 Hz, -1 = gagal)
    G,t,raw_mean,raw_min,raw_max,mv_mean,mv_min,mv_max  ADC GSR, 4 sampel (50 Hz)
    Q,t,sda,scl,motor,heap,chip_c,loop_max_us,i2c_err,overrun   level pin & kesehatan (10 Hz)
    E,t,<modul>,<kode>            error I2C (kode Wire.endTransmission, 99 = byte kurang)
    R,<kunci>,<nilai>             referensi yang diketik user (hr, room, vbat, skint, note)
    #BEGIN/#DUMP/#END,<fase>,...  penanda fase
*/

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include "driver/gpio.h"
#include "driver/rtc_io.h"

#define SDA_PIN   5
#define SCL_PIN   6
#define GSR_PIN   1
#define MOTOR_PIN 7

#define ADDR_INA219   0x40
#define ADDR_SHT31    0x44
#define ADDR_MAX30102 0x57
#define ADDR_MPU6050  0x68

const uint32_t I2C_HZ = 100000;
const unsigned long TICK_US = 10000;   // 100 Hz loop sampling
const uint16_t INA_CFG = 0x0B9F;       // sama dengan suaka_hw_logger: 16 V, PGA/2, 12-bit, kontinu
const int FINGER_IR = 50000;           // ambang "jari terdeteksi" (sama dengan GUI)

// Konfigurasi MAX30102 yang bisa dipilih (perintah `cfg`), supaya sensor bisa diuji persis
// seperti firmware yang dipakai:
//  logger : suaka_hw_logger      -> FIFO 0x1F (avg 1), SpO2 0x27 (4096 nA, 100 sps, 411 us), LED 0x24/0x24
//  teman  : suaka_sensor_ai      -> SparkFun setup(0x3F, 4, 2, 400, 411, 16384) + setPulseAmplitudeRed(0x0A)
//           = FIFO 0x5F (avg 4, rollover), SpO2 0x6F (16384 nA, 400 sps, 411 us), LED red 0x0A, IR 0x3F
//           -> 400/4 = 100 sampel/detik masuk FIFO
struct MaxCfg {
    const char *name;
    uint8_t fifo, spo2, ledRed, ledIr;
};
MaxCfg CFG_LOGGER = {"logger", 0x1F, 0x27, 0x24, 0x24};
MaxCfg CFG_TEMAN = {"teman", 0x5F, 0x6F, 0x0A, 0x3F};
MaxCfg maxCfg = CFG_LOGGER;

void printMaxCfg() {
    Serial.printf("B,MAXCFG,%s,%d,%d,%d,%d\n", maxCfg.name, maxCfg.fifo, maxCfg.spo2, maxCfg.ledRed, maxCfg.ledIr);
    Serial.printf("   MAX30102 cfg '%s': FIFO 0x%02X, SpO2 0x%02X, LED red 0x%02X, IR 0x%02X\n", maxCfg.name,
                  maxCfg.fifo, maxCfg.spo2, maxCfg.ledRed, maxCfg.ledIr);
}

bool hasMpu, hasMax, hasSht, hasIna;
uint32_t i2cErr = 0, overrun = 0, loopMaxUs = 0, maxSeq = 0;
bool motorOn = false;
unsigned long motorOffAt = 0;
bool maxTempPending = false, shtPending = false;
int pendingLed = -1;   // arus LED IR yang menunggu ditulis di tick berikutnya (ledsweep)


// ---------------- Buffer rekaman (PSRAM) ----------------
enum : uint8_t { R_F, R_X, R_M, R_T, R_U, R_P, R_G, R_Q, R_E, R_L, R_K, R_W };
// R_L = perubahan arus LED, R_K = penanda segmen, R_W = HR smartwatch yang diketik saat tes
const int MAX_SEG = 12;
char segNames[MAX_SEG][16];
struct Rec {
    uint32_t t;
    uint8_t type;
    int32_t v[9];
};
Rec *recBuf = nullptr;
uint32_t recCap = 0, recN = 0;
bool recording = false, recFull = false;

void rec(uint8_t type, uint32_t t, std::initializer_list<int32_t> vals) {
    if (!recording) return;
    if (recN >= recCap) { recFull = true; return; }
    Rec &r = recBuf[recN++];
    r.t = t;
    r.type = type;
    int i = 0;
    for (int32_t v : vals) if (i < 9) r.v[i++] = v;
}

// Nilai terakhir untuk ringkasan live
struct Live {
    int32_t ir = 0, red = 0, irMin = INT32_MAX, irMax = 0;
    int32_t ax = 0, ay = 0, az = 0;
    float tempC = NAN, rh = NAN, gsrMv = NAN;
    int32_t inaCfg = -1, inaBus = -1, inaShunt = -1, inaAck = 0;
    uint32_t nF = 0, nM = 0, nG = 0, nT = 0, nP = 0;
} live;

// ---------------- I2C helper (tanpa retry, error dicatat) ----------------
const char *MOD_NAMES[] = {"MPU", "MAX", "SHT", "INA"};
void logErr(int mod, int code) {
    i2cErr++;
    if (recording) rec(R_E, micros(), {mod, code});
}

bool readRegs(uint8_t addr, uint8_t reg, uint8_t *buf, uint8_t n, int mod) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    int e = Wire.endTransmission(false);
    if (e != 0) { logErr(mod, e); return false; }
    if (Wire.requestFrom(addr, n) != n) { logErr(mod, 99); return false; }
    for (uint8_t i = 0; i < n; i++) buf[i] = Wire.read();
    return true;
}

int readReg8(uint8_t addr, uint8_t reg, int mod) {
    uint8_t v;
    return readRegs(addr, reg, &v, 1, mod) ? v : -1;
}

bool writeReg(uint8_t addr, uint8_t reg, uint8_t val) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    Wire.write(val);
    return Wire.endTransmission() == 0;
}

bool writeReg16(uint8_t addr, uint8_t reg, uint16_t val) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    Wire.write(val >> 8);
    Wire.write(val & 0xFF);
    return Wire.endTransmission() == 0;
}

// INA219: pointer write lalu read terpisah (STOP di antaranya), sesuai datasheet
int32_t readIna16(uint8_t reg) {
    Wire.beginTransmission(ADDR_INA219);
    Wire.write(reg);
    int e = Wire.endTransmission();
    if (e != 0) { logErr(3, e); return -1; }
    if (Wire.requestFrom((uint8_t)ADDR_INA219, (uint8_t)2) != 2) { logErr(3, 99); return -1; }
    uint16_t v = (uint16_t)Wire.read() << 8;
    v |= Wire.read();
    return v;
}

bool ack(uint8_t addr) {
    Wire.beginTransmission(addr);
    return Wire.endTransmission() == 0;
}

// ---------------- Diagnosa ----------------
// Level pin I2C SEBELUM Wire aktif: tanpa pull internal, dengan pulldown internal (~45k),
// dan tegangan analog. Tetap HIGH dengan pulldown -> ada pull-up eksternal.
void pinProbe(const char *name, int gpio) {
    pinMode(gpio, INPUT);
    delay(2);
    int lvl = digitalRead(gpio);
    pinMode(gpio, INPUT_PULLDOWN);
    delay(2);
    int lvlPd = digitalRead(gpio);
    pinMode(gpio, INPUT);
    delay(2);
    uint32_t mv = 0;
    for (int i = 0; i < 16; i++) mv += analogReadMilliVolts(gpio);
    mv /= 16;
    // PENTING: analogRead memindahkan pin ke mux RTC/ADC; tanpa ini Wire.begin() tidak bisa
    // menggerakkan SDA/SCL dan scan I2C menggantung (terbukti 2026-11-18: macet di "Scan I2C").
    rtc_gpio_deinit((gpio_num_t)gpio);
    pinMode(gpio, INPUT);
    Serial.printf("B,PIN,%s,%d,%d,%d,%lu\n", name, gpio, lvl, lvlPd, mv);
    bool ok = lvl && lvlPd && mv > 2800;
    Serial.printf("   %-3s GPIO%d : %s, %lu mV  -> %s\n", name, gpio, lvl ? "HIGH" : "LOW", mv,
                  ok ? "OK (ada pull-up eksternal)" : "MASALAH (tidak ada pull-up / tertarik ke GND)");
}

void dumpRegs(const char *mod, uint8_t addr, const uint8_t *regs, int n, int modId) {
    for (int i = 0; i < n; i++)
        Serial.printf("B,REG,%s,0x%02X,%d\n", mod, regs[i], readReg8(addr, regs[i], modId));
}

bool initMax() {
    writeReg(ADDR_MAX30102, 0x09, 0x40);  // reset
    delay(10);
    writeReg(ADDR_MAX30102, 0x02, 0xE0);  // interrupt A_FULL, PPG_RDY, ALC_OVF (status dibaca 1 Hz)
    writeReg(ADDR_MAX30102, 0x03, 0x02);  // DIE_TEMP_RDY
    writeReg(ADDR_MAX30102, 0x08, maxCfg.fifo);
    writeReg(ADDR_MAX30102, 0x0A, maxCfg.spo2);
    writeReg(ADDR_MAX30102, 0x0C, maxCfg.ledRed);
    writeReg(ADDR_MAX30102, 0x0D, maxCfg.ledIr);
    writeReg(ADDR_MAX30102, 0x04, 0x00);
    writeReg(ADDR_MAX30102, 0x05, 0x00);
    writeReg(ADDR_MAX30102, 0x06, 0x00);
    writeReg(ADDR_MAX30102, 0x09, 0x03);  // mode SpO2 (red + IR)
    readReg8(ADDR_MAX30102, 0x00, 1);
    readReg8(ADDR_MAX30102, 0x01, 1);
    const uint8_t regs[] = {0x02, 0x03, 0x08, 0x09, 0x0A, 0x0C, 0x0D, 0xFE, 0xFF};
    dumpRegs("MAX", ADDR_MAX30102, regs, sizeof(regs), 1);
    int id = readReg8(ADDR_MAX30102, 0xFF, 1), mode = readReg8(ADDR_MAX30102, 0x09, 1);
    Serial.printf("   MAX30102 : PART_ID=0x%02X (harus 0x15), MODE=0x%02X (harus 0x03) -> %s\n", id, mode,
                  id == 0x15 && mode == 0x03 ? "OK" : "MASALAH");
    printMaxCfg();
    maxSeq = 0;
    return id == 0x15 && mode == 0x03;
}

bool initMpu() {
    int who = readReg8(ADDR_MPU6050, 0x75, 0);
    writeReg(ADDR_MPU6050, 0x6B, 0x01);   // bangun, clock gyro X
    writeReg(ADDR_MPU6050, 0x19, 0x09);   // sample rate 1 kHz/(1+9) = 100 Hz
    writeReg(ADDR_MPU6050, 0x1A, 0x03);   // DLPF ~44 Hz
    writeReg(ADDR_MPU6050, 0x1B, 0x00);   // gyro +-250 dps (131 LSB/dps)
    writeReg(ADDR_MPU6050, 0x1C, 0x00);   // accel +-2 g (16384 LSB/g)
    const uint8_t regs[] = {0x19, 0x1A, 0x1B, 0x1C, 0x6B, 0x75};
    dumpRegs("MPU", ADDR_MPU6050, regs, sizeof(regs), 0);
    Serial.printf("   MPU6050  : WHO_AM_I=0x%02X (asli 0x68) -> %s\n", who,
                  who == 0x68 ? "OK" : (who > 0 ? "KLON/BEDA CHIP" : "MASALAH"));
    return who > 0;
}

int32_t readShtStatus() {
    Wire.beginTransmission(ADDR_SHT31);
    Wire.write(0xF3); Wire.write(0x2D);
    int e = Wire.endTransmission();
    if (e != 0) { logErr(2, e); return -1; }
    if (Wire.requestFrom((uint8_t)ADDR_SHT31, (uint8_t)3) != 3) { logErr(2, 99); return -1; }
    uint16_t v = (uint16_t)Wire.read() << 8;
    v |= Wire.read();
    Wire.read();
    return v;
}

bool initSht() {
    Wire.beginTransmission(ADDR_SHT31);   // soft reset
    Wire.write(0x30); Wire.write(0xA2);
    bool ok = Wire.endTransmission() == 0;
    delay(2);
    Wire.beginTransmission(ADDR_SHT31);   // clear status
    Wire.write(0x30); Wire.write(0x41);
    Wire.endTransmission();
    int32_t st = readShtStatus();
    Serial.printf("B,REG,SHT,status,%ld\n", st);
    Serial.printf("   SHT31    : status=0x%04lX, heater=%s -> %s\n", st, st >= 0 && (st >> 13 & 1) ? "ON" : "off",
                  ok && st >= 0 ? "OK" : "MASALAH");
    return ok;
}

void triggerSht() {
    Wire.beginTransmission(ADDR_SHT31);
    Wire.write(0x24); Wire.write(0x00);   // single shot, high repeatability, tanpa clock stretch
    int e = Wire.endTransmission();
    shtPending = e == 0;
    if (e) logErr(2, e);
}

// Uji apakah INA219 kehilangan config saat bus diam (gejala VCC tidak tersambung)
void inaIdleTest() {
    const int idles[] = {0, 1, 2, 5, 10, 20, 50, 100};
    int lost = -1;
    for (int ms : idles) {
        bool w = writeReg16(ADDR_INA219, 0x00, INA_CFG);
        delay(ms);
        bool a = ack(ADDR_INA219);
        int32_t c = readIna16(0x00);
        Serial.printf("B,INAIDLE,%d,%d,%d,%ld\n", ms, w, a, c);
        if (lost < 0 && (!a || c != INA_CFG)) lost = ms;
    }
    writeReg16(ADDR_INA219, 0x00, INA_CFG);
    if (lost < 0) Serial.println("   INA219 idle : CONFIG tetap tersimpan sampai 100 ms diam -> OK (suplai VCC stabil)");
    else Serial.printf("   INA219 idle : CONFIG hilang/NACK setelah bus diam %d ms -> MASALAH (VCC INA219 tidak tersuplai?)\n", lost);
}

bool initIna() {
    int32_t before = readIna16(0x00);
    Serial.printf("B,REG,INA,0x00_before,%ld\n", before);
    bool w = writeReg16(ADDR_INA219, 0x00, INA_CFG);
    int32_t after = readIna16(0x00);
    Serial.printf("B,REG,INA,0x00_after,%ld\n", after);
    for (uint8_t r = 1; r <= 5; r++) Serial.printf("B,REG,INA,0x%02X,%ld\n", r, readIna16(r));
    int32_t bus = readIna16(0x02);
    Serial.printf("   INA219   : CONFIG awal=0x%04lX, tulis 0x%04X -> baca 0x%04lX %s; bus=%.3f V\n", before, INA_CFG,
                  after, after == INA_CFG ? "OK" : "GAGAL", bus >= 0 ? (bus >> 3) * 0.004f : -1.0f);
    inaIdleTest();
    return w;
}

void gsrDiag() {
    const int n = 200;
    double s = 0, s2 = 0, smv = 0;
    int mn = 4095, mx = 0;
    for (int i = 0; i < n; i++) {
        int v = analogRead(GSR_PIN);
        s += v; s2 += (double)v * v;
        mn = min(mn, v); mx = max(mx, v);
        smv += analogReadMilliVolts(GSR_PIN);
        delayMicroseconds(500);
    }
    double mean = s / n;
    Serial.printf("B,GSR,%.1f,%.2f,%d,%d,%.1f\n", mean, sqrt(s2 / n - mean * mean), mn, mx, smv / n);
    Serial.printf("   GSR D0   : %.0f mV (ADC %.0f, min %d max %d) -> %s\n", smv / n, mean, mn, mx,
                  (mn > 150 && mx < 3900) ? "dalam rentang" : "MASALAH (pin floating / mentok)");
}

void diag() {
    Serial.println("#BEGIN,diag,0,0");
    Serial.println("\n===== DIAGNOSA PIN & I2C =====");
    Serial.printf("I,chip %s rev %d, cpu %lu MHz, flash %lu B, psram %lu B, sdk %s\n", ESP.getChipModel(),
                  ESP.getChipRevision(), ESP.getCpuFreqMHz(), ESP.getFlashChipSize(), ESP.getPsramSize(),
                  ESP.getSdkVersion());
    // Alasan reset terakhir: bukti kenapa board reboot (brownout = tegangan drop, panic = crash, dll.)
    static const char *RR[] = {"unknown", "poweron", "ext_pin", "software", "panic_crash", "int_watchdog",
                               "task_watchdog", "watchdog", "deepsleep", "BROWNOUT_tegangan_drop", "sdio"};
    int rr = (int)esp_reset_reason();
    Serial.printf("B,RESET,%d,%s,%lu\n", rr, rr >= 0 && rr <= 10 ? RR[rr] : "?", millis());
    Serial.printf("   Reset terakhir: %s (uptime %lu ms)%s\n", rr >= 0 && rr <= 10 ? RR[rr] : "?", millis(),
                  rr == 9 ? "  -> SUPLAI TURUN! cek kabel baterai/INA (short?)" :
                  (rr == 4 || rr == 5 || rr == 6 || rr == 7) ? "  -> firmware crash/watchdog" : "");
    Wire.end();
    pinProbe("SDA", SDA_PIN);
    pinProbe("SCL", SCL_PIN);
    Serial.printf("B,PIN,MOTOR,%d,%d,-1,-1\n", MOTOR_PIN, gpio_get_level((gpio_num_t)MOTOR_PIN));
    Wire.begin(SDA_PIN, SCL_PIN, I2C_HZ);
    Wire.setTimeOut(20);

    int found = 0;
    Serial.print("   Scan I2C : ");
    for (uint8_t a = 0x08; a < 0x78; a++) {
        Wire.beginTransmission(a);
        int e = Wire.endTransmission();
        if (e == 0) { Serial.printf("0x%02X ", a); found++; }
    }
    Serial.println();
    for (uint8_t a = 0x08; a < 0x78; a++) {
        Wire.beginTransmission(a);
        int e = Wire.endTransmission();
        if (e == 0 || e != 2) Serial.printf("B,SCAN,0x%02X,%d\n", a, e);
    }
    Serial.printf("B,SCANCOUNT,%d\n", found);
    const uint8_t addrs[] = {ADDR_INA219, ADDR_SHT31, ADDR_MAX30102, ADDR_MPU6050};
    const char *names[] = {"INA219", "SHT31", "MAX30102", "MPU6050"};
    for (int i = 0; i < 4; i++) {
        int ok = 0;
        for (int k = 0; k < 100; k++) ok += ack(addrs[i]);
        Serial.printf("B,ACK100,0x%02X,%d\n", addrs[i], ok);
        Serial.printf("   %-8s 0x%02X : ACK %d/100 %s\n", names[i], addrs[i], ok, ok == 100 ? "OK" : "MASALAH");
    }
    hasMpu = ack(ADDR_MPU6050) && initMpu();
    hasMax = ack(ADDR_MAX30102) && initMax();
    hasSht = ack(ADDR_SHT31) && initSht();
    hasIna = ack(ADDR_INA219);
    if (hasIna) initIna();
    else Serial.println("   INA219   : tidak menjawab di 0x40 -> MASALAH");
    gsrDiag();
    Serial.printf("B,FOUND,%d,%d,%d,%d\n", hasMpu, hasMax, hasSht, hasIna);
    Serial.println("#END,diag");
    Serial.println("===== selesai, ketik 'help' untuk menu =====\n");
    if (hasSht) triggerSht();
}

// ---------------- Sampling ----------------
void readMax() {
    uint8_t p[3];   // FIFO_WR_PTR, OVF_COUNTER, FIFO_RD_PTR (0x04..0x06)
    if (!readRegs(ADDR_MAX30102, 0x04, p, 3, 1)) return;
    int n = (p[0] - p[2]) & 0x1F;
    uint32_t t = micros();
    for (int k = 0; k < n; k++) {
        uint8_t b[6];
        if (!readRegs(ADDR_MAX30102, 0x07, b, 6, 1)) return;
        int32_t red = (((uint32_t)b[0] << 16) | ((uint32_t)b[1] << 8) | b[2]) & 0x3FFFF;
        int32_t ir  = (((uint32_t)b[3] << 16) | ((uint32_t)b[4] << 8) | b[5]) & 0x3FFFF;
        rec(R_F, t, {(int32_t)maxSeq++, red, ir, p[0], p[1], p[2], k});
        live.ir = ir; live.red = red;
        live.irMin = min(live.irMin, ir); live.irMax = max(live.irMax, ir);
        live.nF++;
    }
}

// Tulis LED IR + verifikasi readback. Gagal: E,MAX,<200+kode Wire>, readback beda: E,MAX,<301+n>.
void applyPendingLed() {
    if (pendingLed < 0) return;
    int v = pendingLed, rb = -1;
    pendingLed = -1;
    for (int attempt = 0; attempt < 3; attempt++) {
        Wire.beginTransmission(ADDR_MAX30102);
        Wire.write(0x0D);
        Wire.write(v);
        int e = Wire.endTransmission();
        if (e) logErr(1, 200 + e);
        rb = readReg8(ADDR_MAX30102, 0x0D, 1);
        if (rb == v) break;
        logErr(1, 301 + attempt);
    }
    rec(R_L, micros(), {v, rb});
    Serial.printf("  LED IR tulis 0x%02X -> readback 0x%02X %s\n", v, rb & 0xFF, rb == v ? "OK" : "GAGAL");
}

void maxSlow() {
    if (maxTempPending) {
        int ti = readReg8(ADDR_MAX30102, 0x1F, 1);
        int tf = readReg8(ADDR_MAX30102, 0x20, 1);
        int s1 = readReg8(ADDR_MAX30102, 0x00, 1);
        int s2 = readReg8(ADDR_MAX30102, 0x01, 1);
        rec(R_X, micros(), {(int8_t)ti, tf, s1, s2});
    }
    maxTempPending = writeReg(ADDR_MAX30102, 0x21, 0x01);
}

void readMpu() {
    uint8_t b[14];
    uint32_t t0 = micros();
    bool ok = readRegs(ADDR_MPU6050, 0x3B, b, 14, 0);
    int32_t dur = micros() - t0;
    if (!ok) { rec(R_M, t0, {0, 0, 0, 0, 0, 0, 0, 0, dur}); return; }
    auto s16 = [&](int i) { return (int32_t)(int16_t)((b[i] << 8) | b[i + 1]); };
    rec(R_M, t0, {s16(0), s16(2), s16(4), s16(6), s16(8), s16(10), s16(12), 1, dur});
    live.ax = s16(0); live.ay = s16(2); live.az = s16(4);
    live.nM++;
}

uint8_t shtCrc(const uint8_t *d) {
    uint8_t crc = 0xFF;
    for (int i = 0; i < 2; i++) {
        crc ^= d[i];
        for (int k = 0; k < 8; k++) crc = (crc & 0x80) ? (crc << 1) ^ 0x31 : crc << 1;
    }
    return crc;
}

void readSht() {
    uint32_t t0 = micros();
    if (shtPending) {
        uint8_t b[6] = {0};
        int n = Wire.requestFrom((uint8_t)ADDR_SHT31, (uint8_t)6);
        for (int i = 0; i < n && i < 6; i++) b[i] = Wire.read();
        if (n != 6) logErr(2, 99);
        int32_t dur = micros() - t0;
        rec(R_T, t0, {b[0], b[1], b[2], b[3], b[4], b[5], n == 6, dur});
        if (n == 6 && shtCrc(b) == b[2] && shtCrc(b + 3) == b[5]) {
            live.tempC = -45 + 175.0f * ((b[0] << 8) | b[1]) / 65535.0f;
            live.rh = 100.0f * ((b[3] << 8) | b[4]) / 65535.0f;
        }
        live.nT++;
    }
    triggerSht();
}

void readIna() {
    uint32_t t0 = micros();
    int a = ack(ADDR_INA219);
    int32_t r[6];
    for (uint8_t i = 0; i < 6; i++) r[i] = readIna16(i);
    rec(R_P, t0, {a, r[0], r[1], r[2], r[3], r[4], r[5], (int32_t)(micros() - t0)});
    live.inaAck = a; live.inaCfg = r[0]; live.inaShunt = r[1]; live.inaBus = r[2];
    live.nP++;
}

void readGsr() {
    uint32_t t0 = micros();
    int mn = 4095, mx = 0, mvmn = 9999, mvmx = 0;
    int32_t s = 0, smv = 0;
    for (int i = 0; i < 4; i++) {
        int v = analogRead(GSR_PIN);
        int mv = analogReadMilliVolts(GSR_PIN);
        s += v; smv += mv;
        mn = min(mn, v); mx = max(mx, v);
        mvmn = min(mvmn, mv); mvmx = max(mvmx, mv);
    }
    rec(R_G, t0, {s * 10 / 4, mn, mx, smv * 10 / 4, mvmn, mvmx});   // mean x10
    live.gsrMv = smv / 4.0f;
    live.nG++;
}

void health() {
    rec(R_Q, micros(), {gpio_get_level((gpio_num_t)SDA_PIN), gpio_get_level((gpio_num_t)SCL_PIN),
                        gpio_get_level((gpio_num_t)MOTOR_PIN), (int32_t)ESP.getFreeHeap(), (int32_t)(temperatureRead() * 10),
                        (int32_t)loopMaxUs, (int32_t)i2cErr, (int32_t)overrun});
    loopMaxUs = 0;
}

void setMotor(bool on, unsigned long ms = 0) {
    motorOn = on;
    motorOffAt = (on && ms) ? millis() + ms : 0;
    digitalWrite(MOTOR_PIN, on ? HIGH : LOW);
    Serial.printf("I,motor %s %lu ms t=%lu\n", on ? "ON" : "OFF", ms, micros());
}

// ---------------- Dump ----------------
void dumpRecords(const char *phase) {
    Serial.setTxTimeoutMs(3000);   // blok (jangan buang data) kalau laptop telat membaca
    Serial.printf("#DUMP,%s,%lu\n", phase, recN);
    for (uint32_t i = 0; i < recN; i++) {
        const Rec &r = recBuf[i];
        const int32_t *v = r.v;
        switch (r.type) {
            case R_F: Serial.printf("F,%lu,%ld,%ld,%ld,%ld,%ld,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3], v[4], v[5], v[6]); break;
            case R_X: Serial.printf("X,%lu,%ld,%ld,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3]); break;
            case R_M: Serial.printf("M,%lu,%ld,%ld,%ld,%ld,%ld,%ld,%ld,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]); break;
            case R_T: Serial.printf("T,%lu,%02lX%02lX%02lX%02lX%02lX%02lX,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]); break;
            case R_U: Serial.printf("U,%lu,%ld,%ld\n", r.t, v[0], v[1]); break;
            case R_P: Serial.printf("P,%lu,%ld,%ld,%ld,%ld,%ld,%ld,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]); break;
            case R_G: Serial.printf("G,%lu,%.1f,%ld,%ld,%.1f,%ld,%ld\n", r.t, v[0] / 10.0f, v[1], v[2], v[3] / 10.0f, v[4], v[5]); break;
            case R_Q: Serial.printf("Q,%lu,%ld,%ld,%ld,%ld,%.1f,%ld,%ld,%ld\n", r.t, v[0], v[1], v[2], v[3], v[4] / 10.0f, v[5], v[6], v[7]); break;
            case R_E: Serial.printf("E,%lu,%s,%ld\n", r.t, MOD_NAMES[v[0] & 3], v[1]); break;
            case R_L: Serial.printf("L,%lu,%ld,%ld\n", r.t, v[0], v[1]); break;
            case R_K: Serial.printf("K,%lu,%s\n", r.t, segNames[v[0] % MAX_SEG]); break;
            case R_W: Serial.printf("W,%lu,%.1f\n", r.t, v[0] / 10.0f); break;
        }
        if ((i & 255) == 255) delay(1);   // beri waktu USB CDC
    }
    Serial.printf("#END,%s\n", phase);
    Serial.flush();
    Serial.setTxTimeoutMs(250);
}

// ---------------- Tes ----------------
const char *instruksi(const char *phase) {
    if (!strcmp(phase, "idle"))     return "Lepas semua kontak: jangan sentuh MAX30102, lepas elektroda GSR, board diam di meja.";
    if (!strcmp(phase, "finger"))   return "Jari telunjuk menempel RINGAN di MAX30102, elektroda GSR di 2 jari lain, pakai smartwatch, diam. Ketik angka HR jam (mis. 95) + ENTER beberapa kali selama tes.";
    if (!strcmp(phase, "motion"))   return "Seperti finger, tapi gerakkan tangan pelan (angkat-turun) sesekali. Ketik HR jam beberapa kali.";
    if (!strcmp(phase, "motor"))    return "Board diam. Motor ON otomatis di detik 5-7, pulse 0.5 s di detik 12 (uji respons INA219).";
    if (!strcmp(phase, "skin"))     return "Tempel SHT31 rapat ke kulit pergelangan (tutup dari udara), tetap diam.";
    if (!strcmp(phase, "ledsweep")) return "Jari di MAX30102 diam. Arus LED IR berganti otomatis tiap 8 s (cari PI terbaik tanpa saturasi).";
    if (!strcmp(phase, "gsrcal"))   return "Kalibrasi GSR: ikuti segmen (lepas elektroda / pasang resistor), ENTER untuk lanjut segmen.";
    if (!strcmp(phase, "accel6"))   return "Kalibrasi accel 6 posisi: letakkan board diam di tiap posisi, ENTER untuk lanjut.";
    return "";
}

String readLineBlocking();
String lineBuf;   // ketikan user yang belum di-ENTER
bool pollLine(String &out, bool allowEmpty);

// Segmen:  manual = pindah segmen saat ENTER (maks `seconds` total);  ledSteps = sweep arus LED otomatis
struct TestOpt {
    const char *const *segs = nullptr;
    int nseg = 0;
    bool manual = false;
    const uint8_t *ledSteps = nullptr;
    int ledSegSec = 8;
};

void startSegment(int i, const TestOpt &o) {
    strncpy(segNames[i % MAX_SEG], o.segs[i], 15);
    segNames[i % MAX_SEG][15] = 0;
    rec(R_K, micros(), {i % MAX_SEG});
    // LED tidak ditulis di sini: dari luar jadwal tick, MAX30102 NACK alamat (kode 2) dan nilai
    // tidak tersimpan (bukti 2026-11-18). Ditulis di tick berikutnya tepat setelah FIFO dibaca.
    if (o.ledSteps) pendingLed = o.ledSteps[i];
    Serial.printf("\n  >> SEGMEN %d/%d: %s%s\n", i + 1, o.nseg, o.segs[i],
                  o.manual ? "   (ENTER = lanjut)" : "");
}

void runTest(const char *phase, int seconds, const TestOpt &o = TestOpt()) {
    if (!recBuf) { Serial.println("!! buffer rekaman tidak tersedia"); return; }
    Serial.printf("\n===== TES '%s' %d s =====\n  %s\n", phase, seconds, instruksi(phase));
    Serial.print("  Mulai dalam 3.. ");
    for (int i = 2; i >= 1; i--) { delay(1000); Serial.printf("%d.. ", i); }
    delay(1000);
    Serial.println("REKAM   (x + ENTER = batal; angka + ENTER = HR smartwatch saat ini)");

    recN = 0; recFull = false; recording = true;
    live = Live();
    i2cErr = overrun = loopMaxUs = 0;
    if (hasMax) {   // buang isi FIFO lama supaya sampel pertama = awal tes
        writeReg(ADDR_MAX30102, 0x04, 0); writeReg(ADDR_MAX30102, 0x05, 0); writeReg(ADDR_MAX30102, 0x06, 0);
    }
    uint32_t tStart = micros();
    Serial.printf("#BEGIN,%s,%d,%lu,%s\n", phase, seconds, tStart, maxCfg.name);
    rec(R_L, tStart, {maxCfg.ledIr, readReg8(ADDR_MAX30102, 0x0D, 1)});
    unsigned long nextTick = micros(), lastPrint = millis();
    uint32_t tick = 0;
    bool isMotor = !strcmp(phase, "motor");
    bool m1 = false, m2 = false, m3 = false;
    int seg = 0;
    uint32_t segStart = tStart;
    if (o.nseg) startSegment(0, o);
    lineBuf = "";

    while ((micros() - tStart) < (uint32_t)seconds * 1000000UL && !recFull) {
        String in;
        if (pollLine(in, o.manual)) {
            String l = in; l.toLowerCase();
            if (l == "x") { Serial.println("  dibatalkan"); break; }
            float hr = l.toFloat();
            if (hr >= 30 && hr <= 230) {
                rec(R_W, micros(), {(int32_t)(hr * 10)});
                Serial.printf("  HR jam %.0f bpm dicatat di t=%.1f s\n", hr, (micros() - tStart) / 1e6f);
            } else if (o.manual && l.length() == 0) {
                if (++seg >= o.nseg) break;
                startSegment(seg, o);
            }
        }
        if (o.ledSteps && (micros() - segStart) >= (uint32_t)o.ledSegSec * 1000000UL) {
            segStart = micros();
            if (++seg >= o.nseg) break;
            startSegment(seg, o);
        }
        float el = (micros() - tStart) / 1e6f;
        if (isMotor) {
            if (!m1 && el >= 5) { m1 = true; setMotor(true); }
            if (!m2 && el >= 7) { m2 = true; setMotor(false); }
            if (!m3 && el >= 12) { m3 = true; setMotor(true, 500); }
        }
        if (motorOffAt && (long)(millis() - motorOffAt) >= 0) setMotor(false);

        unsigned long now = micros();
        if ((long)(now - nextTick) < 0) continue;
        nextTick += TICK_US;
        if ((long)(now - nextTick) > (long)(4 * TICK_US)) { overrun++; nextTick = now + TICK_US; }
        uint32_t t0 = micros();
        if (hasMpu) readMpu();
        if (hasMax) { readMax(); applyPendingLed(); }
        if (tick % 2 == 0) readGsr();
        if (hasSht && tick % 25 == 0) readSht();
        if (hasIna && tick % 10 == 5) readIna();
        if (tick % 10 == 7) health();
        if (tick % 100 == 50) {
            if (hasMax) maxSlow();
            // Perintah status menimpa hasil ukur yang belum dibaca -> picu ulang pengukuran setelahnya
            // (bug 2026-11-18: 1 dari 4 baca SHT berisi status 0x0040, CRC 'gagal' 25 %)
            if (hasSht) { int32_t st = readShtStatus(); rec(R_U, micros(), {st, st >= 0}); triggerSht(); }
        }
        tick++;
        uint32_t d = micros() - t0;
        if (d > loopMaxUs) loopMaxUs = d;

        if (millis() - lastPrint >= 1000 && lineBuf.length() == 0) {   // jangan timpa ketikan user
            lastPrint += 1000;
            float amag = sqrtf((float)live.ax * live.ax + (float)live.ay * live.ay + (float)live.az * live.az) / 16384.0f;
            int32_t acpp = live.irMax >= live.irMin ? live.irMax - live.irMin : 0;
            float pi = live.ir > 0 ? 100.0f * acpp / live.ir : 0;
            Serial.printf("  [%s %2d/%ds] IR %6ld p-p %5ld PI~%.2f%% %s | T %.2fC RH %.1f%% | GSR %4.0fmV | INA ack%ld cfg %04lX bus %.3fV | |a| %.3fg | err%lu\n",
                          phase, (int)el, seconds, live.ir, acpp, pi,
                          live.ir > FINGER_IR ? "jari" : "----", live.tempC, live.rh, live.gsrMv, live.inaAck,
                          live.inaCfg & 0xFFFF, live.inaBus >= 0 ? (live.inaBus >> 3) * 0.004f : -1.0f, amag, i2cErr);
            live.irMin = INT32_MAX; live.irMax = 0;
        } else if (millis() - lastPrint >= 1000) {
            lastPrint += 1000;
        }
    }
    recording = false;
    if (motorOn) setMotor(false);
    // Kembalikan arus LED dengan init ulang penuh: writeReg tunggal di sini terbukti gagal (NACK)
    if (o.ledSteps && hasMax) initMax();
    if (recFull) Serial.println("!! buffer penuh, tes dipotong");
    Serial.printf("  selesai: %lu record, %lu error I2C, overrun %lu. Dump data...\n", recN, i2cErr, overrun);
    dumpRecords(phase);
    Serial.printf("  data '%s' tersimpan di log.\n", phase);
}

// ---------------- UI ----------------
void menu() {
    Serial.println();
    Serial.println("================ SUAKA EVIDENCE ================");
    Serial.println(" Ketik perintah lalu ENTER:");
    Serial.println("  0 / diag          diagnosa pin, scan I2C, register ID, uji idle INA219");
    Serial.println("  1 / idle [s]      tanpa kontak (default 30 s)");
    Serial.println("  2 / finger [s]    jari di MAX30102 + elektroda GSR (default 60 s)");
    Serial.println("  3 / motor [s]     motor + respons arus INA219 (default 20 s)");
    Serial.println("  4 / skin [s]      SHT31 ditempel kulit (default 60 s)");
    Serial.println("  5 / all           diag -> idle -> finger -> motor (ENTER tiap fase)");
    Serial.println("  6 / ledsweep      sweep arus LED IR 0x10..0xBF, 8 s/langkah, jari diam");
    Serial.println("  7 / gsrcal [R..]  kalibrasi GSR: open + resistor, mis. 'gsrcal 100k,470k,1M'");
    Serial.println("  8 / accel6        kalibrasi accel 6 posisi (+Z,-Z,+X,-X,+Y,-Y)");
    Serial.println("  9 / motion [s]    jari + gerakan pelan (uji gate gerak, default 60 s)");
    Serial.println("  cfg logger|teman  konfigurasi MAX30102 (teman = SparkFun setup firmware suaka_sensor_ai)");
    Serial.println("  led <0-255>       set arus LED IR (0x24 = ~7.2 mA, 0x3F = ~12.6 mA)");
    Serial.println("  hr 95,97          catat HR smartwatch (di luar tes). SAAT TES: ketik angka saja, mis. 95");
    Serial.println("  src / room 29.5,60 / vbat 3.95 / skint 34.2 / note <teks>   referensi lain");
    Serial.println("  m / on / off      motor pulse 0.5 s / ON / OFF");
    Serial.println("  help              menu ini   (saat tes: x = batal)");
    Serial.printf(" MAX cfg aktif: %s | buffer %lu record (~%lu s)\n", maxCfg.name, recCap, recCap / 280);
    Serial.println("=================================================");
}


// Baca karakter (echo ke layar karena pio monitor tidak echo); kembalikan baris saat ENTER
bool pollLine(String &out, bool allowEmpty = false) {
    while (Serial.available()) {
        char c = Serial.read();
        if (c == '\r' || c == '\n') {
            // ENTER kosong hanya diterima kalau diminta (CRLF -> pakai '\r' saja)
            if (!lineBuf.length() && !(allowEmpty && c == '\r')) continue;
            Serial.println();
            out = lineBuf;
            lineBuf = "";
            out.trim();
            return true;
        }
        if (c == 8 || c == 127) {
            if (lineBuf.length()) { lineBuf.remove(lineBuf.length() - 1); Serial.print("\b \b"); }
            continue;
        }
        lineBuf += c;
        Serial.print(c);
    }
    return false;
}

String readLineBlocking() {
    String s;
    while (Serial.available()) Serial.read();
    while (!pollLine(s, true)) delay(5);
    return s;
}

void waitEnter(const char *next) {
    Serial.printf("\n>> Siapkan fase '%s': %s\n>> Tekan ENTER kalau siap (ketik 'skip' untuk lewati)... ", next, instruksi(next));
    while (Serial.available()) Serial.read();
    while (true) {
        while (!Serial.available()) delay(5);
        char c = Serial.read();
        if (c == '\r' || c == '\n') { Serial.println(); return; }
        if (c == 's') { lineBuf = "skip"; Serial.println("skip"); while (Serial.available()) Serial.read(); return; }
    }
}

void refLine(const char *key, const String &val) {
    Serial.printf("R,%s,%s\n", key, val.c_str());
    Serial.printf("  referensi '%s' = %s dicatat\n", key, val.c_str());
}

void applyMaxCfg(const String &name) {
    if (name == "teman") maxCfg = CFG_TEMAN;
    else if (name == "logger") maxCfg = CFG_LOGGER;
    else { Serial.println("  pilihan: cfg logger | cfg teman"); return; }
    if (hasMax) initMax();
    else printMaxCfg();
}

void handle(String cmd) {
    String c = cmd;
    c.toLowerCase();
    int sp = c.indexOf(' ');
    String head = sp < 0 ? c : c.substring(0, sp);
    String arg = sp < 0 ? "" : cmd.substring(sp + 1);
    arg.trim();
    int secs = arg.toInt();

    if (head == "help" || head == "?" || head == "h") menu();
    else if (head == "0" || head == "diag") diag();
    else if (head == "1" || head == "idle") runTest("idle", secs > 0 ? secs : 30);
    else if (head == "2" || head == "finger") runTest("finger", secs > 0 ? secs : 60);
    else if (head == "9" || head == "motion") runTest("motion", secs > 0 ? secs : 60);
    else if (head == "3" || head == "motor") runTest("motor", secs > 0 ? secs : 20);
    else if (head == "4" || head == "skin") {
        runTest("skin", secs > 0 ? secs : 60);
        Serial.println(">> Kalau ada termometer, catat:  skint 34.2");
    }
    else if (head == "6" || head == "ledsweep") {
        static const uint8_t steps[] = {0x10, 0x1F, 0x24, 0x3F, 0x5F, 0x7F, 0xBF};
        static const char *names[] = {"led_0x10", "led_0x1F", "led_0x24", "led_0x3F", "led_0x5F", "led_0x7F", "led_0xBF"};
        TestOpt o; o.segs = names; o.nseg = 7; o.ledSteps = steps; o.ledSegSec = 8;
        runTest("ledsweep", 7 * 8 + 2, o);
    }
    else if (head == "7" || head == "gsrcal") {
        // segmen: open lalu tiap resistor yang disebut (default 100k, 1M); nama dipakai analyzer
        static String store[MAX_SEG];
        static const char *names[MAX_SEG];
        String list = arg.length() ? arg : String("100k,1M");
        int n = 0;
        store[n] = "open"; names[n] = store[n].c_str(); n++;
        while (list.length() && n < MAX_SEG) {
            int k = list.indexOf(',');
            String r = k < 0 ? list : list.substring(0, k);
            r.trim();
            store[n] = "R_" + r; names[n] = store[n].c_str(); n++;
            list = k < 0 ? "" : list.substring(k + 1);
        }
        Serial.println("  Pasang resistor ANTARA 2 elektroda GSR (pengganti kulit). Tiap segmen tunggu angka stabil ~10 s.");
        TestOpt o; o.segs = names; o.nseg = n; o.manual = true;
        runTest("gsrcal", 180, o);
    }
    else if (head == "8" || head == "accel6") {
        static const char *names[] = {"pos_+Z_atas", "pos_-Z_bawah", "pos_+X_atas", "pos_-X_bawah", "pos_+Y_atas", "pos_-Y_bawah"};
        Serial.println("  Tiap posisi: sumbu yang disebut menghadap ke ATAS/BAWAH, board diam di meja ~5 s, lalu ENTER.");
        TestOpt o; o.segs = names; o.nseg = 6; o.manual = true;
        runTest("accel6", 180, o);
    }
    else if (head == "5" || head == "all") {
        diag();
        const char *ph[] = {"idle", "finger", "motor"};
        const int du[] = {30, 60, 20};
        for (int i = 0; i < 3; i++) {
            lineBuf = "";
            waitEnter(ph[i]);
            if (lineBuf == "skip") { lineBuf = ""; continue; }
            runTest(ph[i], du[i]);
            if (i == 1) {
                Serial.print(">> HR smartwatch rata-rata selama tes (mis. 95,97), ENTER (kosong = lewati): ");
                String hr = readLineBlocking();
                if (hr.length() && hr != "-") refLine("hr", hr);
            }
        }
        Serial.println("\n>> SEMUA TES SELESAI. Opsional: 6 ledsweep | 7 gsrcal | 8 accel6 | 9 motion | 4 skin");
        Serial.println(">> Catat juga: room 29.5,60 | vbat 3.95. Tutup monitor (Ctrl+C), lalu analyze_evidence.py.");
    }
    else if (head == "cfg") { arg.toLowerCase(); applyMaxCfg(arg); }
    else if (head == "led") {
        int v = arg.startsWith("0x") ? (int)strtol(arg.c_str(), nullptr, 16) : arg.toInt();
        v = constrain(v, 0, 255);
        maxCfg.ledIr = v;
        maxCfg.name = "custom";
        if (hasMax) writeReg(ADDR_MAX30102, 0x0D, v);
        printMaxCfg();
    }
    else if (head == "hr") refLine("hr", arg);
    else if (head == "src") refLine("hr_source", arg);
    else if (head == "room") refLine("room", arg);
    else if (head == "vbat") refLine("vbat", arg);
    else if (head == "skint") refLine("skint", arg);
    else if (head == "note") refLine("note", arg);
    else if (head == "m") setMotor(true, 500);
    else if (head == "on") setMotor(true);
    else if (head == "off") setMotor(false);
    else Serial.printf("  perintah '%s' tidak dikenal, ketik help\n", cmd.c_str());
    Serial.print("\nsuaka> ");
}

void setup() {
    Serial.begin(115200);
    Serial.setTxTimeoutMs(250);   // jangan macet selamanya kalau monitor ditutup
    WiFi.mode(WIFI_OFF);
    pinMode(MOTOR_PIN, OUTPUT);
    // input buffer ikut aktif supaya level pin motor yang DIBACA = level nyata (bukti), bukan register
    gpio_set_direction((gpio_num_t)MOTOR_PIN, GPIO_MODE_INPUT_OUTPUT);
    digitalWrite(MOTOR_PIN, LOW);
    analogReadResolution(12);
    analogSetPinAttenuation(GSR_PIN, ADC_11db);

    recCap = 4UL * 1024 * 1024 / sizeof(Rec);   // ~4 MB PSRAM
    recBuf = (Rec *)ps_malloc(recCap * sizeof(Rec));
    if (!recBuf) {
        recCap = 120UL * 1024 / sizeof(Rec);     // fallback RAM internal (~7 s)
        recBuf = (Rec *)malloc(recCap * sizeof(Rec));
        if (!recBuf) recCap = 0;
    }
    unsigned long w = millis();
    while (!Serial && millis() - w < 3000) delay(10);
    delay(300);
    // Belum ada monitor terbuka -> jangan blok 250 ms per baris (boot bisa macet puluhan detik);
    // output boot dibuang saja, user tinggal ketik `diag`.
    bool hostOpen = (bool)Serial;
    if (!hostOpen) Serial.setTxTimeoutMs(0);
    diag();
    menu();
    Serial.setTxTimeoutMs(250);
    Serial.print("\nsuaka> ");
}

void loop() {
    String cmd;
    if (pollLine(cmd) && cmd.length()) handle(cmd);
    if (motorOffAt && (long)(millis() - motorOffAt) >= 0) setMotor(false);
}
