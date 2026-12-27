// ===== Lampu: langit hitam, warnanya cuma dari pancaran lampu =====
export const ORANYE_LENTERA = "#ff8a1f";

export const UNGU = "#9a4dff"; // cahaya malam tipis di atas pulau

export const HIJAU = "#e0142a"; // setelah keluar dari pulau

export const BIRU = "#2f7dff"; // planet kiri

export const ORANYE = "#ff4a16"; // planet kanan

export const TERANG_MALAM = 0; // cahaya ungu/hijau yang ikut kamera, 0 = mati

export const TERANG_LENTERA = 0.45; // seberapa terang lentera

export const TERANG_PLANET = 0.4;

export const JUMLAH_LENTERA = 6;

// ===== Pohon & rumput (taruh file .glb di folder public) =====
// tiap model pohon dipakai 2 kali. sisi: -1 kiri, 1 kanan, jarak = dari tali
export const POHON = [
  {
    model: "/pohon-besar.glb",
    z: -30,
    sisi: 1,
    jarak: 16,
    tinggi: 13,
    putar: 0.4,
  },
  {
    model: "/pohon-tua.glb",
    z: -54,
    sisi: -1,
    jarak: 16,
    tinggi: 17,
    putar: 2.1,
  },
  {
    model: "/pohon-tua.glb",
    z: -92,
    sisi: 1,
    jarak: 16,
    tinggi: 16,
    putar: 4.4,
  },
  {
    model: "/pohon-besar.glb",
    z: -124,
    sisi: -1,
    jarak: 16,
    tinggi: 13.5,
    putar: 3.5,
  },
];

export const RUMPUN = 40; // banyaknya titik rumput

export const TINGGI_RUMPUT = 1.8; // kurang lebih setinggi lentera

export const ANGIN = 0.22; // seberapa goyang rumputnya, 0 = diam

export const MODEL_LENTERA = "/lentera.glb"; // taruh di folder public

export const TINGGI_LENTERA = 1.9;

export const JUMLAH_LAMPU = JUMLAH_LENTERA + 3; // 1 malam + lentera + 2 planet

// ===== Foto "selected work" di pinggir tali =====
// z = posisi kamera waktu berhenti, sisi: -1 = kiri, 1 = kanan
export const FOTO = [
  { gambar: "/assets/work/4.webp", z: -18, sisi: -1 },
  { gambar: "/assets/work/5.webp", z: -44, sisi: 1 },
  { gambar: "/assets/work/6.webp", z: -72, sisi: -1 },
  { gambar: "/assets/work/7.webp", z: -98, sisi: 1 },
];

export const LEBAR_FOTO = 5.4;

export const TINGGI_FOTO = 3.6; // 4.5 : 3 = 3 : 2

export const JARAK_DEPAN = 7; // jarak foto di depan kamera waktu berhenti

export const JARAK_SAMPING = 5; // jarak foto dari tali

// ===== Blur latar (fokus ke foto) =====
export const BLUR_KUAT = 0.005; // besar blur (porsi tinggi layar). 0 = mati

export const BLUR_MULAI = 1; // tajam sampai sekian di belakang foto

export const BLUR_PENUH = 28; // jarak tambahan sampai blur maksimal

export const BLUR_PINGGIR = 0.12; // jarak dari tengah layar tempat blur mulai

export const BLUR_PINGGIR_PENUH = 0.42; // dari sini blurnya sekuat di porto

// ===== Pulau =====
export const TANAH = -3; // tinggi permukaan pulau (tali ada di 0)

export const PULAU_Z = -75; // tengah pulau

export const PULAU_LEBAR = 26; // setengah lebar

export const PULAU_PANJANG = 100; // setengah panjang

export const PULAU_DALAM = 22; // tebal ke bawah

// ===== BENTUK REL: berkelok di atas pulau -> lanjut ke tabrakan =====
export const AWAL_LANJUT = -315;

export const LANJUTAN = [
  [-4, -10, -30],
  [-28, 6, -50],
  [-22, 20, -80],
  [2, 8, -107],
  [20, -8, -133],
  [8, -4, -165],
  [0, 0, -195],
];

// bagian porto
export const PORTO = [
  [0, 0, 0],
  [0, 0, -28],
  [5, 0, -55],
  [-5, 0, -82],
  [5, 0, -108],
  [0, 0, -145],
  [0, 0, -185],
  [0, -10, -212],
  [0, -18, -232],
  [0, -18, -262],
  [0, -18, -290],
  [0, -12, -315],
];

export const TITIK_REL = [
  ...PORTO, // mulai langsung di atas pulau
  ...LANJUTAN.map(([x, y, z]) => [x, y, z + AWAL_LANJUT]),
];

// ===== Tali: lampu neon merah =====
export const WARNA_TALI = "#ff1a0d";

export const PENDAR_TALI = 0.75; // cahaya di sekeliling tali, 0 = mati

export const SINAR_TALI = 0.45; // seberapa terang tali nerangin sekitarnya, 0 = mati

export const TITIK_SINAR = 6; // titik tali yang dihitung sebagai sumber cahaya

export const JARAK_SINAR = 7; // jarak antar titik

export const JUMLAH_BINTANG = 1000;

export const MIRING = 2.2; // seberapa miring kamera waktu belok, 0 = tegak terus

export const TINGGI = 1; // tinggi kamera di atas rel

// ===== Lewat di porto: jalan terus, cuma menoleh =====
export const LAMBAT = 2.5; // 0 = kecepatan biasa, makin besar makin pelan di porto

export const TOLEH = 1; // 0..1, seberapa penuh kamera menghadap foto

// ===== Tabrakan di ujung rel =====
export const PUSAT = [0, 6, -303 + AWAL_LANJUT]; // titik tabrakan

export const RADIUS = 52; // besar planet

export const MUNCUL = 0.66; // progres scroll saat planet mulai kelihatan

export const TABRAK = 0.88; // progres scroll saat bertabrakan

// ===== Sabuk asteroid sebelum tabrakan =====
export const SABUK_MULAI = 0.44; // progres scroll saat kamera masuk sabuk

export const SABUK_SELESAI = 0.8;

export const JUMLAH_BATU = 1000;

// taruh di folder public
export const MODEL_BATU = [
  "/batu1.glb",
  "/batu2.glb",
  "/batu3.glb",
  "/batu4.glb",
  "/batu5.glb",
];

export const LEBAR_SABUK = 30; // sebaran ke samping

export const TEBAL_SABUK = 11; // sebaran atas-bawah, kecil = makin pipih

export const RADIUS_KURSOR = 0.4; // jangkauan kursor di layar (1 = setengah tinggi layar)

export const DORONG_KURSOR = 1.3; // seberapa jauh batu menyingkir, 0 = mati

// id buat navigasi ke foto pertama: <a href="#selected-work">
export const ID_WORK = "selected-work";

// ===== Suasana pulau besar: "galeri malam" =====
export const BULAN = 2.4; // cahaya biru dingin di pohon, rumput & tanah
export const SOROT_KARYA = 1.3; // kolam cahaya hangat di bawah tiap foto
export const REDUP_TALI = 0.85; // seberapa diredupin tali di pulau ini (0..1)
export const REDUP_BINTANG = 0.65; // sama, buat bintang

// ===== Batu prasasti di sabuk asteroid =====
// p = progres scroll tempat batunya (0.46 - 0.6), sisi: -1 = kiri, 1 = kanan
export const PRASASTI = [
  {
    p: 0.49,
    sisi: 1,
    judul: "Website",
    teks: "A professional online presence for your business. I design and develop modern, responsive websites that showcase your business, communicate your value, and help potential customers discover your products and services.",
  },
  {
    p: 0.58,
    sisi: -1,
    judul: "Application",
    teks: "Custom systems designed around your workflow. I build web applications that help businesses manage data, streamline operations, and handle everyday tasks through tailored digital solutions.",
  },
];
export const WARNA_SIHIR = "#f4f7ff"; // warna cahaya tulisan
export const BESAR_PRASASTI = 2; // ukuran batu
export const JARAK_PRASASTI = 6.2; // jarak batu dari tali
