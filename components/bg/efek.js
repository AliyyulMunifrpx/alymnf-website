import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// ===== setelan efek =====
const JUMLAH_HUJAN = 2600;
const RESOLUSI_PANTUL = 1024; // turunkan ke 512 kalau berat di HP
const KUAT_SINAR = 0.34; // cahaya volumetrik
const KUAT_HALO = 0.26; // pendar di sekitar tali

// ===== setelan gelombang tipis di genangan =====
const OMBAK = 1.0; // seberapa goyang pantulannya, 0 = tenang
const RAPAT = 1.0; // makin besar, riaknya makin kecil & rapat
const LAJU_OMBAK = 1.0; // kecepatan riak
const KILAP = 0.3; // kilap senja di puncak gelombang

// genangan: [x, z relatif pulau, jari-jari x, jari-jari z]
const KOLAM = [
  [1.6, 7.5, 4.2, 2.6],
  [-4.8, 9.5, 3.2, 2.0],
  [6.5, 3.5, 3.0, 1.8],
  [-7.5, 3.0, 2.6, 1.6],
  [0.0, 13.5, 3.5, 1.8],
];

// 0 = tanah biasa, 1 = dasar genangan
export function cekungan(x, zRel) {
  let m = 0;
  for (const [kx, kz, rx, rz] of KOLAM) {
    const d = Math.hypot((x - kx) / rx, (zRel - kz) / rz);
    m = Math.max(m, 1 - THREE.MathUtils.smoothstep(d, 0.55, 1.15));
  }
  return m;
}

// ----- genangan dengan planar reflection + riak gerimis -----
export function buatGenangan({
  simpan,
  waktu,
  kuatLangit,
  tinggiAir,
  z,
  NOISE,
}) {
  const geo = simpan(new THREE.PlaneGeometry(56, 44));
  const air = new Reflector(geo, {
    textureWidth: RESOLUSI_PANTUL,
    textureHeight: RESOLUSI_PANTUL,
    clipBias: 0.003,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        varying vec3 vDunia;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vec4 d = modelMatrix * vec4(position, 1.0);
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float waktu, kuat;
        varying vec4 vUv;
        varying vec3 vDunia;
        ${NOISE}

        float acak(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

        // cincin riak: tiap sel punya satu tetes dengan jadwal sendiri
        vec2 riak(vec2 p) {
          vec2 sel = floor(p), jumlah = vec2(0.0);
          for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            vec2 s = sel + vec2(float(i), float(j));
            float t = waktu * 0.9 + acak(s);
            float siklus = floor(t), umur = fract(t);
            vec2 pusat = s + vec2(acak(s + siklus * 0.13), acak(s.yx + siklus * 0.29));
            vec2 d = p - pusat;
            float r = length(d);
            float x = r - umur * 0.9;
            float gel = sin(x * 30.0) * exp(-x * x * 90.0) * (1.0 - umur) * (1.0 - umur);
            jumlah += d / max(r, 0.001) * gel;
          }
          return jumlah;
        }

        // satu lapis gelombang: kemiringan permukaan ke arah tertentu
        vec2 gelombang(float fase, vec2 arah, float kuatnya) {
          return arah * cos(fase) * kuatnya;
        }

        void main() {
          vec2 xz = vDunia.xz;
          vec2 gel = riak(xz * 1.6) + riak(xz * 2.7 + 17.3) * 0.6;
          vec2 alun = vec2(
            noise(vec3(xz * 0.9, waktu * 0.35)),
            noise(vec3(xz * 0.9 + 31.0, waktu * 0.35))) - 0.5;

          // riak tipis ditiup angin: tiga arah menyilang, dibengkokkan biar ga rapi
          float t = waktu * ${LAJU_OMBAK.toFixed(2)};
          vec2 q = xz * ${RAPAT.toFixed(2)};
          float bengkok = noise(vec3(q * 0.6, t * 0.15)) * 6.0;
          vec2 ombak = gelombang(dot(q, vec2(0.95, 0.3)) * 3.4 - t * 1.6 + bengkok, vec2(0.95, 0.3), 0.4)
            + gelombang(dot(q, vec2(-0.4, 0.92)) * 5.0 + t * 1.3 + bengkok, vec2(-0.4, 0.92), 0.35)
            + gelombang(dot(q, vec2(0.6, -0.8)) * 7.0 - t * 2.0 + bengkok * 1.4, vec2(0.6, -0.8), 0.2);
          ombak *= ${OMBAK.toFixed(2)};

          vec2 geser = gel * 0.022 + alun * 0.012 + ombak * 0.006;

          vec2 uv = vUv.xy / vUv.w + geser;
          vec3 pantul = texture2D(tDiffuse, uv).rgb;

          vec3 V = normalize(cameraPosition - vDunia);
          float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          vec3 c = mix(vec3(0.012, 0.006, 0.01), pantul, mix(0.4, 0.95, fresnel));
          c += vec3(1.0, 0.6, 0.35) * max(gel.x + gel.y, 0.0) * 0.09 * kuat;

          // kilap dari arah matahari senja
          vec2 miring = ombak * 0.16 + alun * 0.12;
          vec3 N = normalize(vec3(-miring.x, 1.0, -miring.y));
          vec3 H = normalize(V + normalize(vec3(0.38, 0.3, -1.0)));
          c += vec3(1.0, 0.58, 0.28) * pow(max(dot(N, H), 0.0), 120.0) * ${KILAP.toFixed(2)} * kuat;

          // bentuk genangan tidak rata, dan hilang di pinggir pulau
          vec2 p = (xz - vec2(0.0, ${z.toFixed(1)})) / vec2(27.0, 21.0);
          float tepi = 1.0 - smoothstep(0.6, 1.0, length(p));
          float basah = 0.8 + noise(vec3(xz * 0.7, 3.0)) * 0.2;
          gl_FragColor = vec4(c, tepi * basah);
        }`,
    },
  });
  // Reflector meng-clone uniform, jadi yang dibagi dipasang sesudahnya
  Object.assign(air.material.uniforms, { waktu, kuat: kuatLangit });
  air.material.transparent = true;
  air.rotation.x = -Math.PI / 2;
  air.position.set(0, tinggiAir, z);
  simpan(air); // Reflector.dispose() buang render target + material
  return air;
}

// efek layar penuh jangan ikut terpantul di air
export function sembunyikanSaatPantul(air, daftar) {
  const asli = air.onBeforeRender;
  air.onBeforeRender = function (...argumen) {
    const sebelum = daftar.map((o) => o.visible);
    daftar.forEach((o) => (o.visible = false));
    asli.apply(this, argumen);
    daftar.forEach((o, i) => (o.visible = sebelum[i]));
  };
}

// ----- gerimis: garis-garis tipis yang selalu mengelilingi kamera -----
export function buatGerimis({ simpan, bahan, waktu, kuatLangit, lantai }) {
  const dasar = new THREE.PlaneGeometry(1, 1);
  const geo = simpan(new THREE.InstancedBufferGeometry());
  geo.index = dasar.index;
  geo.setAttribute("position", dasar.attributes.position);
  const benih = new Float32Array(JUMLAH_HUJAN * 4);
  for (let i = 0; i < benih.length; i++) benih[i] = Math.random();
  geo.setAttribute("benih", new THREE.InstancedBufferAttribute(benih, 4));
  geo.instanceCount = JUMLAH_HUJAN;

  const hujan = new THREE.Mesh(
    geo,
    bahan({
      vertexShader: `
        attribute vec4 benih;
        uniform float waktu;
        varying float vAlpha, vSisi, vUjung;
        const vec3 KOTAK = vec3(30.0, 18.0, 30.0);
        void main() {
          float laju = 11.0 + benih.w * 5.0;
          vec3 p = benih.xyz * KOTAK + vec3(1.4, -laju, 0.0) * waktu;
          p = mod(p - cameraPosition + KOTAK * 0.5, KOTAK) - KOTAK * 0.5 + cameraPosition;
          vec3 arah = normalize(vec3(1.4, -laju, 0.0));
          vec3 ke = cameraPosition - p;
          vec3 samping = normalize(cross(arah, ke));
          float panjang = 0.28 + benih.w * 0.32;
          vec3 v = p + arah * position.y * panjang + samping * position.x * 0.016;
          float jarak = length(ke);
          vSisi = position.x * 2.0;
          vUjung = position.y + 0.5;
          vAlpha = smoothstep(1.0, 4.0, jarak) * (1.0 - smoothstep(9.0, 15.0, jarak))
            * smoothstep(0.0, 0.6, p.y - ${lantai.toFixed(2)});
          gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.0);
        }`,
      fragmentShader: `
        uniform float kuat;
        varying float vAlpha, vSisi, vUjung;
        void main() {
          float a = (1.0 - abs(vSisi)) * sin(vUjung * 3.14159) * vAlpha;
          gl_FragColor = vec4(vec3(1.0, 0.74, 0.62), a * 0.42 * kuat);
        }`,
      uniforms: { waktu, kuat: kuatLangit },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  hujan.frustumCulled = false;
  hujan.renderOrder = 8;
  return hujan;
}

// ----- cahaya volumetrik: raymarch kabut, sinarnya "keluar" dari bingkai -----
export function buatSinar({
  simpan,
  bahan,
  uniforms,
  pusat,
  miring,
  setengah,
  lantai,
  NOISE,
}) {
  const sinar = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: `
        varying vec3 vArah;
        void main() {
          vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
          vArah = transpose(mat3(viewMatrix)) * (v.xyz / v.w);
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 matahari;
        uniform float waktu, kuat;
        varying vec3 vArah;
        ${NOISE}
        const vec3 PUSAT = vec3(${pusat.map((n) => n.toFixed(2)).join(", ")});
        const vec2 SETENGAH = vec2(${setengah.map((n) => n.toFixed(2)).join(", ")});
        const float C = ${Math.cos(miring).toFixed(5)}, S = ${Math.sin(miring).toFixed(5)};

        // apakah titik p "melihat" matahari lewat lubang bingkai?
        float lewatBingkai(vec3 p) {
          float t = (PUSAT.z - p.z) / matahari.z;
          if (t < 0.0) return 0.0;
          vec2 q = p.xy + matahari.xy * t - PUSAT.xy;
          q = vec2(C * q.x + S * q.y, -S * q.x + C * q.y);
          vec2 d = abs(q) - SETENGAH;
          float lubang = 1.0 - smoothstep(-0.35, 0.35, max(d.x, d.y));
          return lubang * exp(-t * 0.045);
        }

        void main() {
          vec3 a = normalize(vArah);
          float jauh = 46.0;
          if (a.y < 0.0) jauh = min(jauh, max((${lantai.toFixed(2)} - cameraPosition.y) / a.y, 0.0));
          const int LANGKAH = 40;
          float ds = jauh / float(LANGKAH);
          // dither biar tidak belang-belang
          float t = ds * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          float fase = pow(max(dot(a, matahari), 0.0), 5.0);
          float total = 0.0;
          for (int i = 0; i < LANGKAH; i++) {
            vec3 p = cameraPosition + a * t;
            float kabut = 0.45 + noise(p * 0.35 + vec3(waktu * 0.12, -waktu * 0.05, 0.0)) * 1.1;
            float rendah = exp(-max(p.y - ${lantai.toFixed(2)}, 0.0) * 0.16);
            total += kabut * rendah * (lewatBingkai(p) * 0.09 + 0.0035) * ds;
            t += ds;
          }
          float terang = (1.0 - exp(-total * 0.5)) * (0.35 + 0.65 * fase);
          gl_FragColor = vec4(vec3(1.0, 0.47, 0.2) * terang * ${KUAT_SINAR.toFixed(2)}, kuat);
        }`,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sinar.renderOrder = 12;
  sinar.frustumCulled = false;
  return sinar;
}

// ----- pendar tali: tabung gemuk transparan, tetap menyala tanpa bloom -----
export function buatHalo({ simpan, bahan, waktu, kurva }) {
  const halo = new THREE.Mesh(
    simpan(new THREE.TubeGeometry(kurva, 600, 0.55, 16, false)),
    bahan({
      vertexShader: `
        varying vec3 vN, vDunia;
        varying float vS;
        void main() {
          vS = uv.x;
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 d = modelMatrix * vec4(position, 1.0);
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }`,
      fragmentShader: `
        uniform float waktu;
        varying vec3 vN, vDunia;
        varying float vS;
        void main() {
          vec3 ke = cameraPosition - vDunia;
          float jarak = length(ke);
          float tengah = pow(abs(dot(normalize(vN), ke / jarak)), 4.0);
          float denyut = 0.85 + 0.15 * sin(vS * 120.0 - waktu * 3.0);
          float a = tengah * denyut * smoothstep(2.0, 9.0, jarak);
          gl_FragColor = vec4(1.0, 0.22, 0.04, a * ${KUAT_HALO.toFixed(2)});
        }`,
      uniforms: { waktu },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.frustumCulled = false;
  return halo;
}
