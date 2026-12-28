# Kasir Mumtaz Chicken

Website kasir untuk Mumtaz Chicken: penjualan, pemasukan, pengeluaran, belanja, sisa uang, stok ayam, tutup kas, dan laporan.
Tidak perlu proses build. Datanya disimpan di Supabase.

Sebelum disambungkan ke Supabase, website berjalan dalam **mode coba** dengan data contoh. Buka `index.html` untuk mencobanya.

## 1. Siapkan Supabase

1. Buat proyek baru di supabase.com. Pilih region Singapore supaya dekat.
2. Buka **SQL Editor > New query**, tempel seluruh isi `supabase/schema.sql`, lalu **Run**. Tabel, aturan akses, dan menunya langsung terisi.
3. Buka **Authentication > Sign In / Providers**, matikan **Allow new users to sign up**. Dengan begitu hanya kamu yang bisa membuat akun.
4. Buka **Authentication > Users > Add user**, isi email dan kata sandi **kamu sendiri** dulu, centang **Auto Confirm User**. Akun pertama otomatis menjadi **pemilik**.
5. Buka **Project Settings > API Keys** dan salin kunci **anon** atau **publishable**. Alamat proyek (Project URL) ada di pengaturan **Data API**.
6. Isi keduanya di `js/config.js`:

```js
SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
SUPABASE_KEY: 'kunci anon atau publishable',
```

Kunci ini memang boleh terlihat di website, karena data dijaga aturan akses di database.
**Jangan pernah** memasukkan kunci `service_role` atau `secret`.

## 2. Pasang di GitHub Pages

1. Buat repository baru di GitHub.
2. Unggah **isi** folder ini. `index.html` harus ada di halaman utama repository, bukan di dalam folder lain.
3. Buka **Settings > Pages**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
4. Tunggu sekitar satu menit. Alamatnya `https://namakamu.github.io/nama-repo/`.

Di HP, buka alamat itu lalu pilih **Tambahkan ke layar utama** supaya terasa seperti aplikasi.

## 3. Tambah kasir

1. Masuk sebagai pemilik, buka **Akun kasir > Tambah kasir**.
2. Isi nama dan kodenya (6 sampai 8 angka), lalu berikan kode itu ke kasirnya.

Kasir cukup memasukkan kode, tanpa email. Sekali masuk berlaku 14 jam. Kode bisa diganti atau dinonaktifkan kapan saja.
Salah kode dibatasi 5 kali dalam 15 menit supaya tidak bisa ditebak-tebak. Pemilik tetap masuk pakai email dan kata sandi.

## Siapa bisa apa

| | Kasir | Pemilik |
|---|---|---|
| Jualan, stok, dan tutup kas | Ya | Ya |
| Catat belanja, pengeluaran, pemasukan | Hari ini saja | Tanggal berapa pun |
| Lihat catatan | Hari ini saja | Semua tanggal |
| Membatalkan catatan | Miliknya sendiri, hari ini | Semua |
| Laporan, ubah menu dan harga, atur akun | Tidak | Ya |

Catatan tidak bisa dihapus, hanya dibatalkan dengan alasan dan nama orangnya.

## Cara hitung

- **Sisa uang** = penjualan + pemasukan lain − pengeluaran − belanja.
- **Seharusnya di laci** = modal awal + semua yang tunai masuk − semua yang tunai keluar.
- **Sisa ayam** = disiapkan − rusak atau dimakan sendiri − terjual. Stok diisi ulang setiap hari.

## Yang perlu diketahui

- Menyimpan transaksi butuh internet. Kalau sinyal putus, pesanan tetap ada di layar. Tekan **Selesaikan** lagi, transaksinya tidak akan tercatat ganda.
- Proyek Supabase gratis bisa dijeda kalau lama tidak dipakai. Aktifkan lagi dari dashboard Supabase.
- Nama, alamat, dan nomor di struk diubah di `js/config.js`.
