# VirJakLingko3D — Simulator Angkot Jakarta HD

Simulator mengemudi angkot **VirJakLingko3D** (**Mikrotrans Jakarta**) dengan **99 rute resmi DKI Jakarta**, siklus langit realistis (matahari terbit–terbenam, bulan terbit–terbenam, awan, dan bintang malam), lampu neon gedung & perumahan malam hari, grafik WebGL2 PBR HDR/FXAA, dan sintesis audio prosedural.

## Fitur Utama
- **99 Rute Resmi JakLingko** di 5 wilayah DKI Jakarta (Pusat, Selatan, Timur, Barat, Utara) + layanan malam **AMARI 24 Jam**.
- **Lingkungan & Pencahayaan Malam Jakarta**: Gedung pencakar langit berjendela & lampu neon menyala di malam hari, ruko & perumahan dengan jendela hangat dan lampu teras, pedagang kaki lima, serta pepohonan organik dan palem.
- **Siklus Langit & Cuaca Realistis**: Matahari terbit–terbenam dengan pantulan permukaan basah, bulan bertekstur kawah terbit malam hari, awan pagi–sore, bintang malam, hujan berkala yang jarang turun beserta cipratan air & genangan becekan yang mengering saat cerah.
- **Ratusan Traffic Anti-Tembus & Asap Knalpot Realistis**: Puluhan hingga ratusan mobil, bus TransJakarta, angkot AI, pickup, dan ojol/motor dengan sistem anti-tabrakan & anti-tembus persimpangan, jalur `Macet` vs `Lancar`, serta asap knalpot dan cipratan ban di jalan basah.
- **Audio Prosedural**: Knalpot meraung sesuai RPM transmisi 5-percepatan, deru angin & jalanan, klakson, pintu geser, *tap-in/tap-out* kartu, dan 3 pilihan musik latar.

## Cara Build & Deploy Lewat GitHub

### 1. Build Web / PWA & Deploy Otomatis ke GitHub Pages
Workflow [`.github/workflows/build-and-deploy.yml`](.github/workflows/build-and-deploy.yml) berjalan otomatis setiap kali ada `push` ke branch `main`/`master`:
1. Job `build` selalu menjalankan `npm test` + `npm run build` dan mengunggah artefak **`virjaklingko3d-web-build`** (berlaku untuk repositori *Public* maupun *Private*).
2. Jika ingin langsung tayang di **GitHub Pages**, pastikan repositori berstatus **Public** (untuk akun GitHub Free) dan aktifkan **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### 2. Build APK Android Otomatis di GitHub
Workflow [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) berjalan otomatis setiap kali ada `push` ke branch `main`/`master` (atau klik **Run workflow** di tab **Actions**):
1. Menggunakan **Node.js 22**, **Java 17**, **Android SDK**, dan **Capacitor 6** untuk mem-build file APK di server GitHub.
2. Setelah workflow selesai hijau (`✅`), buka run tersebut lalu unduh file **`VirJakLingko3D.apk`** pada bagian **Artifacts → `virjaklingko3d-android-apk`**.

## Menjalankan & Build Secara Lokal
```bash
npm test      # Validasi sintaks JS, shader GLSL, dan 99 rute Jakarta
npm run build # Menghasilkan bundel produksi di folder dist/
npm run dev   # Menjalankan server lokal di port 8765
```
