import * as THREE from "three";
import { REL_VERT, REL_FRAG, NOISE } from "./shader.js";
import { TINGGI } from "./konstanta.js";
import { LANGIT, batuFrag, LENSA_FRAG } from "./senja.js";
import {
  cekungan,
  buatGenangan,
  sembunyikanSaatPantul,
  buatGerimis,
  buatSinar,
  buatHalo,
} from "./efek.js";
// ===== setelan pulau pembuka =====
export const PORSI_AWAL = 0.24; // porsi scroll buat bagian pembuka
const LEWAT_BINGKAI = 0.45; // progres pembuka saat kamera mulai nunggang tali
const TANAH_AWAL = 40; // tinggi pulau pembuka, makin besar makin jauh turunnya
const Z = 170; // jarak pulau pembuka dari pulau besar
const MODEL_BINGKAI = "/bingkai.glb"; // taruh di folder public
const TINGGI_BINGKAI = 9;
const MIRING_BINGKAI = -0.16; // minus = miring ke kanan, 0 = tegak
const TENGAH = TANAH_AWAL + 4.6; // tinggi tengah bingkai

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mulus = THREE.MathUtils.smoothstep;

// ===== suasana =====
const ARAH_MATAHARI = new THREE.Vector3(0.38, 0.11, -1).normalize();
const JUMLAH_RUMPUT = 5200;
const JUMLAH_DEBU = 700;
// ----- rumput vs mouse -----
const RADIUS_SIBAK = 0.36; // jangkauan kursor (1 = setengah tinggi layar)
const LENGKUNG_MAKS = 2.0; // radian; makin besar makin merunduk
const JUMLAH_JEJAK = 8; // bekas sapuan, biar rumput balik pelan-pelan
const TINGGI_AIR = TANAH_AWAL - 0.12; // permukaan genangan

// warna langit per arah, dipakai juga buat kabut di tanah

export function buatPulauAwal({ scene, simpan, bahan, waktu }) {
  const grup = new THREE.Group();
  scene.add(grup);
  const matahari = { value: ARAH_MATAHARI.clone() };
  const malam = { value: 0 };
  const kuatLangit = { value: 1 };
  const surya = { value: 1 };
  const portal = { value: 0 }; // 1 = persis di dalam bingkai
  // ----- tali: datang dari samping, tembus bingkai, turun ke awal rel (0,0,0) -----
  const tali = new THREE.CatmullRomCurve3(
    [
      v3(-46, TENGAH - 3, Z + 4),
      v3(-22, TENGAH - 1.5, Z + 10),
      v3(-7, TENGAH - 0.5, Z + 9),
      v3(-0.8, TENGAH, Z + 4),
      v3(0, TENGAH, Z),
      v3(0, TENGAH, Z - 6),
      v3(0, TENGAH - 2, Z - 20),
      v3(1, 40.8, Z - 30),
      v3(-2.5, 30, 112),
      v3(2, 17, 80),
      v3(0, 6, 50),
      v3(0, 1.2, 25),
      v3(0, 0, 8),
      v3(0, 0, 0),
    ],
    false,
    "centripetal",
  );
  tali.arcLengthDivisions = 2000;
  const panjang = tali.getLength();
  const pipa = simpan(new THREE.TubeGeometry(tali, 1000, 0.12, 16, false));
  // geser aliran cahaya biar nyambung mulus sama tali utama (jarak aliran = 18)
  const geserAliran = (Math.ceil(panjang / 18) * 18 - panjang) / panjang;
  const uv = pipa.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + geserAliran);
  const garis = new THREE.Mesh(
    pipa,
    bahan({
      vertexShader: REL_VERT,
      fragmentShader: REL_FRAG,
      uniforms: {
        warna: { value: new THREE.Color(1.0, 0.2, 0.04) },
        kuat: { value: 2.1 },
        lembut: { value: 0 },
        waktu,
        panjang: { value: panjang },
      },
      transparent: true,
      depthWrite: true, // biar tali ga ikut kena blur latar
      blending: THREE.AdditiveBlending,
    }),
  );
  garis.layers.enable(1);
  garis.frustumCulled = false;
  scene.add(garis); // tali tetap ada, nyambung ke rel utama
  scene.add(buatHalo({ simpan, bahan, waktu, kurva: tali }));

  // ----- langit senja -----
  const langit = new THREE.Mesh(
    simpan(new THREE.SphereGeometry(390, 48, 32)),
    bahan({
      vertexShader: `
        varying vec3 vArah;
        void main() {
          vArah = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float kuat, waktu;
        varying vec3 vArah;
        ${NOISE}
        ${LANGIT}
        void main() {
          vec3 a = normalize(vArah);
          vec3 c = warnaLangit(a);
          // awan tipis memanjang mendatar
          vec3 q = a * vec3(2.5, 11.0, 2.5) + vec3(waktu * 0.02, 0.0, 0.0);
          float awan = noise(q) * 0.6 + noise(q * 2.7) * 0.3 + noise(q * 7.0) * 0.1;
          c *= 0.72 + smoothstep(0.3, 0.75, awan) * 0.6;
          // mendung gerimis: makin ke atas makin kelabu dan gelap
          float mendung = smoothstep(0.02, 0.45, a.y);
          c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.75, 0.8, 1.0), mendung * 0.45);
          c *= 1.0 - mendung * 0.3;
          gl_FragColor = vec4(c, kuat);
        }`,
      uniforms: { matahari, malam, surya, kuat: kuatLangit, waktu },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  langit.renderOrder = -10;
  langit.frustumCulled = false;
  grup.add(langit);

  // ----- tanah luas bergelombang + batu: siluet berkabut -----
  const batu = bahan({
    vertexShader: `
      varying vec3 vDunia;
      void main() {
        vec4 d = modelMatrix * vec4(position, 1.0);
        vDunia = d.xyz;
        gl_Position = projectionMatrix * viewMatrix * d;
      }`,
    fragmentShader: batuFrag(NOISE, Z),
    uniforms: { matahari, malam, surya },
    side: THREE.DoubleSide,
  });
  const tinggiAsli = (x, z) =>
    TANAH_AWAL +
    Math.sin(x * 0.21 + 1.3) * Math.sin((z - Z) * 0.27) * 0.5 +
    Math.sin(x * 0.67 + z * 0.43) * 0.18 -
    (x * x + (z - Z) * (z - Z)) * 0.0004;
  // tanah dicekungkan di tempat genangan
  const tinggiTanah = (x, z) =>
    THREE.MathUtils.lerp(
      tinggiAsli(x, z),
      TINGGI_AIR - 0.15,
      cekungan(x, z - Z),
    );
  const cakram = simpan(new THREE.RingGeometry(0.01, 1, 160, 60));
  const pos = cakram.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 75;
    const z = Z + pos.getY(i) * 28; // ujung jauhnya berhenti sebelum tali turun
    pos.setXYZ(i, x, tinggiTanah(x, z), z);
  }
  const tanah = new THREE.Mesh(cakram, batu);
  grup.add(tanah);
  const geoBatu = simpan(new THREE.IcosahedronGeometry(1, 1));
  const gb = geoBatu.attributes.position;
  for (let i = 0; i < gb.count; i++) {
    const v = v3(gb.getX(i), gb.getY(i), gb.getZ(i));
    v.multiplyScalar(
      1 + 0.25 * Math.sin(v.x * 7 + v.y * 5) * Math.sin(v.z * 9),
    );
    gb.setXYZ(i, v.x, v.y, v.z);
  }
  [
    [-3.6, 0.6, 1.4],
    [3.4, -0.4, 1.7],
    [0.4, -1.6, 1],
    [-9, 6, 1.6],
    [11, 3, 1.1],
    [-15, -6, 2.2],
    [17, -9, 2.6],
    [-6, 11, 0.7],
    [7, 10, 0.5],
    [-24, 2, 2],
    [25, 5, 1.5],
  ].forEach(([x, z, besar], i) => {
    const m = new THREE.Mesh(geoBatu, batu);
    m.position.set(x, tinggiTanah(x, Z + z) + besar * 0.2, Z + z);
    m.rotation.set(i * 1.3, i * 2.1, 0);
    m.scale.set(besar, besar * 0.75, besar);
    grup.add(m);
  });

  // ----- kursor buat menyibak rumput: (x, y, kekuatan) -----
  const sibak = {
    jejak: {
      value: Array.from({ length: JUMLAH_JEJAK }, () => new THREE.Vector3()),
    },
    kursor: { value: new THREE.Vector3() },
    proyeksi: { value: new THREE.Matrix4() }, // kamera utama, bukan kamera pantulan
    kanan: { value: new THREE.Vector3() },
    maju: { value: new THREE.Vector3() },
    rasio: { value: 1 },
  };
  const sasaran = new THREE.Vector2();
  const terakhir = new THREE.Vector2();
  let ada = false;
  let urutan = 0;
  const diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gerak = (e) => {
    if (diam) return;
    sasaran.set(
      (e.clientX / window.innerWidth) * 2 - 1,
      1 - (e.clientY / window.innerHeight) * 2,
    );
    ada = true;
  };
  const pergi = (e) => {
    // mouse keluar jendela, atau jari diangkat
    if (e.type === "pointerout" ? !e.relatedTarget : e.pointerType === "touch")
      ada = false;
  };
  const kejadian = [
    ["pointermove", gerak],
    ["pointerdown", gerak],
    ["pointerout", pergi],
    ["pointerup", pergi],
    ["pointercancel", pergi],
  ];
  kejadian.forEach(([nama, fn]) => window.addEventListener(nama, fn));
  simpan({
    dispose: () =>
      kejadian.forEach(([nama, fn]) => window.removeEventListener(nama, fn)),
  });
  const perbaruiSibak = (camera) => {
    camera.updateMatrixWorld();
    sibak.proyeksi.value.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    sibak.kanan.value
      .setFromMatrixColumn(camera.matrixWorld, 0)
      .setY(0)
      .normalize();
    sibak.maju.value.set(sibak.kanan.value.z, 0, -sibak.kanan.value.x);
    sibak.rasio.value = camera.aspect;

    const k = sibak.kursor.value;
    if (ada && k.z < 0.01) k.set(sasaran.x, sasaran.y, k.z); // baru masuk
    k.x += (sasaran.x - k.x) * 0.14;
    k.y += (sasaran.y - k.y) * 0.14;
    k.z += ((ada ? 1 : 0) - k.z) * 0.08;

    for (const j of sibak.jejak.value) j.z *= 0.95;
    if (Math.hypot(k.x - terakhir.x, k.y - terakhir.y) > 0.07) {
      sibak.jejak.value[urutan++ % JUMLAH_JEJAK].set(
        terakhir.x,
        terakhir.y,
        k.z * 0.8,
      );
      terakhir.set(k.x, k.y);
    }
  };

  // ----- rumput lebat, ujungnya menyala kena cahaya belakang -----
  const helai = simpan(new THREE.PlaneGeometry(0.085, 1, 1, 5));
  helai.translate(0, 0.5, 0);
  const hp = helai.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i);
    hp.setX(i, hp.getX(i) * (1 - y * 0.92));
    hp.setZ(i, y * y * 0.35); // melengkung
  }
  const rumput = new THREE.InstancedMesh(
    helai,
    bahan({
      vertexShader: `
        uniform float waktu, rasio;
        uniform vec3 jejak[${JUMLAH_JEJAK}];
        uniform vec3 kursor, kanan, maju;
        uniform mat4 proyeksi;
        varying vec3 vDunia;
        varying float vTinggi, vBeda;

        // dorongan dari satu titik kursor ke helai (garis akar -> ujung di layar)
        vec2 dorong(vec3 titik, vec2 a, vec2 b) {
          vec2 p = titik.xy * vec2(rasio, 1.0);
          vec2 ab = b - a;
          float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.00001), 0.0, 1.0);
          vec2 d = a + ab * h - p;
          float jarak = length(d);
          float kuat = 1.0 - smoothstep(0.0, ${RADIUS_SIBAK.toFixed(3)}, jarak);
          // akar tidak bisa didorong, jadi kursor di dekat akar pengaruhnya kecil
          return d / (jarak + 0.04) * kuat * titik.z * smoothstep(0.0, 0.35, h);
        }

        void main() {
          vTinggi = position.y;
          vec4 d = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec4 akar = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vBeda = fract(sin(dot(akar.xz, vec2(12.9, 78.2))) * 43758.5);
          float angin = sin(waktu * 1.4 + akar.x * 0.6 + akar.z * 0.4 + vBeda * 2.0);
          d.x += angin * 0.28 * vTinggi * vTinggi;

          float panjang = length(instanceMatrix[1].xyz);
          vec4 bawah = proyeksi * modelMatrix * akar;
          vec4 atas = proyeksi * modelMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 1.0);
          if (bawah.w > 0.1 && atas.w > 0.1) {
            vec2 a = bawah.xy / bawah.w * vec2(rasio, 1.0);
            vec2 b = atas.xy / atas.w * vec2(rasio, 1.0);
            // ambil dorongan terkuat dari kursor dan bekas sapuannya
            vec2 f = dorong(kursor, a, b);
            for (int i = 0; i < ${JUMLAH_JEJAK}; i++) {
              vec2 g = dorong(jejak[i], a, b);
              if (dot(g, g) > dot(f, f)) f = g;
            }
            float kuat = min(length(f), 1.0);
            if (kuat > 0.001) {
              // melengkung seperti busur: panjang tetap, jadi ujungnya turun
              vec3 arah = normalize(kanan * f.x + maju * f.y);
              float A = kuat * ${LENGKUNG_MAKS.toFixed(2)} * (0.8 + vBeda * 0.4);
              float s = A * position.y;
              d.y -= panjang * (position.y - sin(s) / A);
              d.xyz += arah * panjang * (1.0 - cos(s)) / A;
            }
          }
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }`,
      fragmentShader: `
        varying vec3 vDunia;
        varying float vTinggi, vBeda;
        ${LANGIT}
        void main() {
          vec2 d = vDunia.xz - vec2(0.0, ${(Z - 2).toFixed(1)});
          float dekat = exp(-dot(d, d) / 40.0);
          vec3 c = vec3(0.025, 0.003, 0.002);
          vec3 ujung = mix(vec3(0.34, 0.045, 0.005), vec3(0.72, 0.24, 0.035), dekat);
          c = mix(c, ujung * (0.55 + vBeda * 0.8), pow(vTinggi, 1.7));
          vec3 V = vDunia - cameraPosition;
          float jarak = length(V);
          vec3 kabut = warnaLangit(normalize(vec3(V.x, 0.0, V.z))) * 0.55;
          c = mix(c, kabut, smoothstep(24.0, 75.0, jarak) * 0.8);
          c *= 1.0 - 0.85 * malam;
          gl_FragColor = vec4(c, 1.0);
        }`,
      uniforms: { matahari, malam, surya, waktu, ...sibak },
      side: THREE.DoubleSide,
    }),
    JUMLAH_RUMPUT,
  );
  const bantu = new THREE.Object3D();
  for (let n = 0; n < JUMLAH_RUMPUT; n++) {
    const tengah = n < JUMLAH_RUMPUT * 0.6; // rumpun rimbun di bawah bingkai
    let x, z;
    if (tengah) {
      const r = Math.sqrt(Math.random()) * 5.5;
      const s = Math.random() * 6.3;
      x = Math.cos(s) * r;
      z = Z + Math.sin(s) * r * 0.55;
    } else {
      // rumpun-rumpun kecil menyebar
      const k = n % 34;
      x = Math.sin(k * 91.7) * 30 + (Math.random() - 0.5) * 2.6;
      z = Z + Math.sin(k * 47.3) * 17 + (Math.random() - 0.5) * 2;
    }
    bantu.position.set(x, tinggiTanah(x, z) - 0.05, z);
    bantu.rotation.set(
      (Math.random() - 0.5) * 0.5,
      Math.random() * 6.3,
      (Math.random() - 0.5) * 0.5,
    );
    const tinggi =
      (tengah ? 1.8 : 0.8) + Math.random() ** 2 * (tengah ? 2.2 : 1.2);
    // rumput tidak tumbuh di tengah genangan
    const tumbuh = cekungan(x, z - Z) > 0.35 ? 0 : 1;
    bantu.scale.set(
      (1 + Math.random()) * tumbuh,
      tinggi * tumbuh,
      tinggi * tumbuh,
    );
    bantu.updateMatrix();
    rumput.setMatrixAt(n, bantu.matrix);
  }
  rumput.frustumCulled = false;
  grup.add(rumput);

  // ----- debu bara melayang -----
  const titik = new Float32Array(JUMLAH_DEBU * 3);
  for (let i = 0; i < JUMLAH_DEBU; i++)
    titik.set(
      [
        (Math.random() - 0.5) * 50,
        Math.random() * 14,
        Z + (Math.random() - 0.6) * 34,
      ],
      i * 3,
    );
  const geoDebu = simpan(new THREE.BufferGeometry());
  geoDebu.setAttribute("position", new THREE.BufferAttribute(titik, 3));
  const debu = new THREE.Points(
    geoDebu,
    bahan({
      vertexShader: `
        uniform float waktu;
        varying float vAlpha;
        void main() {
          float beda = fract(sin(position.x * 12.9 + position.z * 78.2) * 43758.5);
          vec3 p = position;
          p.y = ${TANAH_AWAL.toFixed(1)} + mod(p.y + waktu * (0.15 + beda * 0.45), 14.0);
          p.x += sin(waktu * 0.5 + beda * 30.0) * 0.7;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min((0.5 + pow(beda, 4.0) * 2.5) * 90.0 / max(-mv.z, 1.0), 34.0);
          vAlpha = (0.35 + 0.65 * sin(waktu * (1.0 + beda * 3.0) + beda * 50.0) * 0.5 + 0.3)
            * smoothstep(2.0, 8.0, -mv.z) * (1.0 - smoothstep(0.6, 1.0, (p.y - ${TANAH_AWAL.toFixed(1)}) / 14.0));
        }`,
      fragmentShader: `
        uniform float kuat;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(1.0, 0.45, 0.12, (1.0 - smoothstep(0.1, 1.0, d)) * vAlpha * 0.65 * kuat);
        }`,
      uniforms: { waktu, kuat: kuatLangit },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  debu.frustumCulled = false;
  grup.add(debu);

  // ----- bingkai kaca: empat batang, tengahnya bolong buat tali & kamera -----
  const LEBAR_KACA = 5.4;
  const TINGGI_KACA = 9.4;
  const TEBAL_KACA = 0.45;
  const bahanKaca = bahan({
    vertexShader: `
      varying vec3 vN, vDunia;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 d = modelMatrix * vec4(position, 1.0);
        vDunia = d.xyz;
        gl_Position = projectionMatrix * viewMatrix * d;
      }`,
    fragmentShader: `
      uniform float waktu;
      varying vec3 vN, vDunia;
      ${LANGIT}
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
      }`,
    uniforms: { matahari, malam, surya, waktu },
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
  const GARIS_KACA = 1.0; // tebal "coretan" bingkai, ukuran luarnya tetap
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
    kotakDi(
      new THREE.Path(),
      LEBAR_KACA / 2 - GARIS_KACA,
      TINGGI_KACA / 2 - GARIS_KACA,
    ),
  );
  // satu bentuk utuh, jadi ga ada garis sambungan
  const geoKaca = simpan(
    new THREE.ExtrudeGeometry(bentuk, {
      depth: TEBAL_KACA,
      bevelEnabled: false,
    }),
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

  // ----- silau lensa dari matahari -----
  const lensa = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: `
        uniform vec3 matahari;
        varying vec2 vLayar, vSurya;
        varying float vRasio, vAda;
        void main() {
          vec4 k = projectionMatrix * vec4(mat3(viewMatrix) * matahari, 0.0);
          vRasio = projectionMatrix[1][1] / projectionMatrix[0][0];
          vAda = step(0.0, k.w);
          vSurya = k.xy / max(k.w, 0.001);
          vLayar = position.xy;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: LENSA_FRAG,
      uniforms: { matahari, malam, surya },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lensa.renderOrder = 20;
  lensa.frustumCulled = false;
  grup.add(lensa);

  // ----- cahaya volumetrik, gerimis, genangan -----
  const sinar = buatSinar({
    simpan,
    bahan,
    uniforms: { matahari, waktu, kuat: kuatLangit },
    pusat: [0, TENGAH, Z],
    miring: MIRING_BINGKAI,
    setengah: [LEBAR_KACA / 2 - GARIS_KACA, TINGGI_KACA / 2 - GARIS_KACA],
    lantai: TINGGI_AIR,
    NOISE,
  });
  const hujan = buatGerimis({
    simpan,
    bahan,
    waktu,
    kuatLangit,
    lantai: TINGGI_AIR,
  });
  const air = buatGenangan({
    simpan,
    waktu,
    kuatLangit,
    tinggiAir: TINGGI_AIR,
    z: Z,
    NOISE,
  });
  sembunyikanSaatPantul(air, [lensa, sinar]);
  grup.add(sinar, air);
  // hujan di scene sendiri: digambar setelah blur, biar garisnya tidak hilang
  const lapisanHujan = new THREE.Scene();
  lapisanHujan.add(hujan);

  // ----- kamera pembuka -----
  // titik tali tempat kamera mulai ikut (sudah lewat bingkai)
  let sKeluar = 0;
  while (sKeluar < 1 && tali.getPointAt(sKeluar).z > Z - 7) sKeluar += 0.002;
  const lihat = 16 / panjang; // seberapa jauh kamera melihat ke depan
  const keluar = tali.getPointAt(sKeluar);
  keluar.y += TINGGI + 0.4;
  // sebelum itu kamera punya jalur sendiri, tidak di atas tali
  const jalur = new THREE.CatmullRomCurve3(
    [
      v3(3.6, TENGAH - 0.9, Z + 19),
      v3(2, TENGAH - 0.3, Z + 12),
      v3(0.6, TENGAH + 0.6, Z + 5),
      keluar,
    ],
    false,
    "centripetal",
  );
  const bingkai = v3(0, TENGAH - 0.8, Z);
  const pandang = new THREE.Vector3();
  const depan = new THREE.Vector3();
  const posisi = new THREE.Vector3();

  // u: 0 = awal halaman, 1 = sampai di awal rel utama
  const kamera = (camera, u, akhirPandang) => {
    if (u < LEWAT_BINGKAI) {
      const q = u / LEWAT_BINGKAI;
      jalur.getPointAt(q * q * 0.4 + q * 0.6, posisi);
      // makin dekat bingkai, pandangan pindah ke tali di seberangnya
      tali.getPointAt(Math.min(sKeluar + lihat, 1), depan);
      pandang.lerpVectors(bingkai, depan, mulus(q, 0.55, 1));
    } else {
      const q = (u - LEWAT_BINGKAI) / (1 - LEWAT_BINGKAI);
      const s = THREE.MathUtils.lerp(
        sKeluar,
        1,
        q * 0.6 + mulus(q, 0, 1) * 0.4,
      );
      tali.getPointAt(Math.min(s, 1), posisi);
      posisi.y += TINGGI + 0.4 * (1 - q);
      tali.getPointAt(Math.min(s + lihat, 1), pandang);
      pandang.y += TINGGI * 0.4;
      pandang.y -= 11 * mulus(q, 0, 0.25) * (1 - mulus(q, 0.6, 0.95));
      // ujungnya disamakan persis dengan kamera awal rel utama
      pandang.lerp(akhirPandang, mulus(q, 0.7, 1));
    }
    camera.position.copy(posisi);
    camera.up.set(0, 1, 0);
    camera.lookAt(pandang);
    return posisi.distanceTo(bingkai); // buat jarak fokus
  };

  // dipanggil tiap frame: langit mengikuti kamera lalu memudar ke angkasa
  const atur = (camera, u) => {
    langit.position.copy(camera.position);
    perbaruiSibak(camera);
    // lewat bingkai = sudah pindah ke luar angkasa
    const lewat = camera.position.z - Z;
    const bumi = lewat > 0 ? 1 : 0;
    grup.visible = bumi === 1; // tanah, langit, matahari hilang
    lapisanHujan.visible = grup.visible;
    portal.value = Math.exp(-((lewat / 2.6) ** 2));
    return bumi;
  };

  return { kamera, atur, portal, hujan: lapisanHujan };
}
