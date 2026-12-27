// cara pakai: node portal.mjs ./components/incursion-bg.jsx
// (kaca-senja.mjs sudah dijalankan; turun.mjs boleh sudah atau belum)
import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node portal.mjs path/ke/file-komponen.jsx");
  process.exit(1);
}
const awal = path.join(path.dirname(file), "bg", "pulau-awal.js");
const shader = path.join(path.dirname(file), "bg", "shader.js");

const baca = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const isi = { [file]: baca(file), [awal]: baca(awal), [shader]: baca(shader) };
const asli = { ...isi };
const gagal = [];
const ubah = (f, pola, baru) => {
  if (!pola.test(isi[f])) gagal.push(f + ": " + pola.source);
  else isi[f] = isi[f].replace(pola, () => baru);
};

// ----- 1. balikin lintasan kalau turun.mjs sempat dijalankan -----
if (isi[awal].includes("const curam")) {
  ubah(awal, /const TANAH_AWAL = [\d.]+;/, "const TANAH_AWAL = 40;");
  ubah(awal, /const Z = [\d.]+;/, "const Z = 170;");
  ubah(
    awal,
    /export const PORSI_AWAL = [\d.]+;/,
    "export const PORSI_AWAL = 0.24;",
  );
  ubah(
    awal,
    /v3\(0, TENGAH, Z\),[\s\S]*?v3\(0, 0, 0\),/,
    `v3(0, TENGAH, Z),
      v3(0, TENGAH, Z - 6),
      v3(0, TENGAH - 2, Z - 20),
      v3(1, 40.8, Z - 30),
      v3(-2.5, 30, 112),
      v3(2, 17, 80),
      v3(0, 6, 50),
      v3(0, 1.2, 25),
      v3(0, 0, 8),
      v3(0, 0, 0),`,
  );
  ubah(
    awal,
    /\/\/ 0 = tali mendatar[\s\S]*?pandang\.y \+= curam \* 5;/,
    "pandang.y -= 11 * mulus(q, 0, 0.25) * (1 - mulus(q, 0.6, 0.95));",
  );
}

// ----- 2. frame tebal tanpa sambungan (kalau belum ada) -----
if (isi[awal].includes("const sampingX")) {
  ubah(
    awal,
    /  const sampingX = [\s\S]*?\n  \}\);\n/,
    `  const GARIS_KACA = 1.0; // tebal garis bingkai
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
  const geoKaca = simpan(
    new THREE.ExtrudeGeometry(bentuk, { depth: TEBAL_KACA, bevelEnabled: false }),
  );
  geoKaca.translate(0, 0, -TEBAL_KACA / 2);
  const kacaUtuh = new THREE.Mesh(geoKaca, bahanKaca);
  kacaUtuh.renderOrder = 5;
  const tepi = new THREE.LineSegments(simpan(new THREE.EdgesGeometry(geoKaca)), garisKaca);
  tepi.renderOrder = 6;
  bingkaiKaca.add(kacaUtuh, tepi);
`,
  );
}

// ----- 3. bumi -> portal -> angkasa, pas kamera menembus bingkai -----
ubah(
  awal,
  /(?:\/\/ matahari turun[^\n]*\n\s*)malam\.value = [\s\S]*?kuatLangit\.value = [^\n]*;/,
  `// lewat bingkai = sudah pindah ke luar angkasa
    const lewat = camera.position.z - Z;
    const bumi = lewat > 0 ? 1 : 0;
    grup.visible = bumi === 1; // tanah, langit, matahari hilang
    portal.value = Math.exp(-((lewat / 2.6) ** 2));
    return bumi;`,
);
ubah(awal, /\n    grup\.visible = u < 1;/, "");
ubah(
  awal,
  /const surya = \{ value: 1 \};/,
  "const surya = { value: 1 };\n  const portal = { value: 0 }; // 1 = persis di dalam bingkai",
);
ubah(awal, /return \{ kamera, atur \};/, "return { kamera, atur, portal };");

ubah(
  file,
  /const terangAwal = 1 - THREE\.MathUtils\.smoothstep\(pembuka, 0\.6, 1\);/,
  "const terangAwal = awalan.atur(camera, pembuka); // 1 = masih di bumi",
);
ubah(file, /\n    awalan\.atur\(camera, pembuka\);/, "");
ubah(
  file,
  /lirik: \{ value: new THREE\.Vector2\(\) \},/,
  "lirik: { value: new THREE.Vector2() },\n        portal: awalan.portal,",
);

ubah(
  shader,
  /uniform float maju; \/\/ jarak scroll\n/,
  "uniform float maju; // jarak scroll\nuniform float portal;\n",
);
// pusaran: gambar dipelintir ke arah tengah
ubah(
  shader,
  /vec2 uv = vUv - dorong;\n/,
  `vec2 uv = vUv - dorong;
  vec2 pc = (vUv - 0.5) * vec2(rasio, 1.0);
  float pr = length(pc);
  float putar = portal * portal * 3.2 * exp(-pr * 2.2);
  pc = mat2(cos(putar), sin(putar), -sin(putar), cos(putar)) * pc;
  pc *= 1.0 - portal * 0.45 * exp(-pr * 1.5);
  uv += pc / vec2(rasio, 1.0) + 0.5 - vUv;
`,
);
ubah(
  shader,
  /  float butir = fract/,
  `  if (portal > 0.01) {
    // tarikan memanjang ke tengah
    vec3 tarik = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      float k = float(i) / 12.0 * 0.35 * portal;
      tarik += texture2D(layar, mix(uv, vec2(0.5), k)).rgb;
    }
    warna = mix(warna, tarik / 12.0, portal);
    // lorong cahaya ungu-biru yang meluncur keluar
    float sudut = atan(pc.y, pc.x);
    vec2 arah = vec2(cos(sudut), sin(sudut));
    float garis = pow(noise(vec3(arah * 14.0, pr * 3.0 - waktu * 5.0)), 4.0);
    vec3 cahaya = mix(vec3(0.45, 0.15, 1.0), vec3(0.2, 0.75, 1.0), noise(vec3(arah * 3.0, waktu)));
    warna += cahaya * garis * portal * smoothstep(0.05, 0.6, pr) * 3.0;
    warna += cahaya * exp(-pow((pr - (1.0 - portal) * 0.9 - 0.12) * 14.0, 2.0)) * portal;
    // kilat di puncak, menutupi pergantian dunia
    warna = mix(warna, vec3(0.86, 0.9, 1.0), smoothstep(0.72, 1.0, portal));
  }
  float butir = fract`,
);

if (gagal.length) {
  console.log(
    "Dibatalkan, tidak ada file yang diubah. Bagian ini tidak cocok:",
  );
  gagal.forEach((g) => console.log("- " + g));
  process.exit(1);
}
for (const f of Object.keys(isi)) {
  fs.writeFileSync(f + ".bak7", asli[f]);
  fs.writeFileSync(f, isi[f]);
}
console.log("Selesai.");
