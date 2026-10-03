import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";

export default function PenyintasFormPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="space-y-6">
        <h1 className="text-4xl font-bold text-[#1D2939]">Data Penyintas</h1>
        <div className="rounded-xl border border-[#EAECF0] bg-white p-6">
          <div className="space-y-8">
            <section>
              <h2 className="text-sm font-semibold text-[#1D2939]">
                Data Penyintas
              </h2>
              <div className="mt-4 border-b border-[#D0D5DD]" />

              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <InputField
                  label="Nama Lengkap"
                  placeholder="Masukkan nama lengkap"
                  className="md:col-span-2"
                />

                <SelectField label="Jenis Kelamin" defaultValue="">
                  <option value="" disabled>
                    Pilih jenis kelamin
                  </option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </SelectField>

                <InputField label="Tanggal Lahir" type="date" />
                <InputField
                  label="Alamat Tinggal Saat Ini"
                  placeholder="Masukkan alamat lengkap"
                  className="md:col-span-2"
                />
              </div>
            </section>

            <section>
              <h2 className="text-sm font-semibold text-[#1D2939]">
                Data Kontak Darurat Penyintas
              </h2>
              <div className="mt-4 border-b border-[#D0D5DD]" />

              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <InputField
                  label="Nama Lengkap Kontak Darurat"
                  placeholder="Masukkan nama kontak"
                />
                <InputField
                  label="Nomor Telepon"
                  placeholder="Masukkan nomor telepon"
                />
                <SelectField label="Hubungan dengan Penyintas" defaultValue="">
                  <option value="" disabled>
                    Pilih hubungan
                  </option>
                  <option value="orang-tua">Orang Tua</option>
                  <option value="saudara">Saudara</option>
                  <option value="pasangan">Pasangan</option>
                  <option value="teman">Teman</option>
                </SelectField>
              </div>
            </section>

            <section>
              <h2 className="text-sm font-semibold text-[#1D2939]">
                Informasi Layanan & Perangkat
              </h2>
              <div className="mt-4 border-b border-[#D0D5DD]" />

              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <SelectField label="Posko Pendampingan" defaultValue="">
                  <option value="" disabled>
                    Pilih posko
                  </option>
                  <option value="utara">Posko Utara</option>
                  <option value="selatan">Posko Selatan</option>
                  <option value="tengah">Posko Tengah</option>
                </SelectField>

                <SelectField label="Nakes Pendamping" defaultValue="">
                  <option value="" disabled>
                    Pilih nakes
                  </option>
                  <option value="dr-ayu">dr. Ayu Saputra</option>
                  <option value="dr-bima">dr. Bima Wibowo</option>
                  <option value="nurse-sinta">Sinta Dewi</option>
                </SelectField>

                <SelectField label="ID Perangkat SUAKA" defaultValue="">
                  <option value="" disabled>
                    Pilih perangkat
                  </option>
                  <option value="suaka-001">SUAKA-001</option>
                  <option value="suaka-002">SUAKA-002</option>
                  <option value="suaka-003">SUAKA-003</option>
                </SelectField>
              </div>
            </section>

            <footer className="flex justify-end gap-4 pt-2">
              <Button variant="outline">Batal</Button>
              <Button variant="primary">Simpan</Button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
