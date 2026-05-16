# Anak Hebat - PWA Misi Harian Anak

PWA sederhana untuk penggunaan pribadi: halaman anak berisi misi harian, dashboard orang tua untuk mengatur misi, reward, target harian, catatan, backup, dan statistik ringan.

App ini dibuat sebagai static web app tanpa backend, sehingga bisa langsung di-upload ke GitHub Pages.

## Fitur

- Halaman anak dengan kartu misi besar dan mudah ditekan.
- Dashboard orang tua dengan PIN.
- Tambah, edit, aktif/nonaktif, dan hapus misi.
- Tambah, edit, dan hapus reward.
- Bintang harian dan total bintang.
- Target misi harian.
- Streak dan progress 7 hari.
- Catatan harian orang tua.
- Export/import backup JSON.
- Offline mode melalui service worker.
- Installable di iPhone lewat Add to Home Screen.

## PIN awal

PIN dashboard orang tua bawaan:

```txt
1234
```

PIN bisa diganti dari dashboard orang tua.

## Cara menjalankan lokal

Cara paling aman untuk mengetes PWA adalah lewat local server, bukan membuka file `index.html` langsung.

```bash
python3 -m http.server 8080
```

Lalu buka:

```txt
http://localhost:8080
```

## Cara upload ke GitHub Pages

1. Buat repository baru di GitHub.
2. Upload semua file dan folder dari project ini ke root repository.
3. Buka `Settings` -> `Pages`.
4. Pada `Build and deployment`, pilih:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
5. Simpan.
6. Setelah GitHub Pages aktif, buka URL Pages dari iPhone.
7. Di Safari iPhone, tekan tombol Share, lalu pilih `Add to Home Screen`.

## Struktur file

```txt
anak-hebat-pwa/
├── index.html
├── styles.css
├── app.js
├── manifest.json
├── service-worker.js
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── maskable-512.png
│   └── apple-touch-icon.png
├── .nojekyll
└── README.md
```

## Catatan data

Semua data disimpan di `localStorage` browser/perangkat. Artinya:

- data tidak otomatis sinkron antar perangkat;
- data bisa hilang jika cache/browser data dihapus;
- gunakan fitur `Export JSON` secara berkala untuk backup;
- gunakan `Import JSON` untuk memulihkan data.

## Kustomisasi cepat

Edit data awal di `app.js`, bagian `defaultData()`.

Contoh yang bisa diganti:

- nama anak awal;
- avatar awal;
- daftar misi bawaan;
- daftar reward bawaan;
- target misi harian;
- PIN bawaan.

## Update service worker

Jika mengubah file dan perubahan tidak langsung muncul di browser, naikkan versi cache di `service-worker.js`:

```js
const CACHE_NAME = 'anak-hebat-pwa-v1.0.1';
```

Setelah itu refresh halaman, atau hapus cache/site data dari browser.
