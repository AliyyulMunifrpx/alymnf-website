// jalankan SETELAH kaca-senja.mjs: node turun.mjs ./components/bg/pulau-awal.js
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node turun.mjs path/ke/pulau-awal.js");
  process.exit(1);
}

const tali = `v3(0, TENGAH, Z),
      v3(0, TENGAH, Z - 8),
      v3(0, TENGAH - 2, Z - 22),
      v3(0, TENGAH - 8, Z - 31),
      v3(0, TENGAH - 18, Z - 35),
      // turun tegak lurus
      v3(0, TENGAH - 36, Z - 36),
      v3(0, 55, Z - 36),
      v3(0, 30, Z - 36),
      // melandai masuk ke pulau besar
      v3(0, 14, Z - 39),
      v3(0, 4, Z - 50),
      v3(0, 0.5, Z - 66),
      v3(0, 0, 8),
      v3(0, 0, 0),`;

const kamera = `tali.getPointAt(Math.min(s, 1), posisi);
      posisi.y += TINGGI + 0.4 * (1 - q);
      tali.getPointAt(Math.min(s + lihat, 1), pandang);
      pandang.y += TINGGI * 0.4;
      // 0 = tali mendatar, 1 = tegak lurus
      const curam = mulus(Math.abs(tali.getTangentAt(Math.min(s, 1)).y), 0.15, 0.95);
      // waktu turun, kamera mundur dari tali biar talinya & langit kelihatan
      posisi.z += curam * 9;
      pandang.z -= curam * 3;
      pandang.y += curam * 5;
      // ujungnya disamakan persis dengan kamera awal rel utama
      pandang.lerp(akhirPandang`;

const bingkai = `  const GARIS_KACA = 1.0; // tebal "coretan" bingkai, ukuran luarnya tetap
  const kotakDi = (bentuk, x, y) => {
    bentuk.moveTo(-x, -y);
    bentuk.lineTo(x, -y);
    bentuk.lineTo(x, y);
    bentuk.lineTo(-x, y);
    bentuk.closePath();
    return bentuk;
  };
  const bentuk = kotakDi(new THREE.Shape(), LEBAR_KACA / 2, TINGGI_KACA / 2);
  bentuk.holes.push(
    kotakDi(new THREE.Path(), LEBAR_KACA / 2 - GARIS_KACA, TINGGI_KACA / 2 - GARIS_KACA),
  );
  // satu bentuk utuh, jadi ga ada garis sambungan
  const geoKaca = simpan(
    new THREE.ExtrudeGeometry(bentuk, { depth: TEBAL_KACA, bevelEnabled: false }),
  );
  geoKaca.translate(0, 0, -TEBAL_KACA / 2);
  const kacaUtuh = new THREE.Mesh(geoKaca, bahanKaca);
  kacaUtuh.renderOrder = 5; // setelah tali, biar talinya tetap tembus
  const tepi = new THREE.LineSegments(
    simpan(new THREE.EdgesGeometry(geoKaca)),
    garisKaca,
  );
  tepi.renderOrder = 6;
  bingkaiKaca.add(kacaUtuh, tepi);
`;

const ubah = [
  [/const TANAH_AWAL = [\d.]+;/, "const TANAH_AWAL = 110;"],
  [/const Z = [\d.]+;/, "const Z = 90;"],
  [/export const PORSI_AWAL = [\d.]+;/, "export const PORSI_AWAL = 0.3;"],
  [/v3\(0, TENGAH, Z\),[\s\S]*?v3\(0, 0, 0\),/, tali],
  [
    /tali\.getPointAt\(Math\.min\(s, 1\), posisi\);[\s\S]*?pandang\.lerp\(akhirPandang/,
    kamera,
  ],
  [/  const sampingX = [\s\S]*?\n  \}\);\n/, bingkai],
];

const asli = fs.readFileSync(file, "utf8");
let kode = asli.replace(/\r\n/g, "\n");
const gagal = ubah.filter(([pola]) => !pola.test(kode));
if (gagal.length) {
  console.log("Dibatalkan, file tidak diubah. Bagian ini tidak cocok:");
  gagal.forEach(([pola]) => console.log("- " + pola.source));
  process.exit(1);
}
for (const [pola, baru] of ubah) kode = kode.replace(pola, () => baru);
fs.writeFileSync(file + ".bak3", asli);
fs.writeFileSync(file, kode);
console.log("Selesai. File lama disimpan di " + file + ".bak3");
