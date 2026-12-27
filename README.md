# Syahrul Mubarak — Spatial Glassmorphism Portfolio

Portfolio pribadi Muhammad Syahrul Mubarak (Ilmu Komputer, Universitas Halu Oleo), live di **https://syahrrulll.github.io/**.

## Isi repo

| Bagian | Keterangan |
| --- | --- |
| `index.html`, `portfolio.html` | Halaman utama portfolio (spatial glassmorphism) |
| `scripts/`, `js/`, `styles/`, `css/` | Logika, data, ikon, dan gaya tampilan |
| `data/content.json` | Konten portfolio (proyek, tautan) dalam bentuk data |
| `admin.html`, `admin/` | Panel admin untuk mengelola konten |
| `assets/` | Avatar, screenshot demo proyek, gambar pendukung |
| `syahrul-portfolio/` | Versi Next.js 16 + React 19 + TypeScript + Tailwind 4 (dengan AI SDK Google) |
| `Modul/`, `Random/`, `Projek Dinamis Portofolio/` | Halaman modul/tugas dan eksperimen lama |

## Menjalankan versi statis

```bash
python -m http.server 8000
# buka http://localhost:8000
```

## Menjalankan versi Next.js

```bash
cd syahrul-portfolio
npm install
npm run dev
```

## Deploy

Situs utama tayang lewat GitHub Pages dari repo ini; `vercel.json` disiapkan untuk deploy alternatif di Vercel.
