// cara pakai: node danau.mjs ./components/bg/pulau-awal.js
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node danau.mjs path/ke/pulau-awal.js");
  process.exit(1);
}

const air = `  // ----- danau: pantulan langit & bingkai dihitung di shader, jadi enteng -----
  const danau = new THREE.Mesh(
    simpan(new THREE.CircleGeometry(15.5, 96)),
    bahan({
      vertexShader: \`
        varying vec3 vDunia;
        void main() {
          vec4 d = modelMatrix * vec4(position, 1.0);
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }\`,
      fragmentShader: \`
        uniform float waktu;
        varying vec3 vDunia;
        \${NOISE}
        \${LANGIT}
        float riak(vec2 p) {
          vec2 d = p - vec2(0.0, \${Z.toFixed(1)});
          // cincin pelan dari tempat bingkai masuk ke air
          float cincin = sin(length(d * vec2(0.6, 1.3)) * 4.0 - waktu * 2.0) * exp(-length(d) * 0.22);
          return noise(vec3(p * 0.8, waktu * 0.35)) + noise(vec3(p * 2.3, waktu * 0.6)) * 0.4 + cincin * 0.25;
        }
        void main() {
          vec2 p = vDunia.xz;
          float h = riak(p);
          vec3 N = normalize(vec3((h - riak(p + vec2(0.15, 0.0))) * 0.5, 1.0, (h - riak(p + vec2(0.0, 0.15))) * 0.5));
          vec3 V = normalize(vDunia - cameraPosition);
          vec3 R = reflect(V, N);
          R.y = abs(R.y);
          float fresnel = 0.25 + 0.75 * pow(1.0 - max(dot(-V, N), 0.0), 3.0);
          vec3 c = mix(vec3(0.015, 0.002, 0.004), warnaLangit(R), fresnel);
          // kilau matahari di permukaan
          c += vec3(1.0, 0.55, 0.2) * pow(max(dot(R, matahari), 0.0), 220.0) * 1.4 * surya;
          // bayangan bingkai kaca di air
          if (R.z < -0.001 && vDunia.z > \${Z.toFixed(1)}) {
            vec3 kena = vDunia + R * ((\${Z.toFixed(1)} - vDunia.z) / R.z);
            vec2 q = kena.xy - vec2(0.0, \${(TENGAH - 1.4).toFixed(2)});
            float s = sin(\${MIRING_BINGKAI.toFixed(3)}), co = cos(\${MIRING_BINGKAI.toFixed(3)});
            q = vec2(co * q.x + s * q.y, -s * q.x + co * q.y);
            vec2 a = abs(q);
            float luar = step(a.x, 2.7) * step(a.y, 4.7);
            float dalam = step(a.x, 1.7) * step(a.y, 3.7);
            c = mix(c, c * 0.5 + vec3(0.75, 0.48, 0.36), (luar - dalam) * 0.6);
          }
          gl_FragColor = vec4(c, 1.0);
        }\`,
      uniforms: { matahari, surya, waktu },
    }),
  );
  danau.rotation.x = -Math.PI / 2;
  danau.position.set(0, TANAH_AWAL - 0.2, Z);
  grup.add(danau);

`;

const ubah = [
  // cekungan danau + bibirnya
  [
    /  const tinggiTanah = \(x, z\) =>\n\s+TANAH_AWAL \+/,
    `  const cekung = (r) =>
    -2.6 * (1 - mulus(r, 10, 14)) + 0.7 * Math.exp(-(((r - 14.6) / 1.6) ** 2));
  const tinggiTanah = (x, z) =>
    cekung(Math.hypot(x, z - Z)) +
    TANAH_AWAL +`,
  ],
  // rumput lebat pindah ke tepi danau
  [
    /const r = Math\.sqrt\(Math\.random\(\)\) \* 5\.5;/,
    "const r = 14 + Math.random() * 3;",
  ],
  [/z = Z \+ Math\.sin\(s\) \* r \* 0\.55;/, "z = Z + Math.sin(s) * r;"],
  [
    /bantu\.scale\.set\(1 \+ Math\.random\(\), tinggi, tinggi\);/,
    "// sisi depan dipendekin biar danaunya ga ketutupan\n    const pendek = z > Z + 9 && Math.abs(x) < 9 ? 0.35 : 1;\n    bantu.scale.set(1 + Math.random(), tinggi * pendek, tinggi * pendek);",
  ],
  // bingkai turun supaya sebagian terendam
  [
    /bingkaiKaca\.position\.set\(0, TENGAH, Z\);/,
    "bingkaiKaca.position.set(0, TENGAH - 1.4, Z);",
  ],
  [
    /  \/\/ ----- kamera pembuka -----/,
    air + "  // ----- kamera pembuka -----",
  ],
];

const asli = fs.readFileSync(file, "utf8");
let kode = asli.replace(/\r\n/g, "\n");
const gagal = ubah.filter(([pola]) => !pola.test(kode));
if (gagal.length || kode.includes("const danau")) {
  console.log(
    "Dibatalkan, file tidak diubah. Tidak cocok atau sudah dipasang:",
  );
  gagal.forEach(([pola]) => console.log("- " + pola.source));
  process.exit(1);
}
for (const [pola, baru] of ubah) kode = kode.replace(pola, () => baru);
fs.writeFileSync(file + ".bak4", asli);
fs.writeFileSync(file, kode);
console.log("Selesai. File lama disimpan di " + file + ".bak4");
