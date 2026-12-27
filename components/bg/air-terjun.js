import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { NOISE } from "./shader.js";

// ===== setelan air pulau kecil =====
const RESOLUSI = 768; // pantulan; turunkan ke 512 kalau berat
const DALAM_JATUH = 18; // panjang air terjun sebelum hilang
const LEMPAR = 1.3; // seberapa jauh air terlempar keluar dari bibir
const PERCIK = 900; // butir percikan yang jatuh
const WARNA_AIR = "vec3(0.36, 0.22, 0.72)";

// ===== setelan gelombang tipis =====
const OMBAK = 1.0; // seberapa goyang pantulannya, 0 = tenang
const RAPAT = 1.0; // makin besar, riaknya makin kecil & rapat
const LAJU_OMBAK = 1.0; // kecepatan riak
const KILAP = 0.35; // kilap di puncak gelombang

// bibir pulau = baris tengah (ekuator) bola pembentuknya
function bibir(geoPulau, sx, sz) {
  const { widthSegments: w, heightSegments: h } = geoPulau.parameters;
  const pos = geoPulau.attributes.position;
  const awal = (h / 2) * (w + 1);
  return Array.from({ length: w + 1 }, (_, i) => {
    const n = awal + (i % w); // titik terakhir = titik pertama, biar tertutup
    return new THREE.Vector2(
      pos.getX(n) * sx * 1.015,
      pos.getZ(n) * sz * 1.015,
    );
  });
}

export function buatAirTerjun({
  scene,
  simpan,
  bahan,
  geoPulau,
  sx,
  sz,
  pusat,
}) {
  const tepi = bibir(geoPulau, sx, sz);
  const n = tepi.length;
  const waktu = { value: 0 };
  const grup = new THREE.Group();
  grup.position.copy(pusat); // pusat.y = permukaan air
  scene.add(grup);

  // ----- permukaan: cincin dari tengah ke bibir -----
  const CINCIN = 8;
  const titik = [];
  const jari = [];
  const indeks = [];
  for (let j = 0; j <= CINCIN; j++)
    tepi.forEach((p) => {
      const r = j / CINCIN;
      titik.push(p.x * r, -p.y * r, 0); // Reflector butuh bidang XY
      jari.push(r);
    });
  for (let j = 0; j < CINCIN; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      indeks.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const geo = simpan(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
  geo.setAttribute("jari", new THREE.Float32BufferAttribute(jari, 1));
  geo.setIndex(indeks);

  const air = new Reflector(geo, {
    textureWidth: RESOLUSI,
    textureHeight: RESOLUSI,
    clipBias: 0.003,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        attribute float jari;
        varying vec4 vUv;
        varying vec3 vDunia;
        varying vec2 vArah;
        varying float vJari;
        void main() {
          vJari = jari;
          vArah = vec2(position.x, -position.y);
          vUv = textureMatrix * vec4(position, 1.0);
          vec4 d = modelMatrix * vec4(position, 1.0);
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float waktu;
        varying vec4 vUv;
        varying vec3 vDunia;
        varying vec2 vArah;
        varying float vJari;
        ${NOISE}

        // satu lapis gelombang: xy = kemiringan, z = tinggi
        vec3 gelombang(float fase, vec2 arah, float kuat) {
          return vec3(arah * cos(fase), sin(fase)) * kuat;
        }

        void main() {
          vec2 arah = normalize(vArah + 0.0001);
          vec2 xz = vDunia.xz;
          // arus mengalir ke luar: dua fase bergantian biar tidak melar
          float f1 = fract(waktu * 0.25), f2 = fract(waktu * 0.25 + 0.5);
          float campur = abs(f1 * 2.0 - 1.0);
          vec2 g1 = xz * 1.1 - arah * f1 * 3.0, g2 = xz * 1.1 - arah * f2 * 3.0 + 7.0;
          vec2 riak = vec2(
            mix(noise(vec3(g1, waktu * 0.2)), noise(vec3(g2, waktu * 0.2)), campur),
            mix(noise(vec3(g1 + 19.0, waktu * 0.2)), noise(vec3(g2 + 19.0, waktu * 0.2)), campur)) - 0.5;

          // riak tipis: cincin dari tengah + dua arah menyilang
          float t = waktu * ${LAJU_OMBAK.toFixed(2)};
          vec2 p = xz * ${RAPAT.toFixed(2)};
          float bengkok = noise(vec3(p * 0.5, t * 0.15)) * 5.0; // biar ga terlalu rapi
          vec3 g = gelombang(length(vArah) * ${RAPAT.toFixed(2)} * 4.5 - t * 2.2 + bengkok, arah, 0.45)
            + gelombang(dot(p, vec2(0.8, 0.6)) * 3.3 + t * 1.3 + bengkok, vec2(0.8, 0.6), 0.3)
            + gelombang(dot(p, vec2(-0.5, 0.87)) * 6.1 - t * 1.9 + bengkok * 1.5, vec2(-0.5, 0.87), 0.2);

          vec2 uv = vUv.xy / vUv.w + riak * 0.022 + g.xy * ${OMBAK.toFixed(2)} * 0.008;
          vec3 pantul = texture2D(tDiffuse, uv).rgb;

          vec3 V = normalize(cameraPosition - vDunia);
          float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          vec3 c = ${WARNA_AIR} * 0.035 + pantul * mix(0.45, 1.0, fresnel);
          c += ${WARNA_AIR} * max(riak.x + riak.y, 0.0) * 0.09;

          // kilap dari arah belakang pulau + puncak gelombang sedikit terang
          vec2 miring = (g.xy + riak * 0.8) * ${OMBAK.toFixed(2)} * 0.18;
          vec3 N = normalize(vec3(-miring.x, 1.0, -miring.y));
          vec3 H = normalize(V + normalize(vec3(0.0, 0.4, -1.0)));
          float kilap = pow(max(dot(N, H), 0.0), 120.0);
          c += vec3(0.75, 0.55, 1.0) * kilap * ${KILAP.toFixed(2)};
          c += ${WARNA_AIR} * smoothstep(0.35, 0.9, g.z) * 0.05;

          // makin dekat bibir makin deras dan berbuih
          float bibir = smoothstep(0.84, 1.0, vJari);
          float garis = noise(vec3(arah * 45.0, vJari * 14.0 - waktu * 3.0));
          c += ${WARNA_AIR} * bibir * smoothstep(0.35, 0.85, garis) * 0.08;

          gl_FragColor = vec4(c, 1.0);
        }`,
    },
  });
  air.material.uniforms.waktu = waktu;
  air.rotation.x = -Math.PI / 2;
  grup.add(air);
  simpan(air);

  // ----- tirai air jatuh -----
  const TURUN = 28;
  const p = [];
  const uv = [];
  const id = [];
  for (let j = 0; j <= TURUN; j++)
    tepi.forEach((t, i) => {
      const v = j / TURUN;
      const luar = 1 + (LEMPAR * Math.sqrt(v)) / t.length();
      p.push(t.x * luar, -DALAM_JATUH * v * v, t.y * luar);
      uv.push(i / (n - 1), v);
    });
  for (let j = 0; j < TURUN; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      id.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const geoTirai = simpan(new THREE.BufferGeometry());
  geoTirai.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  geoTirai.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geoTirai.setIndex(id);
  const tirai = new THREE.Mesh(
    geoTirai,
    bahan({
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vDunia;
        void main() {
          vUv = uv;
          vec4 d = modelMatrix * vec4(position, 1.0);
          vDunia = d.xyz;
          gl_Position = projectionMatrix * viewMatrix * d;
        }`,
      fragmentShader: `
        uniform float waktu;
        varying vec2 vUv;
        varying vec3 vDunia;
        ${NOISE}
        void main() {
          float v = vUv.y;
          // koordinat waktu jatuh: air makin cepat, seratnya makin panjang
          float t = sqrt(v) * 9.0 - waktu * 2.6;
          float serat = noise(vec3(vDunia.xz * 2.3, t * 0.55)) * 0.65
            + noise(vec3(vDunia.xz * 6.0, t * 1.4)) * 0.35;
          // makin ke bawah pecah jadi serpihan lalu lenyap
          float isi = smoothstep(0.2 + v * 0.45, 0.85, serat);
          // gelapnya sama dengan kolam, seratnya cuma sedikit lebih muda
          vec3 c = ${WARNA_AIR} * (0.035 + isi * 0.28);
          float a = (0.55 + isi * 0.4) * (1.0 - smoothstep(0.25, 1.0, v));
          gl_FragColor = vec4(c, clamp(a, 0.0, 0.92));
        }`,
      uniforms: { waktu },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  tirai.renderOrder = 2;
  grup.add(tirai);

  // ----- percikan yang ikut jatuh -----
  const asal = new Float32Array(PERCIK * 3);
  const acak = new Float32Array(PERCIK);
  for (let i = 0; i < PERCIK; i++) {
    const k = Math.floor(Math.random() * (n - 1));
    const q = tepi[k].clone().lerp(tepi[k + 1], Math.random());
    asal.set([q.x, 0, q.y], i * 3);
    acak[i] = Math.random();
  }
  const geoPercik = simpan(new THREE.BufferGeometry());
  geoPercik.setAttribute("position", new THREE.BufferAttribute(asal, 3));
  geoPercik.setAttribute("acak", new THREE.BufferAttribute(acak, 1));
  const percik = new THREE.Points(
    geoPercik,
    bahan({
      vertexShader: `
        attribute float acak;
        uniform float waktu;
        varying float vAlpha;
        void main() {
          float u = fract(waktu * (0.22 + acak * 0.2) + acak * 7.0);
          vec3 q = position;
          q.xz *= 1.0 + (${LEMPAR.toFixed(2)} + acak * 1.6) * sqrt(u) / length(position.xz);
          q.y = -${DALAM_JATUH.toFixed(1)} * u * u + sin(u * 9.0) * 0.15 * (1.0 - u);
          vec4 mv = modelViewMatrix * vec4(q, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min((1.0 + acak * 3.0) * 40.0 / max(-mv.z, 1.0), 9.0);
          vAlpha = (1.0 - smoothstep(0.4, 1.0, u)) * smoothstep(0.0, 0.05, u);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(${WARNA_AIR}, (1.0 - smoothstep(0.2, 1.0, d)) * vAlpha * 0.3);
        }`,
      uniforms: { waktu },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  percik.renderOrder = 3;
  grup.add(percik);
  grup.traverse((o) => (o.frustumCulled = o === air));

  return { grup, waktu };
}
