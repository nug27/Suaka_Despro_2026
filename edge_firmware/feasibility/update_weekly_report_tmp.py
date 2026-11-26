from pathlib import Path
from shutil import copy2
from docx import Document

src=Path(r'C:\Users\Wiellona\Downloads\Laporan Pekanan Individu_Wiellona Darlene Oderia Saragih_Pekan 10.docx')
out=Path(r'C:\wiellona\sem7\despro\Laporan Pekanan Individu_Wiellona Darlene Oderia Saragih_Pekan 11_Updated.docx')
copy2(src,out); d=Document(out)

def p(i,s): d.paragraphs[i].text=s
p(0,'LAPORAN PEKANAN INDIVIDU - PEKAN 11')
p(1,'Capstone Project Desain Proyek 2')
p(6,'Target pekan ini difokuskan pada validasi integrasi sensor, evaluasi kelayakan model berbasis WESAD, dan demonstrasi alur PPG hingga prediksi probabilistik.')
p(11,'Total Jam Kerja Minggu Ini : 26 Jam')
texts={
15:'Melakukan audit pipeline edge dan dokumentasi integrasi sensor berdasarkan session 2–7 November 2026.',
16:'Menjalankan uji kelayakan WESAD dengan fitur sensor-agnostic dan normalisasi baseline V1 N=2 menggunakan LOSO 15 subject.',
17:'Membuat model HR-only untuk kondisi demo ketika GSR belum tersedia, termasuk ekspor model, konstanta baseline, dan koefisien logit.',
18:'Meninjau hasil firmware logger dan diagnostik I2C, termasuk status MAX30102, MPU6050, SHT31, INA219, dan GSR.',
19:'Menjalankan GUI logger live dan merekam CSV dengan waktu perangkat t_ms dan kolom ir untuk alur prediksi PPG.',
20:'Menguji live_predict.py dengan baseline dua menit, window 60 detik, stride 15 detik, probabilitas stress, keyakinan, dan kontribusi fitur.',
21:'Menguji validasi window berdasarkan ambang IR, fraksi IR valid, dan fraksi RR valid; window tidak valid ditolak dari prediksi.',
22:'Mendokumentasikan keterbatasan session hardware dan memisahkan hasil demo PPG dari klaim akurasi hardware.',
25:'Source code firmware logger dan salinan GUI live dengan flush CSV.',
26:'Model HR-only Logistic Regression, konstanta baseline V1 N=2, koefisien logit, dan model HR+EDA hasil feasibility.',
27:'GUI logger live, CSV sesi hardware, live_log.csv, serta skrip live prediction.',
28:'Laporan evaluasi WESAD, hasil LOSO, robustness, selftest, dan offline scoring session.',
29:'Dokumentasi keterbatasan MQTT dan pemisahan antara telemetry/demo hardware dan evaluasi offline.',
30:'Log I2C dan session CSV 6–7 November 2026 untuk diagnosis sensor dan demonstrasi PPG.',
36:'Pada pekan ini, pekerjaan berfokus pada verifikasi session hardware dan pembuktian alur demo PPG-only. GUI logger berhasil merekam CSV dengan waktu perangkat t_ms dan kolom ir. live_predict.py membaca CSV yang sedang ditulis, melakukan kalibrasi baseline V1 selama dua window 60 detik, lalu menghasilkan prediksi setiap 15 detik dengan probabilitas, label, keyakinan, dan kontribusi fitur.',
37:'Hasil session menunjukkan sensor dapat terdeteksi pada awal sesi logger, tetapi kualitas dan stabilitas tiap komponen tetap perlu dipisahkan dari hasil model. INA219 masih menunjukkan retry/error dan vbus 0 V pada session. Karena GSR belum tersedia untuk demo, jalur yang digunakan adalah model HR-only. Evaluasi WESAD menunjukkan HR+EDA BA 0.9292 dan HR-only BA 0.8455, tetapi feasibility tetap NO-GO karena worst-subject V1 N=2 hanya 0.5417.',
42:'Kendala utama session adalah ketidakstabilan pembacaan sensor dan perbedaan antara kontrak model WESAD dengan hardware SUAKA. Audit juga mencatat bahwa unit EDA WESAD dan runtime berbeda, suhu SHT31 bukan modality yang sama dengan suhu kulit WESAD, dan provenance model.h terbaru tidak dapat dibuktikan. Oleh karena itu hasil WESAD diperlakukan sebagai uji kelayakan, bukan akurasi hardware.',
49:'Gambar 1 Hasil live prediction PPG dari CSV logger',
51:'Gambar 2 GUI logger dan status sensor pada session hardware',
71:'Berhasil menjalankan GUI logger live dan merekam CSV PPG dengan kolom t_ms dan ir.',
72:'Status sensor dapat ditampilkan di GUI, tetapi GSR belum digunakan pada jalur model demo karena hardware GSR belum terpasang.',
73:'Pipeline demo dipersempit menjadi HR-only agar sesuai dengan hardware yang tersedia; hasil HR+EDA tetap disimpan sebagai pembanding WESAD.',
74:'Masalah sensor dipisahkan menjadi status deteksi, kualitas IR/PPG, retry I2C, dan validitas window sebelum inferensi.',
75:'Alur sensor–CSV–baseline–model–prediksi berhasil didemonstrasikan; integrasi MQTT sensor fisik belum menjadi bukti pada session ini.',
78:'Validasi kestabilan koneksi, wiring, dan suplai sensor fisik.',
79:'Stabilisasi pembacaan MAX30102 dan verifikasi output MPU6050 pada session panjang.',
80:'Integrasi telemetry sensor fisik dengan MQTT setelah jalur sensor stabil.',
81:'Pengujian end-to-end dengan pemisahan jelas antara demo pipeline dan validasi hardware.',
82:'Kalibrasi model dan uji domain gap menggunakan data hardware nyata setelah GSR tersedia.',
85:'Model WESAD dengan BA tinggi belum membuktikan kesiapan hardware; worst-subject dan domain gap harus tetap dilaporkan.',
86:'Validasi komunikasi fisik dan kualitas window perlu dilakukan sebelum menafsirkan probabilitas stress.',
87:'Fraksi IR valid dan fraksi RR valid menjadi gate penting agar window buruk tidak diprediksi.',
88:'Baseline, scaler, urutan fitur, unit sensor, dan fs sampling harus menjadi satu kontrak deployment.',
89:'CSV dengan t_ms dan live_log.csv membantu memisahkan keterlambatan buffering, invalid window, dan keluaran model.',
}
for i,s in texts.items(): p(i,s)
p(98,'Tanggal\t: 7 November 2026'); p(104,'Tanggal\t: 7 November 2026')

t=d.tables
t[0].cell(7,1).text='11'; t[0].cell(8,1).text='2–7 November 2026'
for i,row in enumerate([
['1','Memvalidasi session hardware dan kualitas sensor','Log sensor dan status komponen terdokumentasi','Sebagian tercapai'],
['2','Menguji kelayakan model WESAD dan model HR-only','Hasil LOSO, Brier, selftest, dan export model','Tercapai untuk feasibility, NO-GO deployment'],
['3','Mendemonstrasikan live prediction dari CSV PPG','Baseline 2 menit dan prediksi probabilistik tiap 15 detik','Tercapai'],
['4','Menyusun dokumentasi dan scoring offline','Report, windows.csv, timeline.png, dan summary.md','Tercapai']],1):
    for j,v in enumerate(row): t[1].rows[i].cells[j].text=v
for i,row in enumerate([
['Senin–Kamis, 2–5/11/2026','Mengaudit kompatibilitas model–firmware, normalisasi, unit EDA, suhu, dan status model.h; menyiapkan uji kelayakan WESAD.','', 'COMPAT_REPORT.md, FEASIBILITY_REPORT.md'],
['Jumat, 6/11/2026','Menganalisis log sensor lama, menyusun session report, memperbarui diagnosis I2C, dan membangun sketch diagnostik I2C.','', 'SESSION_REPORT_20261106.md, i2c_diag'],
['Sabtu, 7/11/2026','Menjalankan GUI logger live, merekam CSV PPG, menjalankan live_predict.py dengan baseline 2 menit, serta menguji hasil HR-only dan selftest.','', 'CSV session, live_log.csv, HR_ONLY_RESULTS.md, SELFTEST_RESULTS.md']],1):
    for j,v in enumerate(row): t[2].rows[i].cells[j].text=v
t[3].cell(1,1).text='Audit model/firmware, evaluasi WESAD LOSO, model HR-only, selftest, live prediction, dan scoring offline.'
t[3].cell(1,2).text='1. Feasibility selesai dengan HR+EDA BA 0.9292 dan HR-only BA 0.8455, tetapi verdict NO-GO karena worst-subject 0.5417.\n2. Demo PPG-only berhasil menghasilkan CSV, baseline, probabilitas, dan live_log.\n3. Integrasi GSR/MQTT hardware belum terbukti.'
t[3].cell(1,3).text='85%'
for i,row in enumerate([
['1','INA219 menunjukkan retry/error dan vbus 0 V pada session','Status daya/tegangan tidak dapat dijadikan indikator sensor sehat','Sedang'],
['2','Kualitas IR/PPG dapat turun saat kontak berubah','Window ditandai DATA TIDAK VALID dan prediksi ditahan','Tinggi'],
['3','WESAD berbeda dari hardware MAX30102/GSR','Hasil offline tidak boleh disebut akurasi hardware','Tinggi'],
['4','GSR belum terpasang pada demo','Jalur yang digunakan adalah HR-only','Sedang'],
['5','Worst-subject V1 N=2 masih 0.5417','Feasibility belum memenuhi kriteria GO','Tinggi']],1):
    for j,v in enumerate(row): t[4].rows[i].cells[j].text=v
for i,row in enumerate([
['Kualitas PPG/IR','Uji contact gate, IR threshold, rate efektif, dan wiring MAX30102','Wiellona','Pekan berikutnya'],
['INA219','Periksa VCC 3V3, bus, dan retry/error pada session baru','Wiellona','Pekan berikutnya'],
['GSR dan unit EDA','Pasang GSR, dokumentasikan konversi µS/ADC, lalu uji ulang','Wiellona','Pekan berikutnya'],
['Model deployment','Samakan kontrak baseline/scaler dan lakukan golden-vector test sebelum firmware export','Wiellona','Pekan berikutnya'],
['MQTT sensor fisik','Uji koneksi ESP32 ke broker setelah logger stabil','Wiellona','Pekan berikutnya']],1):
    for j,v in enumerate(row): t[5].rows[i].cells[j].text=v
for i,row in enumerate([
['1','Stabilisasi dan dokumentasi sensor fisik','CSV dengan IR stabil, status I2C, dan session panjang','8'],
['2','Uji GSR dan kontrak unit EDA','Model/fitur EDA dapat dibandingkan secara konsisten','6'],
['3','Uji MQTT dengan telemetry sensor fisik','ESP32 terbukti mengirim data ke broker','6'],
['4','Validasi end-to-end dan revisi feasibility','Pipeline sensor–model–aplikasi terdokumentasi tanpa klaim klinis','6']],1):
    for j,v in enumerate(row): t[6].rows[i].cells[j].text=v
d.save(out); print(out)
