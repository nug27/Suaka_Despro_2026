#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include "MAX30105.h"
#include "heartRate.h"
#include "Adafruit_SHT31.h"

#include "model.h"

#ifndef SUAKA_SERIAL_MONITOR
#define SUAKA_SERIAL_MONITOR 1
#endif

// The old hardware test used GPIO5/GPIO6 for I2C on the XIAO ESP32-S3.
constexpr int I2C_SDA_PIN = 5;
constexpr int I2C_SCL_PIN = 6;
constexpr uint32_t I2C_CLOCK_HZ = 100000;
constexpr int GSR_ADC_PIN = D0;
constexpr int HAPTIC_PIN = D8;

constexpr uint8_t MAX30102_ADDR = 0x57;
constexpr uint8_t MPU6050_ADDR = 0x68;
constexpr uint8_t SHT31_ADDR = 0x44;

constexpr uint32_t CALIBRATION_MS = 30UL * 1000UL;
constexpr uint32_t FEATURE_WINDOW_MS = 60UL * 1000UL;
constexpr uint32_t GSR_SAMPLE_MS = 20;
constexpr uint32_t TEMP_SAMPLE_MS = 1000;
constexpr uint32_t MPU_SAMPLE_MS = 50;
constexpr uint32_t HAPTIC_COOLDOWN_MS = 180UL * 1000UL;
constexpr bool ENABLE_HAPTIC = false;
// Reject ambient/no-finger MAX30102 readings before the beat detector runs.
// This is deliberately reported in @CFG so the threshold used by the board
// is visible to the desktop logger.
constexpr long PPG_FINGER_THRESHOLD = 50000;
constexpr size_t MIN_WINDOW_BEATS = 4;

// This is a terminal-only model test. Battery measurement is not wired into
// this project yet, so the MQTT payload is not enabled in this milestone.
constexpr int BATTERY_PERCENT_UNKNOWN = 0;

MAX30105 particleSensor;
Adafruit_SHT31 sht31 = Adafruit_SHT31();
Eloquent::ML::Port::RandomForest classifier;

struct Stats {
  double sum = 0.0;
  double sumSquares = 0.0;
  uint32_t count = 0;

  void reset() {
    sum = 0.0;
    sumSquares = 0.0;
    count = 0;
  }

  void add(float value) {
    sum += value;
    sumSquares += static_cast<double>(value) * value;
    count++;
  }

  float mean() const {
    return count == 0 ? NAN : static_cast<float>(sum / count);
  }

  float stddev() const {
    if (count < 2) {
      return 0.0f;
    }
    const double meanValue = sum / count;
    const double variance = (sumSquares / count) - (meanValue * meanValue);
    return static_cast<float>(sqrt(max(variance, 0.0)));
  }
};

struct Baseline {
  float hrMean = NAN;
  float hrStd = NAN;
  float rmssdMean = NAN;
  float rmssdStd = NAN;
  float edaMean = NAN;
  float edaStd = NAN;
  bool valid = false;
};

Stats calibrationHr;
Stats calibrationRmssd;
Stats calibrationEda;
Stats windowHr;
Stats windowEda;
Baseline baseline;

constexpr size_t MAX_RR_INTERVALS = 256;
float calibrationRrMs[MAX_RR_INTERVALS];
size_t calibrationRrCount = 0;
float windowRrMs[MAX_RR_INTERVALS];
size_t windowRrCount = 0;

uint32_t lastBeatMs = 0;
uint32_t lastGsrSampleMs = 0;
uint32_t lastTempSampleMs = 0;
uint32_t lastMpuSampleMs = 0;
uint32_t calibrationStartedMs = 0;
uint32_t windowStartedMs = 0;
uint32_t lastHapticMs = 0;

float firstTempC = NAN;
float lastTempC = NAN;
bool sht31Ready = false;
bool max30102Ready = false;
bool mpuReady = false;
bool motionSeenInWindow = false;
bool currentMotion = false;
bool currentFinger = false;
uint32_t windowFingerSamples = 0;
uint32_t windowPpgSamples = 0;
uint32_t calibrationFingerSamples = 0;
uint32_t calibrationPpgSamples = 0;

enum DeviceState : uint8_t {
  DEVICE_BOOT,
  DEVICE_CALIBRATING,
  DEVICE_RUNNING,
};

DeviceState deviceState = DEVICE_BOOT;

#if SUAKA_SERIAL_MONITOR
// Debug-only serial protocol state. None of these values participate in the
// sensor, DSP, calibration, gate, or inference paths.
constexpr uint32_t DEBUG_RAW_INTERVAL_MS = 1000;
constexpr uint32_t DEBUG_CFG_INTERVAL_MS = 30000;
constexpr uint8_t DEBUG_PPG_DECIMATE = 4;
constexpr float DEBUG_STD_FLOOR = 1.0f;
// Reject windows whose occasional high IR value is not sustained contact.
constexpr float MIN_FINGER_FRACTION = 0.80f;

uint32_t dbg_drop = 0;
uint32_t debugLastRawMs = 0;
uint32_t debugLastCfgMs = 0;
uint32_t debugPpgProcessed = 0;
uint32_t debugPpgSampleNumber = 0;
uint32_t debugWinId = 0;
long debugLastIr = 0;
long debugLastRed = 0;
float debugLastGsrAdc = NAN;
float debugLastAccelMag = NAN;
bool debugHavePpg = false;

const char* debugStateName() {
  switch (deviceState) {
    case DEVICE_CALIBRATING:
      return "calibrating";
    case DEVICE_RUNNING:
      return "running";
    default:
      return "boot";
  }
}

void debugNumber(char* output, size_t outputSize, float value, int precision) {
  if (isnan(value)) {
    snprintf(output, outputSize, "nan");
  } else {
    snprintf(output, outputSize, "%.*f", precision, value);
  }
}

bool debugWriteLine(const char* format, ...) {
  char line[768];
  va_list args;
  va_start(args, format);
  const int length = vsnprintf(line, sizeof(line), format, args);
  va_end(args);

  if (length < 0 || static_cast<size_t>(length) >= sizeof(line) ||
      Serial.availableForWrite() < length) {
    dbg_drop++;
    return false;
  }
  Serial.write(reinterpret_cast<const uint8_t*>(line), static_cast<size_t>(length));
  return true;
}

void debugEmitEvent(uint32_t now, const char* event, const char* detail) {
  debugWriteLine("@EVT t=%lu event=%s detail=%s\n",
                 static_cast<unsigned long>(now), event, detail);
}

void debugEmitConfig(uint32_t now, bool repeated) {
  char buildDate[16];
  snprintf(buildDate, sizeof(buildDate), "%s", __DATE__);
  for (size_t i = 0; buildDate[i] != '\0'; i++) {
    if (buildDate[i] == ' ') {
      buildDate[i] = '_';
    }
  }
  debugWriteLine(
      "@CFG t=%lu fw=suaka_sensor_ai build_date=%s build_time=%s feat_order=hr,rmssd,eda,dtemp "
      "win_s=60 stride_s=60 cal_s=30 std_floor=1.00000 finger_fraction_min=%.2f "
      "ledBrightness=63 sampleAverage=4 ledMode=2 sampleRate=400 pulseWidth=411 adcRange=16384 "
      "threshold_finger=%ld i2c_hz=%lu sensor_i2c=MAX30102_%s,SHT31_%s,MPU6050_%s ir_rate_hz=25 repeat=%d\n",
      static_cast<unsigned long>(now), buildDate, __TIME__,
      MIN_FINGER_FRACTION,
      PPG_FINGER_THRESHOLD,
      static_cast<unsigned long>(I2C_CLOCK_HZ),
      max30102Ready ? "OK" : "FAIL", sht31Ready ? "OK" : "FAIL",
      mpuReady ? "OK" : "FAIL", repeated ? 1 : 0);
}

void debugEmitCalibration(const char* event, const char* reason, bool repeated, bool accReset) {
  const float hrRawStd = calibrationHr.stddev();
  const float rmssdRawStd = calibrationRmssd.stddev();
  const float edaRawStd = calibrationEda.stddev();
  const int hrFloor = hrRawStd < DEBUG_STD_FLOOR ? 1 : 0;
  const int rmssdFloor = rmssdRawStd < DEBUG_STD_FLOOR ? 1 : 0;
  const int edaFloor = edaRawStd < DEBUG_STD_FLOOR ? 1 : 0;
  const float fingerFraction = calibrationPpgSamples == 0
                                   ? 0.0f
                                   : static_cast<float>(calibrationFingerSamples) /
                                         calibrationPpgSamples;
  debugWriteLine(
      "@CAL t=%lu event=%s n_hr=%lu n_rmssd=%lu n_eda=%lu n_dtemp=na "
      "mean_hr=%.5f mean_rmssd=%.5f mean_eda=%.5f mean_dtemp=na "
      "std_raw_hr=%.5f std_raw_rmssd=%.5f std_raw_eda=%.5f std_raw_dtemp=na "
      "std_used_hr=%.5f std_used_rmssd=%.5f std_used_eda=%.5f std_used_dtemp=na "
      "floor_applied_hr=%d floor_applied_rmssd=%d floor_applied_eda=%d floor_applied_dtemp=na "
      "reason=%s ppg_samples=%lu finger_samples=%lu finger_fraction=%.5f "
      "acc_reset=%d repeat=%d\n",
      static_cast<unsigned long>(millis()), event,
      static_cast<unsigned long>(calibrationHr.count),
      static_cast<unsigned long>(calibrationRmssd.count),
      static_cast<unsigned long>(calibrationEda.count), calibrationHr.mean(),
      calibrationRmssd.mean(), calibrationEda.mean(), hrRawStd, rmssdRawStd,
      edaRawStd, baseline.hrStd, baseline.rmssdStd, baseline.edaStd, hrFloor,
      rmssdFloor, edaFloor, reason,
      static_cast<unsigned long>(calibrationPpgSamples),
      static_cast<unsigned long>(calibrationFingerSamples), fingerFraction,
      accReset ? 1 : 0, repeated ? 1 : 0);
}

void debugEmitCalibrationStart() {
  debugWriteLine("@CAL t=%lu event=start acc_reset=1\n",
                 static_cast<unsigned long>(millis()));
}

void debugEmitCalibrationSample() {
  debugWriteLine("@CAL t=%lu event=sample n_hr=%lu n_rmssd=%lu n_eda=%lu n_dtemp=na\n",
                 static_cast<unsigned long>(millis()),
                 static_cast<unsigned long>(calibrationHr.count),
                 static_cast<unsigned long>(calibrationRmssd.count),
                 static_cast<unsigned long>(calibrationEda.count));
}

void debugEmitRaw(uint32_t now) {
  if (debugLastRawMs != 0 && now - debugLastRawMs < DEBUG_RAW_INTERVAL_MS) {
    return;
  }
  const uint32_t elapsed = debugLastRawMs == 0 ? DEBUG_RAW_INTERVAL_MS : now - debugLastRawMs;
  const float effectiveRate = static_cast<float>(debugPpgProcessed) * 1000.0f / elapsed;
  const uint32_t ppgSamples = debugPpgProcessed;
  char ir[24];
  char red[24];
  char gsr[24];
  char accel[24];
  debugNumber(gsr, sizeof(gsr), debugLastGsrAdc, 3);
  debugNumber(accel, sizeof(accel), debugLastAccelMag, 5);
  if (debugHavePpg) {
    snprintf(ir, sizeof(ir), "%ld", debugLastIr);
    snprintf(red, sizeof(red), "%ld", debugLastRed);
  } else {
    snprintf(ir, sizeof(ir), "na");
    snprintf(red, sizeof(red), "na");
  }
  debugWriteLine(
      "@RAW t=%lu ir=%s red=%s gsr_adc=%s temp_c=%.3f hum_pct=na accel_mag=%s "
      "finger=%d motion=%d state=%s eff_rate_hz=%.3f ppg_samples=%lu fifo_drop=na dbg_drop=%lu heap_free=%lu\n",
      static_cast<unsigned long>(now), ir, red, gsr, lastTempC, accel,
      currentFinger ? 1 : 0, currentMotion ? 1 : 0, debugStateName(), effectiveRate,
      static_cast<unsigned long>(ppgSamples), static_cast<unsigned long>(dbg_drop),
      static_cast<unsigned long>(ESP.getFreeHeap()));
  debugPpgProcessed = 0;
  debugLastRawMs = now;
}

void debugEmitBeat(uint32_t now, long ir, const char* rr, const char* bpm,
                   const char* accepted, const char* reason) {
  debugWriteLine("@BEAT t=%lu ir=%ld rr_ms=%s bpm=%s accepted=%s reason=%s\n",
                 static_cast<unsigned long>(now), ir, rr, bpm, accepted, reason);
}

void debugEmitWindow(uint32_t endMs, float hr, float rmssd, float eda,
                     float deltaTemp, const float* modelInput, bool allowed,
                     int prediction, const char* skipReason) {
  const float fingerFraction = windowPpgSamples == 0
                                   ? 0.0f
                                   : static_cast<float>(windowFingerSamples) /
                                         windowPpgSamples;
  char z0[24], z1[24], z2[24], z3[24];
  if (modelInput == nullptr) {
    snprintf(z0, sizeof(z0), "na");
    snprintf(z1, sizeof(z1), "na");
    snprintf(z2, sizeof(z2), "na");
    snprintf(z3, sizeof(z3), "na");
  } else {
    debugNumber(z0, sizeof(z0), modelInput[0], 7);
    debugNumber(z1, sizeof(z1), modelInput[1], 7);
    debugNumber(z2, sizeof(z2), modelInput[2], 7);
    debugNumber(z3, sizeof(z3), modelInput[3], 7);
  }
  char predictionText[8];
  if (prediction < 0) {
    snprintf(predictionText, sizeof(predictionText), "na");
  } else {
    snprintf(predictionText, sizeof(predictionText), "%d", prediction);
  }
  debugWinId++;
  debugWriteLine(
      "@WIN t=%lu win_id=%lu t_start=%lu t_end=%lu hr_count=%lu rr_count=%lu rmssd_count=%lu "
      "gsr_count=%lu temp_count=na motion_samples=na ppg_samples=%lu finger_samples=%lu finger_fraction=%.5f "
      "hr=%.5f rmssd=%.5f eda=%.5f dtemp=%.5f z0=%s z1=%s z2=%s z3=%s "
      "pred_allowed=%d pred=%s skip_reason=%s\n",
      static_cast<unsigned long>(endMs), static_cast<unsigned long>(debugWinId),
      static_cast<unsigned long>(windowStartedMs), static_cast<unsigned long>(endMs),
      static_cast<unsigned long>(windowHr.count),
      static_cast<unsigned long>(windowRrCount),
      static_cast<unsigned long>(windowRrCount > 0 ? windowRrCount - 1 : 0),
      static_cast<unsigned long>(windowEda.count),
      static_cast<unsigned long>(windowPpgSamples),
      static_cast<unsigned long>(windowFingerSamples),
      fingerFraction,
      hr, rmssd, eda, deltaTemp, z0,
      z1, z2, z3, allowed ? 1 : 0, predictionText, skipReason);
}

void debugPeriodic(uint32_t now) {
  if (debugLastCfgMs == 0 || now - debugLastCfgMs >= DEBUG_CFG_INTERVAL_MS) {
    debugEmitConfig(now, debugLastCfgMs != 0);
    if (baseline.valid) {
      debugEmitCalibration("done", "na", true, false);
    }
    debugLastCfgMs = now;
  }
  if (debugLastRawMs == 0 || now - debugLastRawMs >= DEBUG_RAW_INTERVAL_MS) {
    debugEmitRaw(now);
    if (deviceState == DEVICE_CALIBRATING) {
      debugEmitCalibrationSample();
    }
  }
}
#endif

void resetRr(float* values, size_t& count) {
  count = 0;
  for (size_t i = 0; i < MAX_RR_INTERVALS; i++) {
    values[i] = 0.0f;
  }
}

void resetCalibration() {
  calibrationHr.reset();
  calibrationRmssd.reset();
  calibrationEda.reset();
  resetRr(calibrationRrMs, calibrationRrCount);
  baseline = Baseline{};
  lastBeatMs = 0;
  firstTempC = NAN;
  lastTempC = NAN;
  calibrationFingerSamples = 0;
  calibrationPpgSamples = 0;
}

void addRr(float* values, size_t& count, float rrMs) {
  if (count < MAX_RR_INTERVALS) {
    values[count++] = rrMs;
    return;
  }
  // Keep the most recent intervals if an unusually high number of beats is
  // observed in one window.
  memmove(values, values + 1, (MAX_RR_INTERVALS - 1) * sizeof(float));
  values[MAX_RR_INTERVALS - 1] = rrMs;
}

float calculateRmssd(const float* values, size_t count) {
  if (count < 2) {
    return NAN;
  }
  double sumSquares = 0.0;
  for (size_t i = 1; i < count; i++) {
    const float difference = values[i] - values[i - 1];
    sumSquares += static_cast<double>(difference) * difference;
  }
  return static_cast<float>(sqrt(sumSquares / (count - 1)));
}

void writeMpuRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(MPU6050_ADDR);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

bool readMpuAcceleration(float& ax, float& ay, float& az) {
  Wire.beginTransmission(MPU6050_ADDR);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0 || Wire.requestFrom(MPU6050_ADDR, 6) != 6) {
    return false;
  }
  const int16_t rawAx = static_cast<int16_t>((Wire.read() << 8) | Wire.read());
  const int16_t rawAy = static_cast<int16_t>((Wire.read() << 8) | Wire.read());
  const int16_t rawAz = static_cast<int16_t>((Wire.read() << 8) | Wire.read());
  ax = rawAx / 16384.0f;
  ay = rawAy / 16384.0f;
  az = rawAz / 16384.0f;
  return true;
}

void sampleMotion(uint32_t now) {
  if (!mpuReady || now - lastMpuSampleMs < MPU_SAMPLE_MS) {
    return;
  }
  lastMpuSampleMs = now;

  float ax, ay, az;
  if (!readMpuAcceleration(ax, ay, az)) {
#if SUAKA_SERIAL_MONITOR
    debugLastAccelMag = NAN;
#endif
    currentMotion = false;
    return;
  }

  // A coarse motion gate for this first hardware test. It prevents beats
  // observed during strong movement from entering the HR/HRV window.
  const float magnitude = sqrt(ax * ax + ay * ay + az * az);
#if SUAKA_SERIAL_MONITOR
  debugLastAccelMag = magnitude;
#endif
  currentMotion = fabs(magnitude - 1.0f) > 0.20f;
  motionSeenInWindow = motionSeenInWindow || currentMotion;
}

void sampleTemperature(uint32_t now) {
  if (!sht31Ready || now - lastTempSampleMs < TEMP_SAMPLE_MS) {
    return;
  }
  lastTempSampleMs = now;
  const float tempC = sht31.readTemperature();
  if (isnan(tempC)) {
    return;
  }
  if (isnan(firstTempC)) {
    firstTempC = tempC;
  }
  lastTempC = tempC;
}

void sampleGsr(uint32_t now, Stats& target) {
  if (now - lastGsrSampleMs < GSR_SAMPLE_MS) {
    return;
  }
  lastGsrSampleMs = now;
  const float gsrValue = static_cast<float>(analogRead(GSR_ADC_PIN));
  target.add(gsrValue);
#if SUAKA_SERIAL_MONITOR
  debugLastGsrAdc = gsrValue;
#endif
}

void processHeartSamples() {
  if (!max30102Ready) {
    return;
  }
  particleSensor.check();
  while (particleSensor.available()) {
    const long irValue = particleSensor.getIR();
    currentFinger = irValue >= PPG_FINGER_THRESHOLD;
    if (deviceState == DEVICE_CALIBRATING) {
      calibrationPpgSamples++;
      if (currentFinger) {
        calibrationFingerSamples++;
      }
    } else if (deviceState == DEVICE_RUNNING) {
      windowPpgSamples++;
      if (currentFinger) {
        windowFingerSamples++;
      }
    }
#if SUAKA_SERIAL_MONITOR
    const long redValue = particleSensor.getRed();
    debugLastIr = irValue;
    debugLastRed = redValue;
    debugHavePpg = true;
    debugPpgProcessed++;
    debugPpgSampleNumber++;
    if (debugPpgSampleNumber % DEBUG_PPG_DECIMATE == 0) {
      debugWriteLine("@S t=%lu ir=%ld red=%ld\n",
                     static_cast<unsigned long>(millis()), irValue, redValue);
    }
#endif
    particleSensor.nextSample();

    if (!currentFinger) {
      // A stale beat timestamp can turn the first noisy beat after contact
      // into a plausible-looking RR interval. Start a fresh beat sequence.
      lastBeatMs = 0;
      continue;
    }

    if (currentMotion || !checkForBeat(irValue)) {
      continue;
    }

    const uint32_t now = millis();
    if (lastBeatMs != 0) {
      const uint32_t rrMs = now - lastBeatMs;
      if (rrMs >= 250 && rrMs <= 2000) {
        const float bpm = 60000.0f / rrMs;
        const float rr = static_cast<float>(rrMs);
#if SUAKA_SERIAL_MONITOR
        char bpmText[24];
        snprintf(bpmText, sizeof(bpmText), "%.5f", bpm);
        char rrText[24];
        snprintf(rrText, sizeof(rrText), "%lu", static_cast<unsigned long>(rrMs));
        debugEmitBeat(now, irValue, rrText, bpmText, "1", "accepted");
#endif
        windowHr.add(bpm);
        addRr(windowRrMs, windowRrCount, rr);
        if (deviceState == DEVICE_CALIBRATING) {
          calibrationHr.add(bpm);
          addRr(calibrationRrMs, calibrationRrCount, rr);
        }
      } else {
#if SUAKA_SERIAL_MONITOR
        char rrText[24];
        snprintf(rrText, sizeof(rrText), "%lu", static_cast<unsigned long>(rrMs));
        debugEmitBeat(now, irValue, rrText, "nan", "0", "rr_out_of_range");
#endif
      }
    } else {
#if SUAKA_SERIAL_MONITOR
      debugEmitBeat(now, irValue, "na", "nan", "na", "first_beat");
#endif
    }
    lastBeatMs = now;
  }
}

void resetWindow() {
  windowHr.reset();
  windowEda.reset();
  resetRr(windowRrMs, windowRrCount);
  firstTempC = NAN;
  lastTempC = NAN;
  motionSeenInWindow = false;
  windowFingerSamples = 0;
  windowPpgSamples = 0;
  windowStartedMs = millis();
}

bool finishCalibration() {
  // RMSSD is one calibration feature for the complete interval. Do not add
  // the cumulative RMSSD once per beat; that creates a near-constant series
  // whose standard deviation collapses to the 1 ms floor.
  if (calibrationRrCount >= 2) {
    calibrationRmssd.add(calculateRmssd(calibrationRrMs, calibrationRrCount));
  }
  baseline.hrMean = calibrationHr.mean();
  baseline.hrStd = max(calibrationHr.stddev(), 1.0f);
  baseline.rmssdMean = calibrationRmssd.mean();
  baseline.rmssdStd = max(calibrationRmssd.stddev(), 1.0f);
  baseline.edaMean = calibrationEda.mean();
  baseline.edaStd = max(calibrationEda.stddev(), 1.0f);
  const float fingerFraction = calibrationPpgSamples == 0
                                   ? 0.0f
                                   : static_cast<float>(calibrationFingerSamples) /
                                         calibrationPpgSamples;
  baseline.valid = calibrationHr.count >= MIN_WINDOW_BEATS &&
                   calibrationRrCount >= MIN_WINDOW_BEATS &&
                   calibrationRmssd.count > 0 && calibrationPpgSamples > 0 &&
                   fingerFraction >= MIN_FINGER_FRACTION &&
                   !isnan(baseline.hrMean) && !isnan(baseline.rmssdMean) &&
                   !isnan(baseline.edaMean);
  return baseline.valid;
}

void printCalibration() {
  Serial.println("[CAL] Baseline RAM:");
  Serial.printf("[CAL] HR     mean=%.3f std=%.3f\n", baseline.hrMean, baseline.hrStd);
  Serial.printf("[CAL] RMSSD  mean=%.3f std=%.3f\n", baseline.rmssdMean, baseline.rmssdStd);
  Serial.printf("[CAL] EDA    mean=%.3f std=%.3f ADC\n", baseline.edaMean, baseline.edaStd);
  Serial.printf("[CAL] valid=%s\n", baseline.valid ? "true" : "false");
}

void runPrediction() {
#if SUAKA_SERIAL_MONITOR
  const uint32_t windowEndMs = millis();
#endif
  const float hr = windowHr.mean();
  const float rmssd = calculateRmssd(windowRrMs, windowRrCount);
  const float edaMean = windowEda.mean();
  const float deltaTemp = isnan(firstTempC) || isnan(lastTempC) ? NAN : lastTempC - firstTempC;
  const float fingerFraction = windowPpgSamples == 0
                                   ? 0.0f
                                   : static_cast<float>(windowFingerSamples) /
                                         windowPpgSamples;

  const bool insufficientPpg = windowHr.count < MIN_WINDOW_BEATS ||
                               windowRrCount < MIN_WINDOW_BEATS ||
                               windowPpgSamples == 0 ||
                               fingerFraction < MIN_FINGER_FRACTION;
  if (!baseline.valid || insufficientPpg || isnan(hr) || isnan(rmssd) ||
      isnan(edaMean) || isnan(deltaTemp)) {
    Serial.println("[AI] Window invalid: insufficient clean sensor data; prediction skipped.");
    Serial.printf("[AI] hr=%s rmssd=%s eda=%s delta_temp=%s motion=%s\n",
                  isnan(hr) ? "nan" : "ok", isnan(rmssd) ? "nan" : "ok",
                  isnan(edaMean) ? "nan" : "ok", isnan(deltaTemp) ? "nan" : "ok",
                  motionSeenInWindow ? "true" : "false");
#if SUAKA_SERIAL_MONITOR
    const char* skipReason = !baseline.valid ? "baseline_invalid"
                                             : insufficientPpg ? "insufficient_ppg_contact"
                                             : isnan(hr) ? "hr_nan"
                                             : isnan(rmssd) ? "rmssd_nan"
                                             : isnan(edaMean) ? "eda_nan"
                                                               : "dtemp_nan";
    debugEmitWindow(windowEndMs, hr, rmssd, edaMean, deltaTemp, nullptr, false, -1,
                    skipReason);
#endif
    return;
  }

  float features[4] = {
      (hr - baseline.hrMean) / baseline.hrStd,
      (rmssd - baseline.rmssdMean) / baseline.rmssdStd,
      (edaMean - baseline.edaMean) / baseline.edaStd,
      deltaTemp,
  };

  const uint32_t startMicros = micros();
  const int prediction = classifier.predict(features);
  const uint32_t elapsedMicros = micros() - startMicros;

#if SUAKA_SERIAL_MONITOR
  debugEmitWindow(windowEndMs, hr, rmssd, edaMean, deltaTemp, features, true, prediction,
                  "na");
#endif

  const uint32_t now = millis();
  bool hapticOn = false;
  if (prediction == 1 && (lastHapticMs == 0 || now - lastHapticMs >= HAPTIC_COOLDOWN_MS)) {
    hapticOn = true;
    lastHapticMs = now;
    if (ENABLE_HAPTIC) {
      digitalWrite(HAPTIC_PIN, HIGH);
      delay(500);
      digitalWrite(HAPTIC_PIN, LOW);
    }
#if SUAKA_SERIAL_MONITOR
    debugEmitEvent(now, "haptic_trigger", "prediction_1");
#endif
  }

  Serial.println("----------------------------------------");
  Serial.printf("[AI] features raw: HR=%.3f RMSSD=%.3f EDA_ADC=%.3f DeltaTemp_C=%.5f\n",
                hr, rmssd, edaMean, deltaTemp);
  Serial.printf("[AI] features in : [%.5f, %.5f, %.5f, %.5f]\n",
                features[0], features[1], features[2], features[3]);
  Serial.printf("[AI] prediction   : %d (%s)\n", prediction,
                prediction == 1 ? "STRESS" : "NORMAL");
  Serial.printf("[AI] haptic level : %s (enabled=%s)\n",
                hapticOn ? "true" : "false", ENABLE_HAPTIC ? "true" : "false");
  Serial.printf("[AI] inference    : %lu us | motion=%s | heap=%lu\n",
                static_cast<unsigned long>(elapsedMicros),
                motionSeenInWindow ? "true" : "false",
                static_cast<unsigned long>(ESP.getFreeHeap()));
  Serial.println("----------------------------------------");
}

void scanI2cBus() {
  Serial.println("[I2C] Scanning bus...");

  uint8_t found = 0;

  for (uint8_t address = 1; address < 127; address++) {
    Wire.beginTransmission(address);
    const uint8_t result = Wire.endTransmission();

    if (result == 0) {
      Serial.printf("[I2C] Found device at 0x%02X\n", address);
      found++;
    }
  }

  if (found == 0) {
    Serial.println("[I2C] No devices found");
  }
}

void setupSensors() {
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  Wire.setClock(I2C_CLOCK_HZ);

  scanI2cBus();

  // The MAX3010x library calls Wire.begin() internally and requests a fast
  // bus. Restore the explicit XIAO pins and a conservative 100 kHz bus after
  // initialization so the shared Grove/I2C wiring remains stable.
  max30102Ready = particleSensor.begin(Wire, I2C_CLOCK_HZ, MAX30102_ADDR);
  if (max30102Ready) {
    particleSensor.setup(0x3F, 4, 2, 400, 411, 16384);
    particleSensor.setPulseAmplitudeRed(0x0A);
    particleSensor.setPulseAmplitudeGreen(0);
  }

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  Wire.setClock(I2C_CLOCK_HZ);

  sht31Ready = sht31.begin(SHT31_ADDR);

  Wire.beginTransmission(MPU6050_ADDR);
  mpuReady = Wire.endTransmission() == 0;
  if (mpuReady) {
    writeMpuRegister(0x6B, 0x00);
    writeMpuRegister(0x1C, 0x00);
  }

  analogReadResolution(12);
  pinMode(GSR_ADC_PIN, INPUT);
  pinMode(HAPTIC_PIN, OUTPUT);
  digitalWrite(HAPTIC_PIN, LOW);

  Serial.printf("[SENSOR] MAX30102 0x57: %s\n", max30102Ready ? "OK" : "FAIL");
  Serial.printf("[SENSOR] SHT31   0x44: %s\n", sht31Ready ? "OK" : "FAIL");
  Serial.printf("[SENSOR] MPU6050 0x68: %s\n", mpuReady ? "OK" : "FAIL");
  Serial.println("[SENSOR] GSR on D0; haptic output on D8 (disabled by default)");
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println();
  Serial.println("=== SUAKA V5 SENSOR + EDGE AI TEST ===");
  Serial.println("Features: [HR, HRV_RMSSD, EDA_mean, DeltaTemp]");
  Serial.println("DeltaTemp: temp_last_window - temp_first_window (raw C)");
  Serial.println("MQTT: disabled for this first local inference test");

  setupSensors();
  resetCalibration();
  calibrationStartedMs = millis();
  windowStartedMs = calibrationStartedMs;
  deviceState = DEVICE_CALIBRATING;
  Serial.println("[STATE] calibrating for 30 seconds; keep the sensors still and attached.");
#if SUAKA_SERIAL_MONITOR
  debugEmitConfig(calibrationStartedMs, false);
  debugLastCfgMs = calibrationStartedMs;
  debugEmitCalibrationStart();
  debugEmitEvent(calibrationStartedMs, "state", "calibrating");
#endif
}

void loop() {
  const uint32_t now = millis();
  sampleMotion(now);
  processHeartSamples();

  if (deviceState == DEVICE_CALIBRATING) {
    sampleGsr(now, calibrationEda);
    sampleTemperature(now);
    if (now - calibrationStartedMs >= CALIBRATION_MS) {
      if (finishCalibration()) {
        printCalibration();
#if SUAKA_SERIAL_MONITOR
        debugEmitCalibration("done", "na", false, false);
#endif
        deviceState = DEVICE_RUNNING;
        resetWindow();
        Serial.println("[STATE] running; collecting the first 60-second feature window.");
#if SUAKA_SERIAL_MONITOR
        debugEmitEvent(now, "state", "running");
#endif
      } else {
        Serial.println("[CAL] Failed: insufficient valid HR/HRV/EDA data. Restart and check contact.");
#if SUAKA_SERIAL_MONITOR
        debugEmitCalibration("failed", "insufficient_valid_hr_hrv_eda", false, true);
        debugEmitEvent(now, "error_contact", "calibration_failed");
#endif
        resetCalibration();
        calibrationStartedMs = now;
      }
    }
#if SUAKA_SERIAL_MONITOR
    debugPeriodic(now);
#endif
    delay(1);
    return;
  }

  if (deviceState == DEVICE_RUNNING) {
    sampleGsr(now, windowEda);
    sampleTemperature(now);
    if (now - windowStartedMs >= FEATURE_WINDOW_MS) {
      runPrediction();
      resetWindow();
    }
  }

#if SUAKA_SERIAL_MONITOR
  debugPeriodic(now);
#endif
  delay(1);
}
