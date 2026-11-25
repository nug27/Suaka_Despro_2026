/*
  SUAKA uji on-battery (XIAO ESP32-S3 Plus)

  - Semua sensor dibaca terus: MAX30102 100 sps, MPU6050 50 Hz, INA219 10 Hz, GSR 10 Hz, SHT31 1 Hz.
  - Tiap detik 1 baris CSV ringkasan -> Serial + buffer -> /log.csv di LittleFS (flush tiap 10 s,
    jadi data tetap ada walau baterai habis; paling banyak 10 s terakhir hilang).
  - Motor getar tiap 20 s: pola SUAKA 3 x (300 ms ON / 200 ms OFF).
  - WiFi AP terbuka "SUAKA-TEST-xxxx" -> buka http://192.168.4.1 : nilai live, unduh CSV, hapus log,
    motor ON/OFF, pulse manual.

  Pin hasil probe PCB: SDA GPIO5, SCL GPIO6 (100 kHz), GSR GPIO1, MOTOR GPIO7.
  INA219: shunt 0.1 ohm, arus dihitung dari register shunt (10 uV/LSB -> 0.1 mA/LSB).
  Tanda arus: + = masuk baterai (charge), - = keluar baterai (discharge / on-battery).

  HR dihitung di board dengan metode "robust" yang di uji 25-Nov paling dekat smartwatch:
  bandpass 0.7-3.5 Hz, puncak berjarak >= 330 ms dan tinggi >= 50 % rata-rata puncak, HR = median 8 IBI.
*/

#include <Arduino.h>
#include <algorithm>
#include <Wire.h>
#include <WiFi.h>
#include <WebServer.h>
#include <LittleFS.h>

#define SDA_PIN   5
#define SCL_PIN   6
#define GSR_PIN   1
#define MOTOR_PIN 7

#define ADDR_INA219   0x40
#define ADDR_SHT31    0x44
#define ADDR_MAX30102 0x57
#define ADDR_MPU6050  0x68

const uint16_t INA_CFG = 0x0B9F;     // 16 V, PGA/2 (+-80 mV), 12-bit, kontinu
const float SHUNT_OHM = 0.1f;
const int32_t FINGER_IR = 50000;
const uint32_t MOTOR_PERIOD_MS = 20000;
const uint32_t MOTOR_FIRST_MS = 5000;
const char *LOG_PATH = "/log.csv";
const char *CSV_HEADER =
    "t_s,epoch_s,ir_dc,jari,hr_bpm,pi_pct,suhu_c,rh_pct,acc_g,acc_std_mg,gyro_dps,gsr_mv,"
    "bus_v,i_ma_avg,i_ma_min,i_ma_max,mah,motor_ms,ina_reset,i2c_err,ok_mask,heap_kb,klien\n";

WebServer server(80);
String ssid;
uint32_t i2cErr = 0;
bool found[4];          // MAX, MPU, SHT, INA
int64_t epochBaseMs = 0;  // diisi browser lewat /time

// ---------------- I2C ----------------
bool readRegs(uint8_t addr, uint8_t reg, uint8_t *buf, uint8_t n) {
    Wire.beginTransmission(addr);
    Wire.write(reg);
    if (Wire.endTransmission(false) != 0) { i2cErr++; return false; }
    if (Wire.requestFrom(addr, n) != n) { i2cErr++; return false; }
    for (uint8_t i = 0; i < n; i++) buf[i] = Wire.read();
    return true;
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
int32_t readIna16(uint8_t reg) {   // pointer write + STOP, lalu read (sesuai datasheet)
    Wire.beginTransmission(ADDR_INA219);
    Wire.write(reg);
    if (Wire.endTransmission() != 0) { i2cErr++; return -1; }
    if (Wire.requestFrom((uint8_t)ADDR_INA219, (uint8_t)2) != 2) { i2cErr++; return -1; }
    uint16_t v = (uint16_t)Wire.read() << 8;
    v |= Wire.read();
    return v;
}
bool ack(uint8_t addr) {
    Wire.beginTransmission(addr);
    return Wire.endTransmission() == 0;
}

// ---------------- HR (bandpass + puncak) ----------------
struct Biquad {
    float b0, b1, b2, a1, a2, z1 = 0, z2 = 0;
    void set(bool hp, float f0, float fs) {
        float w = 2 * PI * f0 / fs, c = cosf(w), al = sinf(w) / (2 * 0.7071f), a0 = 1 + al;
        if (hp) { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
        else    { b0 = (1 - c) / 2; b1 = 1 - c;    b2 = (1 - c) / 2; }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
    }
    float step(float x) {
        float y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
    void reset() { z1 = z2 = 0; }
};
Biquad hp, lp;
float irDc = 0, s1 = 0, s2 = 0, ampAvg = 0;
uint32_t maxN = 0, lastPeakMs = 0;
uint16_t ibi[8];
int nIbi = 0, iIbi = 0;
float hrNow = 0;

void hrReset() {
    hp.reset(); lp.reset();
    s1 = s2 = ampAvg = 0; lastPeakMs = 0; nIbi = iIbi = 0; hrNow = 0;
}
float medianIbi() {
    uint16_t t[8];
    memcpy(t, ibi, nIbi * sizeof(uint16_t));
    std::sort(t, t + nIbi);
    return nIbi % 2 ? t[nIbi / 2] : (t[nIbi / 2 - 1] + t[nIbi / 2]) / 2.0f;
}
void hrSample(int32_t ir) {
    uint32_t tms = maxN * 10;   // 100 sps
    maxN++;
    if (irDc == 0) irDc = ir;
    irDc += (ir - irDc) * 0.01f;
    if (ir < FINGER_IR) { if (lastPeakMs || nIbi) hrReset(); return; }
    float s = -lp.step(hp.step(ir - irDc));   // dibalik: puncak volume darah = lembah IR
    ampAvg *= 0.9995f;
    if (s1 > s2 && s1 >= s && s1 > 0) {
        uint32_t tp = tms - 10;
        if ((!lastPeakMs || tp - lastPeakMs >= 330) && s1 >= 0.5f * ampAvg) {
            if (lastPeakMs) {
                uint32_t d = tp - lastPeakMs;
                if (d >= 300 && d <= 1500) {
                    ibi[iIbi] = d; iIbi = (iIbi + 1) % 8; if (nIbi < 8) nIbi++;
                } else if (d > 1500) nIbi = 0;
            }
            lastPeakMs = tp;
            ampAvg = ampAvg == 0 ? s1 : 0.8f * ampAvg + 0.2f * s1;
        }
    }
    if (lastPeakMs && tms - lastPeakMs > 3000) { nIbi = 0; lastPeakMs = 0; ampAvg = 0; }
    hrNow = nIbi >= 4 ? 60000.0f / medianIbi() : 0;
    s2 = s1; s1 = s;
}

// ---------------- Sensor ----------------
bool initMax() {
    writeReg(ADDR_MAX30102, 0x09, 0x40); delay(10);   // reset
    writeReg(ADDR_MAX30102, 0x08, 0x1F);   // avg 1, rollover
    writeReg(ADDR_MAX30102, 0x0A, 0x27);   // 4096 nA, 100 sps, 411 us
    writeReg(ADDR_MAX30102, 0x0C, 0x24);   // LED red ~7 mA
    writeReg(ADDR_MAX30102, 0x0D, 0x24);   // LED IR ~7 mA
    writeReg(ADDR_MAX30102, 0x04, 0); writeReg(ADDR_MAX30102, 0x05, 0); writeReg(ADDR_MAX30102, 0x06, 0);
    writeReg(ADDR_MAX30102, 0x09, 0x03);   // SpO2 mode
    uint8_t id = 0;
    return readRegs(ADDR_MAX30102, 0xFF, &id, 1) && id == 0x15;
}
bool initMpu() {
    writeReg(ADDR_MPU6050, 0x6B, 0x01);
    writeReg(ADDR_MPU6050, 0x19, 0x09);
    writeReg(ADDR_MPU6050, 0x1A, 0x03);
    writeReg(ADDR_MPU6050, 0x1B, 0x00);   // +-250 dps
    writeReg(ADDR_MPU6050, 0x1C, 0x00);   // +-2 g
    uint8_t who = 0;
    return readRegs(ADDR_MPU6050, 0x75, &who, 1) && who == 0x68;
}
bool initSht() {
    Wire.beginTransmission(ADDR_SHT31); Wire.write(0x30); Wire.write(0xA2);
    bool ok = Wire.endTransmission() == 0;
    delay(2);
    return ok;
}
bool initIna() { return writeReg16(ADDR_INA219, 0x00, INA_CFG) && readIna16(0x00) == INA_CFG; }

uint8_t crc8(const uint8_t *d, int n) {
    uint8_t c = 0xFF;
    for (int i = 0; i < n; i++) { c ^= d[i]; for (int b = 0; b < 8; b++) c = c & 0x80 ? (c << 1) ^ 0x31 : c << 1; }
    return c;
}

// ---------------- Agregat per detik ----------------
struct Acc {
    double irSum = 0; int32_t irMin = INT32_MAX, irMax = 0; uint32_t nIr = 0;
    double aSum = 0, aSq = 0, gSum = 0; uint32_t nA = 0;
    double iSum = 0; float iMin = 1e9, iMax = -1e9, busSum = 0; uint32_t nI = 0;
    double gsrSum = 0; uint32_t nG = 0;
    uint32_t motorMs = 0;
    uint8_t okMask = 0;
} acc;

struct Row {
    uint32_t t; int64_t epoch; float irDc; int jari; float hr, pi, temp, rh, accG, accStd, gyro, gsr,
        bus, iAvg, iMin, iMax, mah; uint32_t motorMs, inaReset, i2cErr; int okMask; uint32_t heapKb; int klien;
} last = {};

float tempC = NAN, rhPct = NAN;
double mah = 0;
uint32_t inaReset = 0;
String logBuf;
bool logFull = false;
size_t logSize = 0;

// ---------------- Motor ----------------
bool motorEnabled = true, motorOn = false;
uint32_t nextBuzz = MOTOR_FIRST_MS, buzzStart = 0;
bool buzzing = false;
uint32_t buzzCount = 0;

void motorUpdate(uint32_t now) {
    if (motorEnabled && !buzzing && (int32_t)(now - nextBuzz) >= 0) {
        buzzing = true; buzzStart = now; buzzCount++;
        nextBuzz += MOTOR_PERIOD_MS;
        if ((int32_t)(now - nextBuzz) >= 0) nextBuzz = now + MOTOR_PERIOD_MS;
    }
    bool on = false;
    if (buzzing) {
        uint32_t ph = now - buzzStart;
        if (ph >= 1500) buzzing = false;
        else on = (ph % 500) < 300;
    }
    if (on != motorOn) { motorOn = on; digitalWrite(MOTOR_PIN, on ? HIGH : LOW); }
}

// ---------------- Log ----------------
void flushLog() {
    if (!logBuf.length() || logFull) { logBuf = ""; return; }
    File f = LittleFS.open(LOG_PATH, FILE_APPEND);
    if (f) { f.print(logBuf); logSize = f.size(); f.close(); }
    logBuf = "";
    if (logSize > LittleFS.totalBytes() * 0.9) logFull = true;
}
void newLog() {
    LittleFS.remove(LOG_PATH);
    File f = LittleFS.open(LOG_PATH, FILE_WRITE);
    if (f) { f.print(CSV_HEADER); f.close(); }
    logSize = strlen(CSV_HEADER); logFull = false; logBuf = "";
}

void closeSecond(uint32_t tS) {
    Row r;
    r.t = tS;
    r.epoch = epochBaseMs ? (epochBaseMs + (int64_t)millis()) / 1000 : 0;
    r.irDc = acc.nIr ? acc.irSum / acc.nIr : 0;
    r.jari = r.irDc >= FINGER_IR;
    r.hr = r.jari ? hrNow : 0;
    r.pi = acc.nIr && r.irDc > 0 ? 100.0f * (acc.irMax - acc.irMin) / r.irDc : 0;
    r.temp = tempC; r.rh = rhPct;
    r.accG = acc.nA ? acc.aSum / acc.nA : 0;
    r.accStd = acc.nA ? 1000 * sqrt(max(0.0, acc.aSq / acc.nA - r.accG * r.accG)) : 0;
    r.gyro = acc.nA ? acc.gSum / acc.nA : 0;
    r.gsr = acc.nG ? acc.gsrSum / acc.nG : 0;
    r.bus = acc.nI ? acc.busSum / acc.nI : 0;
    r.iAvg = acc.nI ? acc.iSum / acc.nI : 0;
    r.iMin = acc.nI ? acc.iMin : 0; r.iMax = acc.nI ? acc.iMax : 0;
    mah += r.iAvg / 3600.0;
    r.mah = mah;
    r.motorMs = acc.motorMs; r.inaReset = inaReset; r.i2cErr = i2cErr;
    r.okMask = acc.okMask; r.heapKb = ESP.getFreeHeap() / 1024; r.klien = WiFi.softAPgetStationNum();
    last = r;
    char line[260];
    snprintf(line, sizeof line,
             "%lu,%lld,%.0f,%d,%.1f,%.2f,%.2f,%.1f,%.3f,%.1f,%.2f,%.0f,%.3f,%.1f,%.1f,%.1f,%.2f,%lu,%lu,%lu,%d,%lu,%d\n",
             (unsigned long)r.t, (long long)r.epoch, r.irDc, r.jari, r.hr, r.pi, r.temp, r.rh, r.accG, r.accStd, r.gyro,
             r.gsr, r.bus, r.iAvg, r.iMin, r.iMax, r.mah, (unsigned long)r.motorMs, (unsigned long)r.inaReset,
             (unsigned long)r.i2cErr, r.okMask, (unsigned long)r.heapKb, r.klien);
    Serial.print(line);
    logBuf += line;
    if (tS % 10 == 0 || logBuf.length() > 2000) flushLog();
    acc = Acc();
}

// ---------------- Web ----------------
const char PAGE[] PROGMEM = R"HTML(<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>SUAKA uji baterai</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#f4f6f5;color:#18211e}
main{max-width:560px;margin:auto;padding:16px}h1{font-size:1.3rem;margin:4px 0 2px}
.s{color:#5b6863;font-size:.85rem}table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;margin:12px 0}
td{padding:7px 10px;border-bottom:1px solid #e1e7e4}td:first-child{color:#5b6863}td:last-child{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
tr.h td{background:#e8efeb;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;color:#2f6b57;font-weight:600;text-align:left}
.b{display:flex;flex-wrap:wrap;gap:8px}a,button{font:inherit;padding:9px 14px;border-radius:6px;border:1px solid #2f6b57;background:#fff;color:#2f6b57;text-decoration:none;cursor:pointer}
.p{background:#2f6b57;color:#fff}.bad{color:#c8372d}</style></head><body><main>
<h1>SUAKA · uji on-battery</h1><div class="s" id="st">menghubungkan…</div>
<table id="t"></table>
<div class="b"><a class="p" href="/log.csv">Unduh log CSV</a><button onclick="go('/pulse')">Getar sekarang</button>
<button id="mb" onclick="go('/motor?en='+(M?0:1))">Motor</button><button onclick="if(confirm('Hapus semua log?'))go('/clear')">Hapus log</button></div>
<p class="s">Motor getar otomatis tiap 20 s (3 × 300 ms). Arus negatif = baterai sedang dipakai. Log tersimpan di flash tiap 10 s.</p>
</main><script>
let M=1;fetch('/time?ms='+Date.now());
function go(u){fetch(u).then(upd)}
const L=[['Umum'],['uptime','t','s'],['log',d=>(d.log_kb)+' kB'+(d.log_full?' (PENUH)':'')],['klien WiFi','klien'],
['MAX30102'],['jari',d=>d.jari?'ya':'tidak'],['HR','hr','bpm'],['IR DC','ir_dc'],['PI','pi','%'],
['SHT31'],['suhu','suhu','°C'],['RH','rh','%'],['MPU6050'],['|a|','acc_g','g'],['getar (std)','acc_std','mg'],['gyro','gyro','°/s'],
['GSR'],['tegangan','gsr','mV'],['INA219 / baterai'],['tegangan baterai','bus','V'],['arus rata2','i','mA'],['arus min / maks',d=>d.imin+' / '+d.imax+' mA'],
['terpakai','mah','mAh'],['reset INA','ina_reset'],['Motor & bus'],['motor ON detik ini','motor_ms','ms'],['jumlah getar','buzz'],['error I2C','i2c_err'],['sensor OK',d=>d.ok]];
function upd(){fetch('/live').then(r=>r.json()).then(d=>{M=d.motor_en;
document.getElementById('mb').textContent=M?'Matikan motor otomatis':'Nyalakan motor otomatis';
document.getElementById('st').textContent=d.ssid+' · terakhir '+new Date().toLocaleTimeString();
document.getElementById('t').innerHTML=L.map(r=>r.length==1?`<tr class="h"><td colspan=2>${r[0]}</td></tr>`:
`<tr><td>${r[0]}</td><td>${typeof r[1]=='function'?r[1](d):d[r[1]]+(r[2]?' '+r[2]:'')}</td></tr>`).join('')}).catch(()=>{
document.getElementById('st').innerHTML='<span class="bad">terputus</span>'})}
upd();setInterval(upd,1000);
</script></body></html>)HTML";

void sendLive() {
    const Row &r = last;
    String ok;
    const char *nm[] = {"MAX", "MPU", "SHT", "INA"};
    for (int i = 0; i < 4; i++) ok += String(r.okMask >> i & 1 ? "" : "✗") + nm[i] + " ";
    char js[700];
    snprintf(js, sizeof js,
             "{\"ssid\":\"%s\",\"t\":%lu,\"jari\":%d,\"hr\":%.1f,\"ir_dc\":%.0f,\"pi\":%.2f,\"suhu\":%.2f,\"rh\":%.1f,"
             "\"acc_g\":%.3f,\"acc_std\":%.1f,\"gyro\":%.2f,\"gsr\":%.0f,\"bus\":%.3f,\"i\":%.1f,\"imin\":%.1f,\"imax\":%.1f,"
             "\"mah\":%.2f,\"ina_reset\":%lu,\"motor_ms\":%lu,\"buzz\":%lu,\"i2c_err\":%lu,\"ok\":\"%s\",\"klien\":%d,"
             "\"log_kb\":%u,\"log_full\":%d,\"motor_en\":%d}",
             ssid.c_str(), (unsigned long)r.t, r.jari, r.hr, r.irDc, r.pi, r.temp, r.rh, r.accG, r.accStd, r.gyro, r.gsr,
             r.bus, r.iAvg, r.iMin, r.iMax, r.mah, (unsigned long)r.inaReset, (unsigned long)r.motorMs,
             (unsigned long)buzzCount, (unsigned long)r.i2cErr, ok.c_str(), r.klien,
             (unsigned)((logSize + logBuf.length()) / 1024), logFull, motorEnabled);
    server.send(200, "application/json", js);
}

void setupWeb() {
    server.on("/", [] { server.send_P(200, "text/html", PAGE); });
    server.on("/live", sendLive);
    server.on("/log.csv", [] {
        flushLog();
        File f = LittleFS.open(LOG_PATH, FILE_READ);
        if (!f) { server.send(404, "text/plain", "log kosong"); return; }
        server.sendHeader("Content-Disposition", "attachment; filename=\"suaka_baterai.csv\"");
        server.streamFile(f, "text/csv");
        f.close();
    });
    server.on("/clear", [] { newLog(); mah = 0; server.send(200, "text/plain", "ok"); });
    server.on("/pulse", [] { buzzing = true; buzzStart = millis(); buzzCount++; server.send(200, "text/plain", "ok"); });
    server.on("/motor", [] {
        motorEnabled = server.arg("en") == "1";
        if (motorEnabled) nextBuzz = millis() + 1000;
        server.send(200, "text/plain", "ok");
    });
    server.on("/time", [] {
        int64_t ms = atoll(server.arg("ms").c_str());
        if (ms > 1600000000000LL) epochBaseMs = ms - (int64_t)millis();
        server.send(200, "text/plain", "ok");
    });
    server.begin();
}

// ---------------- Setup / loop ----------------
void setup() {
    pinMode(MOTOR_PIN, OUTPUT);
    digitalWrite(MOTOR_PIN, LOW);
    Serial.begin(115200);
    delay(300);
    analogReadResolution(12);
    analogSetPinAttenuation(GSR_PIN, ADC_11db);
    Wire.begin(SDA_PIN, SCL_PIN, 100000);

    found[0] = ack(ADDR_MAX30102) && initMax();
    found[1] = ack(ADDR_MPU6050) && initMpu();
    found[2] = ack(ADDR_SHT31) && initSht();
    found[3] = ack(ADDR_INA219) && initIna();
    hp.set(true, 0.7f, 100); lp.set(false, 3.5f, 100);

    if (!LittleFS.begin(true)) Serial.println("# LittleFS gagal");
    File f = LittleFS.open(LOG_PATH, FILE_READ);
    bool exists = f && f.size() > 0;
    if (f) { logSize = f.size(); f.close(); }
    if (!exists) newLog();
    else {   // boot baru (mis. baterai sempat habis): tandai di log, jangan hapus data lama
        File a = LittleFS.open(LOG_PATH, FILE_APPEND);
        if (a) { a.printf("# boot,reset=%d\n", (int)esp_reset_reason()); logSize = a.size(); a.close(); }
        if (logSize > LittleFS.totalBytes() * 0.9) logFull = true;
    }

    uint8_t mac[6];
    WiFi.macAddress(mac);
    char buf[24];
    snprintf(buf, sizeof buf, "SUAKA-TEST-%02X%02X", mac[4], mac[5]);
    ssid = buf;
    WiFi.mode(WIFI_AP);
    WiFi.softAP(ssid.c_str());   // AP terbuka, khusus uji
    setupWeb();

    Serial.printf("# SUAKA uji baterai | AP %s | http://%s | sensor MAX=%d MPU=%d SHT=%d INA=%d | log %u B / %u B\n",
                  ssid.c_str(), WiFi.softAPIP().toString().c_str(), found[0], found[1], found[2], found[3],
                  (unsigned)logSize, (unsigned)LittleFS.totalBytes());
    Serial.print(CSV_HEADER);
}

void loop() {
    static uint32_t tick = 0, lastMs = millis(), shtTrig = 0, secStart = millis(), sec = 0;
    static bool shtPending = false;
    uint32_t now = millis();
    if (now - lastMs < 10) { server.handleClient(); return; }
    uint32_t dt = now - lastMs;
    lastMs = now;
    tick++;

    // Motor
    motorUpdate(now);
    if (motorOn) acc.motorMs += dt;

    // MAX30102 (FIFO, 100 sps)
    if (found[0]) {
        uint8_t p[3];
        if (readRegs(ADDR_MAX30102, 0x04, p, 3)) {
            int n = (p[0] - p[2]) & 0x1F;
            for (int k = 0; k < n; k++) {
                uint8_t b[6];
                if (!readRegs(ADDR_MAX30102, 0x07, b, 6)) break;
                int32_t ir = (((uint32_t)b[3] << 16) | ((uint32_t)b[4] << 8) | b[5]) & 0x3FFFF;
                hrSample(ir);
                acc.irSum += ir; acc.nIr++;
                acc.irMin = min(acc.irMin, ir); acc.irMax = max(acc.irMax, ir);
                acc.okMask |= 1;
            }
        }
    }
    // MPU6050 50 Hz
    if (found[1] && tick % 2 == 0) {
        uint8_t b[14];
        if (readRegs(ADDR_MPU6050, 0x3B, b, 14)) {
            auto s16 = [&](int i) { return (int16_t)((b[i] << 8) | b[i + 1]); };
            float ax = s16(0) / 16384.0f, ay = s16(2) / 16384.0f, az = s16(4) / 16384.0f;
            float gx = s16(8) / 131.0f, gy = s16(10) / 131.0f, gz = s16(12) / 131.0f;
            float a = sqrtf(ax * ax + ay * ay + az * az);
            acc.aSum += a; acc.aSq += a * a; acc.gSum += sqrtf(gx * gx + gy * gy + gz * gz); acc.nA++;
            acc.okMask |= 2;
        }
    }
    // INA219 10 Hz (+ cek config tiap detik)
    if (found[3] && tick % 10 == 3) {
        int32_t sh = readIna16(0x01), bus = readIna16(0x02);
        if (sh >= 0 && bus >= 0) {
            float i = (int16_t)sh * 0.01f / SHUNT_OHM;   // 10 uV/LSB -> mA
            acc.iSum += i; acc.iMin = min(acc.iMin, i); acc.iMax = max(acc.iMax, i);
            acc.busSum += (bus >> 3) * 0.004f; acc.nI++;
            acc.okMask |= 8;
        }
        if (tick % 100 == 3 && readIna16(0x00) != INA_CFG) { inaReset++; writeReg16(ADDR_INA219, 0x00, INA_CFG); }
    }
    // GSR 10 Hz
    if (tick % 10 == 6) {
        uint32_t mv = 0;
        for (int i = 0; i < 4; i++) mv += analogReadMilliVolts(GSR_PIN);
        acc.gsrSum += mv / 4.0; acc.nG++;
    }
    // SHT31 1 Hz: trigger, baca >= 20 ms kemudian
    if (found[2]) {
        if (!shtPending && tick % 100 == 50) {
            Wire.beginTransmission(ADDR_SHT31); Wire.write(0x24); Wire.write(0x00);
            shtPending = Wire.endTransmission() == 0;
            if (!shtPending) i2cErr++;
            shtTrig = now;
        } else if (shtPending && now - shtTrig >= 20) {
            shtPending = false;
            uint8_t b[6];
            if (Wire.requestFrom((uint8_t)ADDR_SHT31, (uint8_t)6) == 6) {
                for (int i = 0; i < 6; i++) b[i] = Wire.read();
                if (crc8(b, 2) == b[2] && crc8(b + 3, 2) == b[5]) {
                    tempC = -45 + 175 * ((b[0] << 8) | b[1]) / 65535.0f;
                    rhPct = 100 * ((b[3] << 8) | b[4]) / 65535.0f;
                    acc.okMask |= 4;
                }
            } else i2cErr++;
        }
    }
    // Tutup detik
    if (now - secStart >= 1000) {
        secStart += 1000;
        closeSecond(++sec);
    }
    server.handleClient();
}
