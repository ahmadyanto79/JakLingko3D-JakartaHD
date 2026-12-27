# JakLingko 3D: Simulator Angkot Jakarta HD

Simulator mengemudi angkot **Mikrotrans JakLingko 3D** dengan **99 rute resmi DKI Jakarta**, grafik WebGL2 PBR realistis, dan sintesis audio Web Audio prosedural.

## Fitur Utama
- **99 Rute Resmi JakLingko** di 5 wilayah DKI Jakarta (Pusat, Selatan, Timur, Barat, Utara) + layanan malam **AMARI 24 Jam**.
- **Lingkungan Jakarta Realistis**: Gedung bertingkat kaca bertingkat-setback, ruko dengan *rolling door* & *toren air*, perumahan warga dengan *batu alam*, pagar besi, dan atap *genteng* berteritis, pedagang kaki lima (**Warung Tenda** lengkap dengan spanduk & tabung gas 3 kg, serta **Gerobak Bakso** beretalese kaca & payung 8 sisi), serta pepohonan organik dan palem.
- **Grafik PBR WebGL2**:
  - Perbedaan kilap **krom** (cermin pantulan langit/gedung) vs **karat** (kasar & matte).
  - **Celah gelap** (*baked cavity AO* + *Screen-Space Ambient Occlusion*).
  - **Kendaraan napak di jalan** dengan suspensi 4 roda independen & bayangan kontak.
  - **Terpal tembus matahari** (*subsurface translucency*) pada atap angkot dan tenda PKL.
  - **Dua cahaya seimbang** (matahari hangat + pantulan langit dingin) & sorot lampu utama.
- **Audio Prosedural**: Knalpot meraung sesuai RPM transmisi 5-percepatan, deru angin & jalanan, klakson, pintu geser, *tap-in/tap-out* kartu, dan 3 pilihan musik latar.

## Cara Build & Deploy Lewat GitHub

### 1. Build Web / PWA & Deploy Otomatis ke GitHub Pages
Workflow [`.github/workflows/build-and-deploy.yml`](.github/workflows/build-and-deploy.yml) berjalan otomatis setiap kali ada `push` ke branch `main`/`master`:
1. Job `build` selalu menjalankan `npm test` + `npm run build` dan mengunggah artefak **`jaklingko-3d-web-build`** (berlaku untuk repositori *Public* maupun *Private*).
2. Jika ingin langsung tayang di **GitHub Pages**, pastikan repositori berstatus **Public** (untuk akun GitHub Free) dan aktifkan **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### 2. Build APK Android Otomatis di GitHub
Workflow [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) berjalan otomatis setiap kali ada `push` ke branch `main`/`master` (atau klik **Run workflow** di tab **Actions**):
1. Menggunakan **Node.js 22**, **Java 17**, **Android SDK**, dan **Capacitor 6** untuk mem-build file APK di server GitHub.
2. Setelah workflow selesai hijau (`✅`), buka run tersebut lalu unduh file **`JakLingko-3D-Jakarta.apk`** pada bagian **Artifacts → `jaklingko-3d-android-apk`**.

## Menjalankan & Build Secara Lokal
```bash
npm test      # Validasi sintaks JS, shader GLSL, dan 99 rute Jakarta
npm run build # Menghasilkan bundel produksi di folder dist/
npm run dev   # Menjalankan server lokal di port 8765
```
