# TODO — Formasi CPNS 2026

## Cari berdasarkan lulusan dan jurusan — selesai
- [x] Pengguna dapat mengetik kata kunci lulusan, jurusan, jenjang, atau kualifikasi pendidikan.
- [x] Pengguna dapat membuka dropdown pendidikan yang dapat dicari; opsinya dibangun dari nilai pendidikan resmi SSCASN BKN.
- [x] Pencarian mencocokkan kata kunci ke kualifikasi pendidikan dan konteks formasi.
- [x] Tersedia contoh pencarian untuk S-1 Informatika, S-1 Hukum, Keperawatan, dan SMA/sederajat.

## Filter dan pengurutan — selesai
- [x] Hasil dapat difilter berdasarkan instansi dan jenis formasi.
- [x] Hasil dapat dicari berdasarkan jabatan atau lokasi penempatan.
- [x] Pengurutan default adalah estimasi gaji tertinggi, dengan opsi formasi terbanyak, gaji terendah, dan nama instansi A–Z.

## Hasil dan detail formasi — selesai
- [x] Kartu hasil menampilkan instansi, jabatan, estimasi gaji, lokasi, batas usia, jenis formasi, pendidikan, dan jumlah kebutuhan.
- [x] Panel detail menampilkan kualifikasi pendidikan, deskripsi pekerjaan, persyaratan administrasi utama, dan tautan ke SSCASN.
- [x] Ringkasan menampilkan jumlah baris hasil dan total kebutuhan yang sesuai filter.

## Data resmi dan ketahanan aplikasi — selesai
- [x] Data diambil dari endpoint resmi yang digunakan portal SSCASN BKN melalui server portal.
- [x] Portal menampilkan waktu pembaruan data dan tautan sumber resmi.
- [x] Tersedia state loading, kosong, error, dan tombol coba lagi.
- [x] Tidak ada data contoh/fiktif ketika sumber resmi tidak dapat diakses.

## Responsif dan aksesibilitas dasar — selesai
- [x] Layout disusun ulang untuk ponsel, termasuk panel detail dan kontrol sentuh.
- [x] Tersedia skip link, label form, fokus keyboard, dan kartu yang dapat dipilih dengan Enter/Space.
