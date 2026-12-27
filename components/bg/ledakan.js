import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { NOISE } from "./shader.js";

// ===== ATUR DI SINI =====
const BATU = 700; // jumlah bongkahan puing
const PERCIKAN = 1600; // jumlah garis percikan
const TERANG = 1; // terang keseluruhan
const GUMPAL = 450; // partikel api & asap
const BARA = 9000; // partikel bara kecil
const MODEL = [1, 2, 3, 4, 5].map((n) => `/batu${n}.glb`);

const UMUM = `
uniform float ledak, waktu;
${NOISE}
float fbm(vec3 p) {
  float n = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { n += a * noise(p); p *= 2.1; a *= 0.5; }
  return n;
}
// meledak kencang, lalu melambat
float sebar(float t) { return 1.0 - exp(-t * 4.0); }
`;

// ----- api & asap: partikel GPU lembut -----
const API_VERT = `
${UMUM}
attribute vec3 tuju;
attribute vec4 data; // laju, besar, fase, acak
uniform float radius;
varying vec2 vPos;
varying float vPanas, vAlpha, vBenih;
void main() {
  float l = sebar(ledak * (0.7 + data.w * 0.6));
  vec3 p = tuju * radius * (0.08 + l * data.x);
  p += sin(tuju.yzx * 9.0 + data.z + ledak * 5.0 + waktu * 0.15) * radius * 0.08 * l; // bergolak
  float besar = radius * data.y * (0.35 + l * 0.9);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float c = cos(data.z + ledak * 2.0), sn = sin(data.z + ledak * 2.0);
  vPos = position.xy;
  mv.xy += mat2(c, sn, -sn, c) * position.xy * besar;
  gl_Position = projectionMatrix * mv;
  vPanas = clamp(1.15 - ledak * (2.0 + data.w) - data.x * 0.3, 0.0, 1.0);
  vAlpha = 1.0 - smoothstep(0.35, 0.95, ledak);
  vBenih = data.w * 40.0;
}`;

const API_FRAG = `
${UMUM}
varying vec2 vPos;
varying float vPanas, vAlpha, vBenih;
void main() {
  float r = length(vPos);
  if (r > 1.0) discard;
  float n = noise(vec3(vPos * 2.2 + vBenih, ledak * 3.0)) * 0.65
          + noise(vec3(vPos * 5.0 - vBenih, ledak * 5.0)) * 0.35;
  float tebal = smoothstep(1.0, 0.1, r + (0.5 - n) * 0.9) * vAlpha; // tepi berserat, tanpa garis keras
  float panas = clamp(vPanas + (n - 0.55) * 1.2, 0.0, 1.0);
  vec3 api = mix(vec3(0.45, 0.03, 0.0), vec3(1.0, 0.32, 0.03), smoothstep(0.1, 0.55, panas));
  api = mix(api, vec3(1.0, 0.85, 0.5), smoothstep(0.65, 1.0, panas));
  vec3 asap = vec3(0.035, 0.022, 0.022) * (0.4 + n);
  vec3 c = asap * tebal * 0.55 + api * tebal * smoothstep(0.0, 0.4, panas) * 0.6;
  gl_FragColor = vec4(c * ${TERANG.toFixed(2)}, tebal * 0.4); // warna sudah dikali alpha
}`;

// ----- bara: ribuan titik, dihitung penuh di GPU -----
const BARA_VERT = `
${UMUM}
attribute vec4 data; // laju, ukuran, fase, acak
uniform float radius;
varying float vAlpha, vSuhu;
void main() {
  float l = sebar(ledak * (0.6 + data.w * 0.8));
  vec3 p = position * radius * (0.1 + l * data.x + ledak * 0.3);
  // pusaran turbulen
  vec3 q = position * 5.0 + data.z;
  p += vec3(sin(q.y + ledak * 4.0 + waktu * 0.3), sin(q.z + ledak * 3.0 + waktu * 0.2), sin(q.x + ledak * 5.0 + waktu * 0.25)) * radius * 0.16 * l;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(data.y * 260.0 / -mv.z, 1.0, 9.0);
  vSuhu = clamp(ledak * 1.4 + data.w * 0.4, 0.0, 1.0);
  float kelip = 0.7 + 0.3 * sin(waktu * 8.0 + data.z * 7.0);
  vAlpha = (1.0 - smoothstep(0.4 + data.w * 0.4, 1.0, ledak)) * kelip;
}`;

const BARA_FRAG = `
varying float vAlpha, vSuhu;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 c = mix(vec3(1.0, 0.8, 0.4), vec3(0.8, 0.08, 0.01), vSuhu);
  gl_FragColor = vec4(c, exp(-d * d * 3.0) * (1.0 - smoothstep(0.7, 1.0, d)) * vAlpha);
}`;

// ----- cakram gelombang kejut -----
const CINCIN_VERT = `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const CINCIN_FRAG = `
${UMUM}
varying vec2 vPos;
void main() {
  float r = length(vPos); // 1 = tepi bidang
  vec2 a = vPos / max(r, 0.001);
  float jari = sebar(ledak * 0.9) * 0.95;
  float d = r - jari + (fbm(vec3(a * 6.0, ledak * 3.0)) - 0.5) * 0.08;
  float depan = exp(-d * d * 2500.0);
  float ekor = step(d, 0.0) * exp(d * 22.0) * fbm(vec3(a * 18.0, r * 9.0 - ledak * 6.0));
  vec3 c = vec3(0.75, 0.85, 1.0) * depan + vec3(1.0, 0.35, 0.08) * ekor * 1.3;
  c *= (1.0 - smoothstep(0.12, 0.42, ledak)) * (1.0 - smoothstep(0.9, 1.0, r));
  gl_FragColor = vec4(c * ${TERANG.toFixed(2)}, 1.0);
}`;

// ----- bongkahan puing: berputar, retakannya membara -----
const BATU_VERT = `
${UMUM}
attribute vec3 tuju, poros;
attribute vec4 data; // laju, besar, putaran, fase
uniform float radius;
varying vec3 vView, vLokal, vKePusat, vLampu;
varying float vFase;
varying vec2 vUv;
vec3 putar(vec3 v, vec3 k, float s) {
  return v * cos(s) + cross(k, v) * sin(s) + k * dot(k, v) * (1.0 - cos(s));
}
void main() {
  float s = data.w + ledak * data.z + waktu * data.z * 0.03;
  vec3 pusatBatu = tuju * radius * (0.35 + (sebar(ledak) + ledak * 0.35) * data.x);
  vec3 p = pusatBatu + putar(position, poros, s) * data.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = mv.xyz;
  vKePusat = (viewMatrix * vec4(-pusatBatu, 0.0)).xyz;
  vLokal = position;
  vLampu = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vFase = data.w;
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;

const BATU_FRAG = `
${UMUM}
uniform sampler2D peta;
uniform float radius;
varying vec3 vView, vLokal, vKePusat, vLampu;
varying float vFase;
varying vec2 vUv;
float relief(vec3 p) { return noise(p * 3.0) * 0.65 + noise(p * 9.0) * 0.35; }
vec3 pbr(vec3 N, vec3 V, vec3 L, vec3 albedo, float kasar) {
  vec3 H = normalize(L + V);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.001);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = pow(kasar, 4.0);
  float D = a2 / pow(nh * nh * (a2 - 1.0) + 1.0, 2.0);
  float k = pow(kasar + 1.0, 2.0) / 8.0;
  float G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  float F = 0.04 + 0.96 * pow(1.0 - vh, 5.0);
  return (albedo * (1.0 - F) + min(D * G * F * 0.25, 1.0)) * nl;
}
void main() {
  vec3 V = normalize(-vView);
  vec3 N = normalize(cross(dFdx(vView), dFdy(vView)));
  // normal map dari noise: gradien layar dipindah ke permukaan
  float h = relief(vLokal + vFase);
  vec3 dx = dFdx(vView), dy = dFdy(vView);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  float ukur = length(dx) / max(length(dFdx(vLokal)), 0.0001); // ukuran batu
  N = normalize(abs(det) * N - g * ukur * 0.25);

  vec3 albedo = texture2D(peta, vUv).rgb * (0.6 + h * 0.8);
  float kasar = mix(0.45, 0.95, h);
  float api = 1.0 - ledak * 0.75;
  vec3 c = albedo * 0.05;
  c += pbr(N, V, normalize(vKePusat), albedo, kasar) * vec3(3.0, 1.1, 0.3) * api;
  c += pbr(N, V, normalize(vec3(-0.6, 0.6, 0.5)), albedo, kasar) * vec3(0.4, 0.5, 0.75);
  float retak = 1.0 - smoothstep(0.0, 0.05, abs(noise(vLokal * 3.5 + vFase) - 0.5));
  c += vec3(1.0, 0.4, 0.06) * retak * (1.0 - smoothstep(0.2, 0.85, ledak)) * 1.8;

  // hamburan atmosfer: debu di antara kamera & pusat ikut berpendar
  float jauh = length(vView);
  vec3 arah = vView / jauh;
  float b = -dot(arah, vLampu);
  float t = sqrt(max(dot(vLampu, vLampu) - b * b, radius * radius * 0.04));
  float sebaran = (atan((jauh + b) / t) - atan(b / t)) / t * radius;
  c *= exp(-jauh * 0.0015);
  c += vec3(0.11, 0.032, 0.008) * sebaran * (1.0 - smoothstep(0.2, 0.9, ledak));
  gl_FragColor = vec4(c, 1.0);
}`;

// ----- percikan: garis melesat -----
const GARIS_VERT = `
${UMUM}
attribute vec3 tuju;
attribute vec2 data; // laju, 1 = ekor
uniform float radius;
varying float vAlpha, vEkor;
void main() {
  float t = max(ledak - data.y * 0.045, 0.0);
  vec3 p = tuju * radius * (0.2 + sebar(t) * data.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vEkor = data.y;
  vAlpha = 1.0 - smoothstep(0.25, 0.7, ledak);
}`;

const GARIS_FRAG = `
varying float vAlpha, vEkor;
void main() {
  vec3 c = mix(vec3(1.0, 0.9, 0.65), vec3(0.9, 0.15, 0.02), vEkor);
  gl_FragColor = vec4(c, (1.0 - vEkor) * vAlpha);
}`;

// ----- silau inti + garis lensa horizontal -----
const SILAU_FRAG = `
uniform float ledak;
varying vec2 vPos;
void main() {
  float r = length(vPos);
  float inti = exp(-r * r * 45.0);
  float lensa = exp(-abs(vPos.y) * 90.0) * exp(-abs(vPos.x) * 3.0);
  float a = exp(-ledak * 7.0);
  vec3 c = vec3(1.0, 0.75, 0.45) * inti * a * 1.4 + vec3(0.45, 0.65, 1.0) * lensa * a;
  // cahaya yang terhambur di debu ledakan
  float hambur = 0.06 / (0.12 + r * r * 6.0);
  c += vec3(1.0, 0.36, 0.1) * hambur * (1.0 - smoothstep(0.3, 0.95, ledak)) * 0.45;
  gl_FragColor = vec4(c * (1.0 - smoothstep(0.6, 1.0, r)) * ${TERANG.toFixed(2)}, 1.0);
}`;

export function buatLedakan(alat) {
  const { scene, bahan, simpan, pusat, radius, waktu, selesai } = alat;
  const grup = new THREE.Group();
  grup.position.copy(pusat);
  grup.visible = false;
  scene.add(grup);

  const ledak = { value: 0 };
  const uniforms = { ledak, waktu, radius: { value: radius } };
  const cahaya = (opsi) =>
    bahan({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      ...opsi,
    });
  const pasang = (benda) => {
    benda.frustumCulled = false;
    grup.add(benda);
    return benda;
  };

  // ----- api & asap -----
  const acakData = (banyak, isi) => {
    const hasil = new Float32Array(banyak * 4);
    for (let i = 0; i < banyak; i++) hasil.set(isi(), i * 4);
    return hasil;
  };
  const arahAcak = (banyak) => {
    const hasil = new Float32Array(banyak * 3);
    const a = new THREE.Vector3();
    for (let i = 0; i < banyak; i++) a.randomDirection().toArray(hasil, i * 3);
    return hasil;
  };
  const kotakDasar = simpan(new THREE.PlaneGeometry(2, 2));
  const geoApi = simpan(new THREE.InstancedBufferGeometry());
  geoApi.index = kotakDasar.index;
  geoApi.setAttribute("position", kotakDasar.attributes.position);
  geoApi.instanceCount = GUMPAL;
  geoApi.setAttribute(
    "tuju",
    new THREE.InstancedBufferAttribute(arahAcak(GUMPAL), 3),
  );
  geoApi.setAttribute(
    "data",
    new THREE.InstancedBufferAttribute(
      acakData(GUMPAL, () => [
        Math.random() ** 0.7 * 1.25,
        0.1 + Math.random() * 0.2,
        Math.random() * 6.3,
        Math.random(),
      ]),
      4,
    ),
  );
  const api = pasang(
    new THREE.Mesh(
      geoApi,
      cahaya({
        vertexShader: API_VERT,
        fragmentShader: API_FRAG,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    ),
  );
  api.renderOrder = 2;

  const geoBara = simpan(new THREE.BufferGeometry());
  geoBara.setAttribute(
    "position",
    new THREE.BufferAttribute(arahAcak(BARA), 3),
  );
  geoBara.setAttribute(
    "data",
    new THREE.BufferAttribute(
      acakData(BARA, () => [
        0.2 + Math.random() ** 2 * 2.2,
        0.5 + Math.random() ** 3 * 2,
        Math.random() * 6.3,
        Math.random(),
      ]),
      4,
    ),
  );
  const bara = pasang(
    new THREE.Points(
      geoBara,
      cahaya({ vertexShader: BARA_VERT, fragmentShader: BARA_FRAG }),
    ),
  );
  bara.renderOrder = 3;

  // cakram hampir rebah, sedikit miring ke kamera
  const cincin = pasang(
    new THREE.Mesh(
      simpan(new THREE.CircleGeometry(1, 128)),
      cahaya({
        vertexShader: CINCIN_VERT,
        fragmentShader: CINCIN_FRAG,
        side: THREE.DoubleSide,
      }),
    ),
  );
  cincin.scale.setScalar(radius * 3.6);
  cincin.rotation.set(-1.32, 0.16, 0);

  // ----- puing: batu1 sampai batu5 -----
  const v = new THREE.Vector3();
  const buatPuing = (model, banyak) => {
    model.updateMatrixWorld(true);
    let asal;
    model.traverse((o) => {
      if (o.isMesh) asal ||= o;
    });
    // dipusatkan & disamakan ukurannya (jari-jari 1)
    const rapi = asal.geometry.clone().applyMatrix4(asal.matrixWorld);
    rapi.center();
    rapi.computeBoundingSphere();
    const r = 1 / rapi.boundingSphere.radius;
    rapi.scale(r, r, r);

    const geo = simpan(new THREE.InstancedBufferGeometry());
    geo.index = rapi.index;
    geo.setAttribute("position", rapi.attributes.position);
    geo.setAttribute("uv", rapi.attributes.uv);
    geo.instanceCount = banyak;
    const tuju = new Float32Array(banyak * 3);
    const poros = new Float32Array(banyak * 3);
    const data = new Float32Array(banyak * 4);
    for (let i = 0; i < banyak; i++) {
      v.randomDirection();
      v.x *= 0.6; // lebih banyak muncrat tegak lurus arah benturan
      tuju.set(v.normalize().toArray(), i * 3);
      poros.set(v.randomDirection().toArray(), i * 3);
      const besar = radius * (0.008 + Math.random() ** 6 * 0.1);
      data.set(
        [
          0.3 + Math.random() * 1.7,
          besar,
          (Math.random() - 0.5) * 9,
          Math.random() * 6.3,
        ],
        i * 4,
      );
    }
    geo.setAttribute("tuju", new THREE.InstancedBufferAttribute(tuju, 3));
    geo.setAttribute("poros", new THREE.InstancedBufferAttribute(poros, 3));
    geo.setAttribute("data", new THREE.InstancedBufferAttribute(data, 4));

    // lapisan akhir ga konversi warna, jadi tekstur dipakai apa adanya
    const peta = asal.material.map;
    peta.colorSpace = THREE.NoColorSpace;
    simpan(peta);
    simpan(asal.material);
    simpan(asal.geometry);
    pasang(
      new THREE.Mesh(
        geo,
        bahan({
          uniforms: { ...uniforms, peta: { value: peta } },
          vertexShader: BATU_VERT,
          fragmentShader: BATU_FRAG,
          side: THREE.DoubleSide,
        }),
      ),
    );
  };
  const pemuat = new GLTFLoader();
  MODEL.forEach((url) => {
    pemuat.load(url, ({ scene: model }) => {
      if (!selesai()) buatPuing(model, Math.floor(BATU / MODEL.length));
    });
  });

  // ----- percikan -----
  const pos = new Float32Array(PERCIKAN * 6);
  const arah = new Float32Array(PERCIKAN * 6);
  const info = new Float32Array(PERCIKAN * 4);
  for (let i = 0; i < PERCIKAN; i++) {
    v.randomDirection().toArray(arah, i * 6);
    v.toArray(arah, i * 6 + 3);
    const laju = 0.6 + Math.random() ** 2 * 3;
    info.set([laju, 0, laju, 1], i * 4);
  }
  const geoGaris = simpan(new THREE.BufferGeometry());
  geoGaris.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geoGaris.setAttribute("tuju", new THREE.BufferAttribute(arah, 3));
  geoGaris.setAttribute("data", new THREE.BufferAttribute(info, 2));
  const garis = pasang(
    new THREE.LineSegments(
      geoGaris,
      cahaya({ vertexShader: GARIS_VERT, fragmentShader: GARIS_FRAG }),
    ),
  );
  garis.layers.enable(1); // ikut berpendar

  const silau = pasang(
    new THREE.Mesh(
      simpan(new THREE.PlaneGeometry(2, 2)),
      cahaya({
        vertexShader: CINCIN_VERT,
        fragmentShader: SILAU_FRAG,
        depthTest: false,
      }),
    ),
  );
  silau.scale.setScalar(radius * 3);
  silau.renderOrder = 10;

  return {
    // boom: 0 = belum meledak, 1 = selesai
    perbarui(boom, camera) {
      grup.visible = boom > 0.001;
      ledak.value = boom;
      silau.quaternion.copy(camera.quaternion);
    },
  };
}
