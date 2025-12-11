# Aplikasi Kasir & Inventaris Offline

Aplikasi kasir dan manajemen inventaris toko/warung yang dapat berfungsi sepenuhnya offline.

## Fitur Lengkap

### 1. Manajemen Produk
- ✅ Tambah, ubah, hapus produk
- ✅ Kolom: nama barang, kategori, stok, harga beli, harga jual, satuan, barcode
- ✅ Scan barcode untuk menambah atau mencari barang (input manual)
- ✅ Pencarian produk cepat

### 2. Kasir / POS
- ✅ Tampilan kasir cepat dan responsif
- ✅ Tambah barang ke keranjang dengan scan barcode atau cari manual
- ✅ Hitung otomatis total, diskon, dan kembalian
- ✅ Cetak struk (thermal printer compatible, bisa print atau save PDF)
- ✅ Transaksi tersimpan otomatis ke database offline

### 3. Stok & Inventaris
- ✅ Stok berkurang otomatis ketika transaksi terjadi
- ✅ Fitur stok masuk dan stok keluar manual
- ✅ Peringatan stok menipis (≤5 item)
- ✅ Riwayat perubahan stok

### 4. Laporan
- ✅ Laporan harian, mingguan, bulanan, dan custom
- ✅ Statistik: penjualan, laba, jumlah transaksi, produk terjual
- ✅ Grafik sederhana penjualan
- ✅ Riwayat transaksi lengkap dengan detail
- ✅ Export data (backup JSON, print PDF)

### 5. Offline Database
- ✅ Seluruh data disimpan secara lokal menggunakan IndexedDB
- ✅ Tidak butuh internet untuk berfungsi
- ✅ Backup manual (export file JSON)
- ✅ Restore database dari file backup

### 6. UI/UX
- ✅ Tampilan sederhana dan ringan
- ✅ Responsive - cocok untuk HP Android atau Windows PC
- ✅ Navigasi mudah untuk pemilik warung
- ✅ PWA (Progressive Web App) - bisa diinstall seperti aplikasi native

## Cara Menggunakan

### Instalasi
1. Download semua file ke folder `kasir-app`
2. Buka file `index.html` di browser modern (Chrome, Firefox, Edge)
3. Atau jalankan dengan web server lokal:
   ```bash
   # Menggunakan Python
   python -m http.server 8000
   
   # Menggunakan Node.js
   npx http-server
   ```
4. Akses di browser: `http://localhost:8000`

### Install sebagai PWA (Progressive Web App)
1. Buka aplikasi di browser Chrome/Edge
2. Klik icon install di address bar (atau menu > Install App)
3. Aplikasi akan terinstall dan bisa dijalankan offline seperti aplikasi native

### Penggunaan Dasar

#### 1. Setup Awal
- Buka menu **Pengaturan**
- Isi informasi toko (nama, alamat, telepon)
- Klik **Simpan**

#### 2. Tambah Produk
- Buka menu **Produk**
- Klik **+ Tambah Produk**
- Isi data produk (barcode, nama, kategori, stok, harga, dll)
- Klik **Simpan**

#### 3. Transaksi Kasir
- Buka menu **Kasir**
- Cari produk dengan mengetik nama atau scan barcode
- Klik produk untuk menambah ke keranjang
- Atur jumlah dengan tombol +/-
- Masukkan diskon jika ada
- Masukkan jumlah pembayaran
- Klik **Proses & Cetak** untuk menyelesaikan transaksi
- Struk akan otomatis terbuka untuk dicetak

#### 4. Manajemen Stok
- Buka menu **Stok**
- Klik **Stok Masuk** untuk menambah stok
- Klik **Stok Keluar** untuk mengurangi stok manual
- Lihat peringatan stok menipis di bagian atas
- Cek riwayat perubahan stok di tabel

#### 5. Laporan
- Buka menu **Laporan**
- Pilih periode (Hari Ini, Minggu Ini, Bulan Ini, atau Custom)
- Lihat statistik penjualan, laba, dan transaksi
- Lihat grafik penjualan
- Klik **Detail** pada transaksi untuk melihat detail lengkap
- Export data dengan **Export Excel** atau **Export PDF**

#### 6. Backup & Restore
- Buka menu **Pengaturan**
- Klik **Backup Database** untuk download file backup
- Simpan file backup di tempat aman
- Untuk restore, klik **Restore Database** dan pilih file backup

## Teknologi yang Digunakan

- **HTML5** - Struktur aplikasi
- **CSS3** - Styling dan responsive design
- **JavaScript (Vanilla)** - Logic aplikasi
- **IndexedDB** - Database offline
- **Service Worker** - Offline support dan PWA
- **Canvas API** - Grafik sederhana

## Fitur Tambahan yang Bisa Dikembangkan

1. **Barcode Scanner Real** - Integrasi dengan kamera untuk scan barcode
2. **Multi User** - Login dan hak akses berbeda
3. **Supplier Management** - Manajemen supplier dan purchase order
4. **Customer Management** - Data pelanggan dan loyalty program
5. **Export Excel Real** - Export laporan ke format Excel (.xlsx)
6. **Sync Cloud** - Sinkronisasi data ke cloud (optional)
7. **Nota Kredit** - Pencatatan piutang pelanggan
8. **Kategori Produk** - Filter dan grouping berdasarkan kategori
9. **Barcode Generator** - Generate barcode untuk produk baru
10. **Dashboard Analytics** - Analisis penjualan lebih detail

## Kompatibilitas

- ✅ Windows PC (Chrome, Firefox, Edge)
- ✅ Android (Chrome, Firefox)
- ✅ iOS/iPhone (Safari, Chrome)
- ✅ Linux (Chrome, Firefox)
- ✅ Mac (Safari, Chrome, Firefox)

## Catatan Penting

1. **Data disimpan di browser** - Jangan clear browser data/cache atau data akan hilang
2. **Backup rutin** - Lakukan backup database secara berkala
3. **Browser modern** - Gunakan browser versi terbaru untuk performa optimal
4. **Thermal Printer** - Untuk print struk ke thermal printer, pastikan printer sudah terinstall di sistem

## Troubleshooting

**Q: Data hilang setelah clear cache?**
A: Data disimpan di IndexedDB browser. Jika clear data browser, data akan hilang. Selalu backup database secara rutin.

**Q: Aplikasi tidak bisa offline?**
A: Pastikan service worker sudah terinstall. Buka aplikasi minimal 1x saat online, lalu bisa digunakan offline.

**Q: Struk tidak tercetak?**
A: Pastikan printer sudah terinstall dan terhubung. Gunakan browser print dialog (Ctrl+P) untuk memilih printer.

**Q: Barcode scanner tidak berfungsi?**
A: Saat ini menggunakan input manual. Untuk scanner hardware, pastikan scanner dalam mode keyboard emulation.

## Lisensi

Free to use untuk keperluan pribadi dan komersial.

## Support

Untuk pertanyaan dan bantuan, silakan hubungi developer.

---

**Selamat menggunakan! Semoga aplikasi ini membantu bisnis Anda.** 🏪✨
