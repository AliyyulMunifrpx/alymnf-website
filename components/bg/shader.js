import {
  TINGGI_RUMPUT,
  TINGGI_LENTERA,
  JUMLAH_LAMPU,
  LEBAR_FOTO,
  TINGGI_FOTO,
  BLUR_KUAT,
  BLUR_MULAI,
  BLUR_PENUH,
  BLUR_PINGGIR,
  BLUR_PINGGIR_PENUH,
  TANAH,
  PENDAR_TALI,
  BULAN,
  SOROT_KARYA,
  TITIK_SINAR,
} from "./konstanta.js";

export const PAPAN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const PAPAN_FRAG = `
uniform float muncul;
uniform sampler2D gambar;
uniform vec2 potong;
varying vec2 vUv;
void main() {
  // memudar masuk dengan pola titik
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) >= muncul) discard;
  vec2 tepi = min(vUv, 1.0 - vUv) * vec2(${LEBAR_FOTO.toFixed(2)}, ${TINGGI_FOTO.toFixed(2)});
  float bingkai = 1.0 - step(0.035, min(tepi.x, tepi.y));
  // gambar dipotong tengah seperti object-cover
  vec3 warna = texture2D(gambar, (vUv - 0.5) * potong + 0.5).rgb;
  gl_FragColor = vec4(mix(warna, vec3(1.0, 0.9, 0.76), bingkai), 1.0);
}`;

export const KABUR_FRAG = `
uniform sampler2D gambar;
uniform vec2 arah;
varying vec2 vUv;
void main() {
  vec3 jumlah = vec3(0.0);
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float w = exp(-float(i * i) / 14.0);
    jumlah += texture2D(gambar, vUv + arah * float(i)).rgb * w;
    total += w;
  }
  gl_FragColor = vec4(jumlah / total, 1.0);
}`;

export const LAYAR_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const NOISE = `
float acak(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
`;

// ===== Pulau melayang =====
// jarak tiap piksel ke ruas tali terdekat -> cahaya merah
export const SINAR = `
uniform vec3 taliTitik[${TITIK_SINAR}];
uniform vec3 taliWarna;
vec3 sinarTali(vec3 posisi, vec3 N) {
  float dekat = 1e9;
  vec3 arah = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < ${TITIK_SINAR - 1}; i++) {
    vec3 ab = taliTitik[i + 1] - taliTitik[i];
    vec3 ap = posisi - taliTitik[i];
    float h = clamp(dot(ap, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0);
    vec3 d = ab * h - ap;
    float j = dot(d, d);
    if (j < dekat) { dekat = j; arah = d; }
  }
  float kena = max(dot(N, arah / max(sqrt(dekat), 0.001)), 0.0) * 0.7 + 0.3;
  return taliWarna * kena * 4.0 / (1.0 + dekat / 12.0);
}
`;

export const PULAU_VERT = `
varying vec3 vDunia;
void main() {
  vec4 dunia = modelMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

export const PULAU_FRAG = `
uniform float muncul, senja;
uniform vec3 dasar;
uniform vec3 karya[4];
uniform vec4 lampuPos[${JUMLAH_LAMPU}];
uniform vec3 lampuWarna[${JUMLAH_LAMPU}];
varying vec3 vDunia;
${NOISE}
${SINAR}
void main() {
  // memudar masuk dengan pola titik
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) >= muncul) discard;
  // normal per segitiga, jadi kelihatan bersudut seperti batu
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  float n = noise(vDunia * 0.6) * 0.65 + noise(vDunia * 2.3) * 0.35;
  vec3 batu = dasar * (0.45 + n * 1.1);
  float bulan = max(dot(N, normalize(vec3(-0.4, 0.7, 0.6))), 0.0);
  vec3 cahaya = vec3(0.012) + vec3(0.07, 0.11, 0.2) * bulan * ${BULAN.toFixed(2)};
  for (int i = 0; i < 4; i++) {
    vec2 d = vDunia.xz - karya[i].xz;
    cahaya += vec3(1.0, 0.82, 0.6) * exp(-dot(d, d) / 11.0) * 0.85 * ${SOROT_KARYA.toFixed(2)};
  }
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - vDunia;
    float jarak = length(d);
    float kena = max(dot(N, d / jarak), 0.0) * 0.8 + 0.2;
    float w = lampuPos[i].w;
    cahaya += lampuWarna[i] * kena * 5.0 / (1.0 + jarak * jarak / (0.2 * w * w));
  }
  cahaya += sinarTali(vDunia, N);
  gl_FragColor = vec4(mix(batu * cahaya, vec3(0.085, 0.006, 0.003), senja), 1.0);
}`;

// ===== Pohon & rumput: tekstur asli, disinari bulan + lentera =====
export const TANAMAN_VERT = `
uniform float waktu, goyang;
varying vec2 vUv;
varying vec3 vDunia;
void main() {
  vUv = uv;
  vec4 lokal = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  lokal = instanceMatrix * lokal;
  #endif
  vec4 dunia = modelMatrix * lokal;
  // makin ke ujung makin goyang, akarnya diam
  float alas = dunia.z > 40.0 ? 9.0 : (dunia.z < -200.0 ? -21.0 : ${TANAH.toFixed(1)}); // 9 = pulau pembuka
  float ujung = pow(clamp((dunia.y - alas) / ${TINGGI_RUMPUT.toFixed(2)}, 0.0, 1.5), 2.0);
  float fase = waktu * 1.7 + dunia.x * 0.5 + dunia.z * 0.35;
  dunia.x += (sin(fase) + 0.35 * sin(fase * 2.3)) * ujung * goyang;
  dunia.z += cos(fase * 0.8) * ujung * goyang * 0.6;
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

export const TANAMAN_FRAG = `
uniform sampler2D peta;
uniform float batas, terang, senja;
uniform vec4 lampuPos[${JUMLAH_LAMPU}];
uniform vec3 lampuWarna[${JUMLAH_LAMPU}];
varying vec2 vUv;
varying vec3 vDunia;
${SINAR}
void main() {
  vec4 tekstur = texture2D(peta, vUv);
  if (tekstur.a < batas) discard; // bagian tembus pandang pada daun & rumput
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  float bulan = max(dot(N, normalize(vec3(-0.4, 0.7, 0.6))), 0.0);
  vec3 cahaya = vec3(0.025, 0.035, 0.07) + vec3(0.14, 0.22, 0.42) * bulan * ${BULAN.toFixed(2)};
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - vDunia;
    float jarak = length(d);
    float w = lampuPos[i].w;
    float kena = max(dot(N, d / jarak), 0.0) * 0.6 + 0.4;
    cahaya += lampuWarna[i] * kena * 4.0 / (1.0 + jarak * jarak / (0.2 * w * w));
  }
  cahaya += sinarTali(vDunia, N) * 0.7;
  // warna asli diredam, biar ga oranye menyala
  vec3 warna = mix(tekstur.rgb, vec3(dot(tekstur.rgb, vec3(0.3, 0.6, 0.1))), 0.65);
  gl_FragColor = vec4(mix(warna * cahaya * terang, vec3(0.05, 0.003, 0.002), senja), 1.0);
}`;

// ===== Lentera: tekstur asli + cahaya dari api di dalamnya =====
export const LENTERA_VERT = `
varying vec2 vUv;
varying vec3 vDunia, vN;
void main() {
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 dunia = modelMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

export const LENTERA_FRAG = `
uniform sampler2D peta;
uniform vec3 nyala;
uniform float kaca; // 1 = bagian kaca
varying vec2 vUv;
varying vec3 vDunia, vN;
void main() {
  vec3 tekstur = texture2D(peta, vUv).rgb;
  // tinggi dari dasar lentera, api ada di sekitar tengah kaca
  float h = (vDunia.y - (${TANAH.toFixed(1)} + 0.05)) / ${TINGGI_LENTERA.toFixed(2)};
  float api = exp(-pow((h - 0.52) / 0.3, 2.0));
  if (kaca > 0.5) {
    gl_FragColor = vec4(nyala * (0.4 + api * 0.75) + tekstur * 0.12, 0.35 + api * 0.45);
    return;
  }
  float atas = max(dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.5))), 0.0);
  vec3 cahaya = vec3(0.3) + atas * 0.5 + nyala * api * 1.3;
  gl_FragColor = vec4(tekstur * cahaya, 1.0);
}`;

// ===== Asteroid: disinari matahari jauh + lampu di sekitarnya =====
export const BATU_VERT = `
varying vec3 vDunia;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 dunia = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

export const BATU_FRAG = `
uniform vec4 lampuPos[${JUMLAH_LAMPU}];
uniform vec3 lampuWarna[${JUMLAH_LAMPU}];
uniform sampler2D peta;
varying vec3 vDunia;
varying vec2 vUv;
${SINAR}
void main() {
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  vec3 batu = texture2D(peta, vUv).rgb * 1.35;
  float matahari = max(dot(N, normalize(vec3(-0.7, 0.5, 0.4))), 0.0);
  vec3 cahaya = vec3(0.08) + vec3(1.0, 0.85, 0.7) * matahari * 1.5;
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - vDunia;
    float jarak = length(d);
    float w = lampuPos[i].w;
    cahaya += lampuWarna[i] * max(dot(N, d / jarak), 0.0) * 3.0 / (1.0 + jarak * jarak / (w * w));
  }
  cahaya += sinarTali(vDunia, N);
  // yang jauh tenggelam ke gelap
  float pudar = 1.0 - smoothstep(60.0, 140.0, distance(vDunia, cameraPosition));
  gl_FragColor = vec4(batu * cahaya * pudar, 1.0);
}`;

// ===== Langit: kabut merah di segala arah =====
export const LANGIT_VERT = `
varying vec3 vArah;
void main() {
  vArah = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const LANGIT_FRAG = `
uniform vec4 lampuPos[${JUMLAH_LAMPU}]; // xyz = posisi, w = jangkauan
uniform vec3 lampuWarna[${JUMLAH_LAMPU}]; // hitam = lampu mati
varying vec3 vArah;
${NOISE}void main() {
  vec3 arah = normalize(vArah);
  vec3 p = arah * 2.5;
  float n = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { n += a * noise(p); p *= 2.1; a *= 0.5; }
  float kabut = 0.12 + smoothstep(0.34, 0.75, n); // cahaya cuma kelihatan di kabut
  vec3 warna = vec3(0.003, 0.002, 0.005);
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - cameraPosition;
    float jarak = max(length(d), 0.001);
    float hadap = dot(arah, d / jarak) * 0.5 + 0.5; // 1 = lihat ke arah lampu
    float dekat = 1.0 / (1.0 + pow(jarak / lampuPos[i].w, 2.0));
    warna += lampuWarna[i] * dekat * (pow(hadap, 8.0) * kabut + pow(hadap, 300.0) * 0.25);
  }
  gl_FragColor = vec4(warna, 1.0);
}`;

// ===== Bintang: ngambang di tempat, kamera yang lewat =====
export const DEBU_VERT = `
#define JAUH 130.0
#define NAIK 0.9      // kecepatan naik, 0 = diam
#define BELOK 0.6     // lebar belokan kiri-kanan
#define KEDIP 1.0     // kecepatan kelap-kelip
#define REDUP_MIN 0.0 // terang saat "mati", 0 = hilang total
attribute float ukuran, fase;
uniform float waktu, dpr, maju;
varying float vBesar, vAlpha, vKotak, vMerah;

float acak1(float n) { return fract(sin(n) * 43758.5453); }
// naik-turun acak yang halus, tidak berulang teratur
float riak(float x) {
  float i = floor(x), f = fract(x);
  return mix(acak1(i), acak1(i + 1.0), f * f * (3.0 - 2.0 * f));
}

void main() {
  float jarak = mod(position.z - maju, JAUH);
  float beda = acak1(fase); // watak tiap bintang, 0..1

  // naik terus, sampai atas muncul lagi dari bawah
  float y = mod(position.y + waktu * NAIK * (0.4 + beda) + 50.0, 100.0) - 50.0;
  // belok-belok tipis, dua gelombang biar ga teratur
  float x = position.x
    + sin(waktu * (0.3 + beda * 0.5) + fase) * BELOK
    + sin(waktu * (0.9 + beda) + fase * 2.7) * BELOK * 0.4;
  gl_Position = projectionMatrix * vec4(x, y, -jarak, 1.0);

  vBesar = step(12.0, ukuran);
  vKotak = step(0.6, fract(fase * 0.37));
  vMerah = fract(fase * 0.73);
  float px = ukuran * dpr * (14.0 / jarak);
  gl_PointSize = mix(min(px * 2.0, 30.0 * dpr), clamp(px * 1.8, 16.0 * dpr, 70.0 * dpr), vBesar);

  // kelap-kelip: lama nyala & matinya acak
  float t = waktu * KEDIP;
  float v = riak(t * (0.5 + beda * 1.5) + fase * 17.0) * 0.65
          + riak(t * (3.0 + beda * 5.0) + fase * 53.0) * 0.35;
  float kedip = mix(REDUP_MIN, 1.0, smoothstep(0.38, 0.56, v));

  // pudar di tepi atas-bawah & terlalu dekat/jauh, biar ga muncul tiba-tiba
  float tepi = 1.0 - smoothstep(40.0, 50.0, abs(y));
  vAlpha = kedip * tepi * smoothstep(1.0, 6.0, jarak) * (1.0 - smoothstep(60.0, 130.0, jarak));
}`;
export const DEBU_FRAG = `
varying float vBesar, vAlpha, vKotak, vMerah;
uniform float ganti, redup;

// bulatan lembut berbintik
float bokeh(vec2 p) {
  float bulat = 1.0 - smoothstep(0.15, 0.95, length(p));
  float bintik = sin(p.x * 14.0) * sin(p.y * 14.0); // pola titik halus
  return bulat * (0.75 + 0.35 * bintik);
}

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;

  if (vBesar < 0.5) discard; // bintang kecil dihilangkan

  // tiap warna digeser sedikit, jadi ada pinggiran pelangi
  vec2 geser = vec2(0.07, 0.0);
  vec3 a = vec3(bokeh(p - geser), bokeh(p), bokeh(p + geser));
  vec3 warna = mix(vec3(0.95, 0.96, 1.0), vec3(0.65, 0.85, 1.0), vMerah); // putih - kebiruan
  gl_FragColor = vec4(warna * a, 0.8 * vAlpha * redup);
}`;
// ===== Rel: inti terang + selubung pendar =====
export const REL_VERT = `
varying vec3 vNormal, vView;
varying float vJarak, vAlur;
void main() {
  vAlur = uv.x; // 0 = awal rel, 1 = ujung rel
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  vJarak = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

export const REL_FRAG = `
uniform vec3 warna;
uniform float kuat, lembut, waktu, panjang;
varying vec3 vNormal, vView;
varying float vJarak, vAlur;
const float SELA = 18.0; // jarak antar aliran
const float LAJU = 14.0; // kecepatan aliran
void main() {
  float hadap = abs(dot(normalize(vNormal), normalize(vView)));
  float a = mix(1.0, pow(hadap, 2.0), lembut); // pendar: pinggirnya memudar

  float f = fract((vAlur * panjang - waktu * LAJU) / SELA);
  float alir = pow(f, 4.0) * (1.0 - smoothstep(0.92, 1.0, f)); // kepala terang, ekor memudar

  vec3 c = mix(warna, vec3(1.0, 0.7, 0.6), pow(hadap, 4.0) * 0.6);
  c += vec3(1.0, 0.18, 0.1) * alir * 1.2;
  a *= kuat * (0.55 + alir * 1.6);
  gl_FragColor = vec4(c, a * (1.0 - smoothstep(50.0, 120.0, vJarak)));
}`;

// ===== Planet: permukaan dari noise, pecah per segitiga =====
export const PLANET_VERT = `
attribute vec3 pusat; // titik tengah tiap segitiga
uniform float pecah, radius;
uniform vec3 lawan; // arah ke planet lain
varying vec3 vArah, vView, vN;
varying float vPanas;
float acak1(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(position);
  vec3 nc = normalize(pusat);
  float r = acak1(nc);
  // sisi yang kena benturan pecah duluan
  float k = max(pecah * 1.6 - (1.0 - dot(nc, lawan)) * 0.35, 0.0);
  vec3 pos = position + (pusat - position) * min(k * 2.0, 0.85);
  pos += (nc * (0.3 + r) - lawan * 0.25) * k * radius * 1.3;
  vArah = n;
  vN = normalize(normalMatrix * n);
  vPanas = k;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

export const PLANET_FRAG = `
uniform vec3 batu, tepi, lawan;
uniform float muncul, panas, putar, pecah;
varying vec3 vArah, vView, vN;
varying float vPanas;
${NOISE}
void main() {
  float c = cos(putar), s = sin(putar);
  vec3 q = vec3(c * vArah.x + s * vArah.z, vArah.y, c * vArah.z - s * vArah.x);
  float n = 0.0, a = 0.5;
  vec3 p = q * 3.0;
  for (int i = 0; i < 6; i++) { n += a * noise(p); p *= 2.1; a *= 0.5; }
  vec3 N = normalize(vN), V = normalize(vView);
  float menghadap = dot(vArah, lawan); // 1 = persis menghadap planet lain

  vec3 warna = batu * smoothstep(0.3, 0.75, n) * 1.6;
  // cahaya keras dari samping: separuh gelap, sinematik
  float cahaya = max(dot(N, normalize(vec3(-0.7, 0.45, 0.35))), 0.0);
  warna *= 0.04 + cahaya * 1.3;
  warna += batu * max(menghadap, 0.0) * panas * 0.5; // pantulan dari planet lain
  warna += tepi * pow(1.0 - max(dot(N, V), 0.0), 3.5) * 1.1;

  // retakan lava, menjalar dari sisi yang berhadapan
  float urat = abs(noise(q * 5.0 + noise(q * 9.0) * 0.8) - 0.5);
  float jangkau = smoothstep(1.0 - panas * 2.0, 1.0, menghadap);
  float halus = abs(noise(q * 14.0 + noise(q * 23.0)) - 0.5);
  float bara = smoothstep(0.35, 0.7, noise(q * 4.0)); // retakan tidak menyala rata
  float retak = (1.0 - smoothstep(0.0, 0.022, urat)) * (0.15 + bara);
  retak += (1.0 - smoothstep(0.0, 0.03, halus)) * bara * 0.45;
  retak *= jangkau;
  warna += vec3(1.0, 0.32, 0.05) * retak * 2.5;
  warna += vec3(1.0, 0.45, 0.12) * min(vPanas, 1.0) * (0.4 + n);
  warna *= 1.0 - 0.6 * smoothstep(0.3, 1.0, pecah); // puing mendingin
  gl_FragColor = vec4(mix(vec3(0.02, 0.002, 0.008), warna, muncul), 1.0);
}`;

export const AURA_FRAG = `
uniform vec3 warna;
uniform float kuat, lembut;
varying vec3 vNormal, vView;
varying float vJarak;
void main() {
  float h = max(-dot(normalize(vNormal), normalize(vView)), 0.0);
  gl_FragColor = vec4(warna, pow(h, lembut) * kuat);
}`;

// ===== Ledakan: serpihan bara + gelombang kejut =====
export const BARA_VERT = `
attribute vec3 laju;
uniform float ledak, dpr, waktu;
varying float vUmur;
void main() {
  float l = 1.0 - exp(-ledak * 3.0); // meledak kencang lalu melambat
  vec3 p = position + laju * (l * 90.0 + ledak * 12.0);
  p.y += sin(waktu * 0.6 + laju.x * 30.0) * ledak;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vUmur = fract(length(laju) * 7.31);
  gl_PointSize = min((2.0 + vUmur * 5.0) * dpr * (90.0 / -mv.z), 24.0 * dpr);
}`;

export const BARA_FRAG = `
uniform float ledak;
varying float vUmur;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 warna = mix(vec3(1.0, 0.85, 0.5), vec3(0.9, 0.12, 0.03), clamp(ledak * 1.5 + vUmur * 0.5, 0.0, 1.0));
  float sisa = 1.0 - smoothstep(0.35, 0.85, ledak); // bara memudar sampai habis
  gl_FragColor = vec4(warna, (1.0 - smoothstep(0.2, 1.0, d)) * step(0.001, ledak) * sisa);
}`;

export const UV_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const GELOMBANG_FRAG = `
uniform float ledak;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float jari = 1.0 - exp(-ledak * 3.5);
  float cincin = exp(-pow((r - jari) * 28.0, 2.0)) + 0.25 * exp(-pow((r - jari) * 6.0, 2.0));
  float inti = exp(-r * r * 60.0) * exp(-ledak * 2.0) * (1.0 - ledak);
  vec3 warna = vec3(1.0, 0.45, 0.18) * cincin * (1.0 - ledak) + vec3(1.0, 0.85, 0.65) * inti;
  gl_FragColor = vec4(warna * step(0.001, ledak), 1.0);
}`;

// ===== Lapisan akhir: distorsi kursor, aberasi warna, vignette, grain =====
export const AKHIR_FRAG = `
uniform sampler2D layar;
uniform sampler2D pendarDekat, pendarJauh;
uniform float waktu, rasio, kilat, pendar;
uniform vec4 jejak[24]; // xy = posisi, zw = dorongan
uniform sampler2D kedalaman;
uniform float dekat, jauh, fokusJarak, blur;
uniform vec2 lirik; // posisi kursor yang sudah dihaluskan
uniform float maju; // jarak scroll
uniform float portal;

varying vec2 vUv;
${NOISE}
// awan nebula: gumpalan besar yang lembut
float awan(vec2 p, float z) {
  vec3 q = vec3(p, z);
  q.xy += (vec2(noise(q), noise(q + vec3(5.2, 1.3, 2.8))) - 0.5) * 1.8;
  float n = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { n += a * noise(q); q *= 2.2; a *= 0.5; }
  return smoothstep(0.38, 0.82, n);
}


// 0 = tajam, 1 = blur penuh
float kabur(vec2 uv) {

  float z = texture2D(kedalaman, uv).x * 2.0 - 1.0;
  float d = 2.0 * dekat * jauh / (jauh + dekat - z * (jauh - dekat));
  float belakang = smoothstep(fokusJarak + ${BLUR_MULAI.toFixed(1)}, fokusJarak + ${(BLUR_MULAI + BLUR_PENUH).toFixed(1)}, d);
  // blur sekeliling layar selalu aktif, blur kejauhan cuma di porto
  float pinggir = smoothstep(${BLUR_PINGGIR.toFixed(2)}, ${BLUR_PINGGIR_PENUH.toFixed(2)}, length(uv - 0.5));
  return max(belakang * blur, pinggir);
}

void main() {
  vec2 dorong = vec2(0.0);
  for (int i = 0; i < 24; i++) {
    vec2 d = (vUv - jejak[i].xy) * vec2(rasio, 1.0);
    dorong += jejak[i].zw * exp(-dot(d, d) * 220.0);
  }
  vec2 uv = vUv - dorong;
   vec2 dariTengah = (vUv - 0.5) * vec2(rasio, 1.0);
  float r = length(dariTengah);
  float gel = sin(r * 22.0 - waktu * 8.0 - portal * 30.0); // riak lebih lebar
  vec2 keluar = dariTengah / max(r, 0.001) / vec2(rasio, 1.0);
  uv += keluar * gel * 0.07 * portal;

  vec2 pisah = dorong * 0.18 + (vUv - 0.5) * 0.002;
  vec3 warna = vec3(
    texture2D(layar, uv + pisah).r,
    texture2D(layar, uv).g,
    texture2D(layar, uv - pisah).b
  );
  float k = kabur(uv);
  if (k > 0.02) {
    vec3 jumlah = warna;
    float bobot = 1.0;
    for (int i = 1; i < 40; i++) {
      // titik sampel disebar berbentuk spiral
      float r = sqrt(float(i) / 40.0) * k * ${BLUR_KUAT.toFixed(4)};
      float sudut = float(i) * 2.39996;
      vec2 titik = uv + vec2(cos(sudut) / rasio, sin(sudut)) * r;
      // foto yang tajam tidak ikut "bocor" ke latar
      float w = kabur(titik) + 0.001;
      jumlah += texture2D(layar, titik).rgb * w;
      bobot += w;
    }
    warna = jumlah / bobot;
  }
  // pendar tali: lingkar terang di dekat + kabut merah lebar
  warna += (texture2D(pendarDekat, uv).rgb * 1.4 + texture2D(pendarJauh, uv).rgb * 2.4) * ${PENDAR_TALI.toFixed(2)} * pendar;
  warna *= 1.0 - min(length(dorong) * 5.0, 0.6); // bekas gelap di belakang kursor
  warna *= 1.0 - 0.6 * smoothstep(0.3, 0.85, length(vUv - 0.5));
  // latar luar angkasa: nebula samar di pinggir, tengah dibiarkan bersih
  vec2 aduk = vec2(0.0);
  for (int i = 0; i < 24; i++) {
    vec2 d = (vUv - jejak[i].xy) * vec2(rasio, 1.0);
    aduk += jejak[i].zw * exp(-dot(d, d) * 30.0);
  }
  vec2 p = (vUv - 0.5) * vec2(rasio, 1.0);
  float biru = awan(p * 1.7 + lirik * 0.08 + vec2(3.0, maju * 0.002) - aduk * 0.5, waktu * 0.025);
  float merah = awan(p * 2.4 + lirik * 0.2 + vec2(17.0, maju * 0.005) - aduk, waktu * 0.035);
  float tepi = smoothstep(0.1, 0.7, length(vUv - 0.5)); // 0 = tengah, 1 = pinggir
  float gelap = 1.0 - smoothstep(0.05, 0.35, dot(warna, vec3(0.33)));
  float latar = step(0.99999, texture2D(kedalaman, uv).x); // 1 = kosong, 0 = ada objek
  vec3 nebula = vec3(0.05, 0.075, 0.15) * biru + vec3(0.09, 0.018, 0.035) * merah * merah;
  warna += nebula * gelap * latar * (0.25 + 0.75 * tepi);

  float butir = fract(sin(dot(gl_FragCoord.xy + fract(waktu) * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
  warna += (butir - 0.5) * 0.02;
    warna = mix(warna, vec3(1.0, 0.94, 0.86), kilat);
      // cincin hitam ikut gelombang, makin lama makin tebal sampai layar penuh
  warna *= 1.0 - smoothstep(0.5, 0.95, portal); // fade ke hitam
  gl_FragColor = vec4(warna, 1.0);
}`;
