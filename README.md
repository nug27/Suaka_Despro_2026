# experiment/sensor-evidence

Branch **eksperimen yang terpisah total** dari pekerjaan utama SUAKA.

- Branch ini **orphan**: tidak punya riwayat bersama dengan `main`, `firmware`, `software`, dll.
  Merge ke branch tim tidak dimaksudkan dan tidak boleh dilakukan.
- Isinya cuma satu "ruang": [`sensor_evidence_lab/`](sensor_evidence_lab/), paket investigasi bukti
  sensor (firmware bukti, tools analisis Python, dokumentasi, hasil).
- GUI Python `suaka_hw_logger` **tidak** disertakan.

Mulai dari:
1. [`sensor_evidence_lab/CLAUDE.md`](sensor_evidence_lab/CLAUDE.md): aturan, brief, hasil sementara, langkah berikutnya
2. [`sensor_evidence_lab/INVESTIGASI.md`](sensor_evidence_lab/INVESTIGASI.md): hipotesis, bukti, log sesi
3. [`sensor_evidence_lab/README.md`](sensor_evidence_lab/README.md): cara pakai firmware & tools

Checkout terpisah tanpa mengganggu working tree utama:

```bash
git fetch origin
git worktree add ../SUAKA_experiment_branch experiment/sensor-evidence
```
