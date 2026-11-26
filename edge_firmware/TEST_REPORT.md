# Test report

## Sudah dijalankan

[VERIFIED-RUN] `rg --files` memverifikasi basis firmware, ekspor HR-only, GUI, dan rekaman target tersedia.

[VERIFIED-RUN] Parser GUI diperiksa; parser data hanya menerima `H`, `D`, `S`, dan `I`, sehingga prefix `@PRED` aman.

[VERIFIED-RUN] Salinan `suaka_hw_logger_ai` dibuat dari `suaka_hw_logger`.

## Belum dijalankan / terblokir

[VERIFIED-RUN] Script Python terblokir: launcher `C:\Users\Wiellona\AppData\Local\Microsoft\WindowsApps\python.exe` gagal diakses dan `py -3` tidak tersedia.

[ASSUMPTION] WESAD parity, build PlatformIO, replay, heap/waktu, Wi-Fi/MQTT, rate FIFO, dan validasi payload belum dijalankan.

[ASSUMPTION] Tidak ada angka estimator atau hardware yang dilaporkan tanpa run yang berhasil.

## Pertanyaan terbuka

- Detik mulai blok tenang/olahraga/pemulihan untuk pembanding smartwatch?
- Ambang IR minimum sensor final: 5000 atau 50000?
- Broker hotspot mengizinkan anonymous port 1883?
- Kapan INA219 diberi suplai tetap agar placeholder baterai dapat diganti?
