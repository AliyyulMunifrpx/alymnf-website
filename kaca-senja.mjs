// cara pakai: node kaca-senja.mjs ./components/bg/pulau-awal.js
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node kaca-senja.mjs path/ke/pulau-awal.js");
  process.exit(1);
}

const langit = `const LANGIT = \`
uniform vec3 matahari;
uniform float surya; // 0 = silau hilang
uniform float malam; // 0 = senja, 1 = malam
vec3 warnaLangit(vec3 a) {
  // makin malam, warna merahnya menyusut ke cakrawala
  float h = max(a.y + malam * 0.42, 0.0);
  vec3 c = mix(vec3(0.62, 0.045, 0.008), vec3(0.2, 0.004, 0.006), smoothstep(0.0, 0.28, h));
  c = mix(c, vec3(0.025, 0.0, 0.004), smoothstep(0.25, 0.75, h));
  float s = max(dot(a, matahari), 0.0);
  c += vec3(0.55, 0.11, 0.0) * pow(s, 14.0) + vec3(0.9, 0.34, 0.04) * pow(s, 160.0);
  // piringan matahari tenggelam di balik cakrawala
  c += vec3(1.0, 0.72, 0.35) * smoothstep(0.99925, 0.99965, s) * smoothstep(-0.004, 0.004, a.y);
  return c * (1.0 - smoothstep(0.4, 1.0, malam));
}\`;`;

const kaca = `  // ----- bingkai kaca: empat batang, tengahnya bolong buat tali & kamera -----
  const LEBAR_KACA = 5.4;
  const TINGGI_KACA = 9.4;
  const TEBAL_KACA = 0.45;
  const bahanKaca = bahan({
    vertexShader: \`
      varying vec3 vN, vDunia;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 d = modelMatrix * vec4(position, 1.0);
        vDunia = d.xyz;
        gl_Position = projectionMatrix * viewMatrix * d;
      }\`,
    fragmentShader: \`
      uniform float waktu;
      varying vec3 vN, vDunia;
      \${LANGIT}
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vDunia);
        float fresnel = pow(1.0 - abs(dot(N, V)), 3.0);
        // memantulkan langit, jadi warnanya ikut berubah waktu senja habis
        vec3 c = warnaLangit(reflect(-V, N)) * 0.9 + vec3(0.09, 0.07, 0.08);
        float garis = fract((vDunia.x + vDunia.y) * 0.08 - waktu * 0.08) - 0.5;
        float kilau = exp(-garis * garis * 260.0);
        c += vec3(1.0, 0.86, 0.72) * (kilau * 0.3 + fresnel * 0.35);
        gl_FragColor = vec4(c, 0.24 + fresnel * 0.45 + kilau * 0.15);
      }\`,
    uniforms: { matahari, surya, waktu },
    transparent: true,
  });
  const garisKaca = simpan(
    new THREE.LineBasicMaterial({
      color: new THREE.Color(1.0, 0.72, 0.5),
      transparent: true,
      opacity: 0.55,
    }),
  );
  const bingkaiKaca = new THREE.Group();
  bingkaiKaca.position.set(0, TENGAH, Z);
  bingkaiKaca.rotation.z = MIRING_BINGKAI;
  grup.add(bingkaiKaca);
  const sampingX = (LEBAR_KACA - TEBAL_KACA) / 2;
  const sampingY = (TINGGI_KACA - TEBAL_KACA) / 2;
  [
    [TEBAL_KACA, TINGGI_KACA, -sampingX, 0],
    [TEBAL_KACA, TINGGI_KACA, sampingX, 0],
    [LEBAR_KACA - TEBAL_KACA * 2, TEBAL_KACA, 0, -sampingY],
    [LEBAR_KACA - TEBAL_KACA * 2, TEBAL_KACA, 0, sampingY],
  ].forEach(([lebar, tinggi, x, y]) => {
    const kotak = simpan(new THREE.BoxGeometry(lebar, tinggi, TEBAL_KACA));
    const batang = new THREE.Mesh(kotak, bahanKaca);
    const tepi = new THREE.LineSegments(
      simpan(new THREE.EdgesGeometry(kotak)),
      garisKaca,
    );
    batang.position.set(x, y, 0);
    batang.renderOrder = 5; // setelah tali, biar talinya tetap tembus
    tepi.position.copy(batang.position);
    tepi.renderOrder = 6;
    bingkaiKaca.add(batang, tepi);
  });

`;

const senja = `// matahari turun, langit menggelap dari atas, baru angkasa muncul
    malam.value = mulus(u, 0.28, 0.9);
    matahari.value.copy(ARAH_MATAHARI);
    matahari.value.y -= 0.28 * malam.value;
    matahari.value.normalize();
    surya.value = 1 - mulus(malam.value, 0.3, 0.65);
    kuatLangit.value = 1 - mulus(u, 0.84, 1);`;

// [pola, pengganti]
const ubah = [
  [/const LANGIT = `[\s\S]*?\n}`;/, langit],
  [
    /const matahari = \{ value: ARAH_MATAHARI \};/,
    "const matahari = { value: ARAH_MATAHARI.clone() };\n  const malam = { value: 0 };",
  ],
  [
    /  \/\/ ----- bingkai emas[\s\S]*?(?=  \/\/ ----- (?:silau lensa|kamera pembuka))/,
    kaca,
  ],
  [/uniforms: \{ matahari, surya/g, "uniforms: { matahari, malam, surya"],
  [
    /c = mix\(c, kabut, smoothstep\(22\.0, 75\.0, jarak\) \* 0\.85\);/,
    "$&\n        c *= 1.0 - 0.85 * malam;",
  ],
  [
    /c = mix\(c, kabut, smoothstep\(24\.0, 75\.0, jarak\) \* 0\.8\);/,
    "$&\n          c *= 1.0 - 0.85 * malam;",
  ],
  [
    /(?:\/\/ senja -> malam[^\n]*\n\s*)?surya\.value = 1 - mulus\(u,[^\n]*\n\s*kuatLangit\.value = [^\n]*;/,
    senja,
  ],
];

const asli = fs.readFileSync(file, "utf8");
let kode = asli.replace(/\r\n/g, "\n");
const gagal = [];
for (const [pola, baru] of ubah) {
  const hasil = kode.replace(pola, baru.includes("$&") ? baru : () => baru);
  if (hasil === kode) gagal.push(pola.source);
  kode = hasil;
}
if (gagal.length) {
  console.log("Dibatalkan, file tidak diubah. Bagian ini tidak cocok:");
  gagal.forEach((g) => console.log("- " + g));
  process.exit(1);
}
// loader model sudah ga dipakai
if (!kode.includes("new GLTFLoader"))
  kode = kode.replace(/import \{ GLTFLoader \}[^\n]*\n/, "");
fs.writeFileSync(file + ".bak2", asli);
fs.writeFileSync(file, kode);
console.log("Selesai. File lama disimpan di " + file + ".bak2");
