# SPPku — Aplikasi Pembayaran SPP
**Madrasah Aliyah Darul Ma'arif** (kelas X, XI, XII) • PHP + MySQL • XAMPP

## Fitur
- **Dashboard** bergaya modern (hijau-putih): jumlah siswa, siswa per kelas, penerimaan, tunggakan, grafik bulanan, penunggak terbesar, pembayaran terbaru.
- **Data Siswa** — lihat semua kelas, per tingkat (X/XI/XII), atau per rombel (X-1 … XII-4); saring **sudah bayar / belum bayar / belum ada tagihan**, bisa per bulan.
- **Impor Excel** (.xlsx / .csv) — data siswa masuk otomatis, kelas dibuat otomatis, NIS yang sama diperbarui (tidak dobel). Tersedia template Excel.
- **Input Pembayaran** — cari nama/NIS → tagihan siswa tertarik otomatis → centang tagihan → **Catat Lunas** (tunai) → langsung **cetak kwitansi PDF**.
- **Kwitansi PDF** berformat invoice (kop sekolah, no. kwitansi otomatis, rincian, total, terbilang, stempel LUNAS, tanda tangan). Bisa dicetak ulang dari Riwayat.
- **Tagihan SPP** — buat tagihan bulanan untuk semua siswa / satu tingkat / satu kelas sekaligus.
- **Riwayat Pembayaran**, pembatalan pembayaran (tagihan kembali belum lunas), **Jenis Biaya**, **Pengguna & peran**, **Pengaturan sekolah**, ekspor Excel.

## Instalasi
1. Salin folder ini ke `C:\xampp\htdocs\` (jadi `C:\xampp\htdocs\SPPku-MA-Darul-Maarif`).
2. Buka XAMPP Control Panel → **Start Apache** dan **Start MySQL**.
3. Buka `http://localhost/SPPku-MA-Darul-Maarif/install.php`
   - **Pasang + data contoh** → untuk mencoba (108 siswa contoh + pembayaran contoh), atau
   - **Pasang kosong** → untuk dipakai sekolah sebenarnya.
4. **Hapus file `install.php`** setelah berhasil.
5. Buka `http://localhost/SPPku-MA-Darul-Maarif/` lalu login.

Login awal: **superadmin / 12345678** (wajib diganti saat login pertama).

Bila password MySQL Anda bukan kosong, ubah `config.php`.

## Langkah pakai (alur sekolah)
1. **Pengaturan** → isi alamat, telepon, kota, nama bendahara (tercetak di kwitansi).
2. **Jenis Biaya** → atur nominal SPP bulanan.
3. **Data Siswa → Impor Excel** → unggah data siswa (kolom: NIS, Nama, Kelas, Jenis Kelamin, Nama Orang Tua, No HP).
4. **Tagihan SPP → Buat Tagihan** → pilih bulan, semua siswa.
5. Saat orang tua bayar tunai: **Input Pembayaran** → cari nama → centang bulan → **Catat Lunas** → **Cetak Kwitansi**.

## Peran pengguna
- **Super Admin** — semua fitur termasuk kelola pengguna.
- **Admin / Bendahara** — input pembayaran, siswa, tagihan.
- **Hanya Lihat** — melihat data dan mencetak kwitansi.

## Catatan
- Butuh browser modern (Chrome/Edge/Firefox terbaru) untuk membaca .xlsx. Format .xls lama: simpan dulu sebagai .xlsx atau .csv.
- Lakukan backup database (phpMyAdmin → Export) secara berkala.
- Database yang dipakai bernama `spp_darulmaarif` (terpisah dari versi lama).
