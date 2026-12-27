// material PBR + hamburan atmosfer buat pulau besar (pengganti PULAU_FRAG & TANAMAN_FRAG)
import { NOISE, SINAR } from "./shader.js";
import { JUMLAH_LAMPU, BULAN, SOROT_KARYA } from "./konstanta.js";

// ===== ATUR DI SINI =====
const KABUT = "0.014"; // makin besar, makin berkabut di kejauhan
const PENDAR = "0.07"; // cahaya lentera yang tersebar di udara
const TONJOLAN = "0.4"; // kuat normal map tanah, 0 = rata

const UMUM = `
uniform vec4 lampuPos[${JUMLAH_LAMPU}];
uniform vec3 lampuWarna[${JUMLAH_LAMPU}];
const vec3 BULAN_ARAH = vec3(-0.398, 0.697, 0.597);

// kilap GGX (tanpa bagian menyebar)
float ggx(vec3 N, vec3 V, vec3 L, float kasar) {
  vec3 H = normalize(L + V);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.001);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = pow(kasar, 4.0);
  float D = a2 / pow(nh * nh * (a2 - 1.0) + 1.0, 2.0);
  float k = pow(kasar + 1.0, 2.0) / 8.0;
  float G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  float F = 0.04 + 0.96 * pow(1.0 - vh, 5.0);
  return min(D * G * F * 0.25, 0.8) * nl;
}

// kabut jarak + cahaya lentera yang terhambur di udara
vec3 atmosfer(vec3 c, vec3 posisi) {
  vec3 arah = posisi - cameraPosition;
  float jauh = length(arah);
  arah /= jauh;
  float kabut = 1.0 - exp(-max(jauh - 12.0, 0.0) * ${KABUT});
  float kenaBulan = pow(max(dot(arah, BULAN_ARAH), 0.0), 6.0);
  c = mix(c, vec3(0.010, 0.011, 0.028) + vec3(0.02, 0.035, 0.07) * kenaBulan, kabut);
  // lampu 0 ikut kamera, jadi dilewati
  for (int i = 1; i < ${JUMLAH_LAMPU}; i++) {
    vec3 q = cameraPosition - lampuPos[i].xyz;
    float b = dot(arah, q);
    float h = sqrt(max(dot(q, q) - b * b, 0.05));
    c += lampuWarna[i] * ((atan((jauh + b) / h) - atan(b / h)) / h) * ${PENDAR};
  }
  return c;
}`;

export const PULAU_FRAG = `
uniform float muncul, senja;
uniform vec3 dasar;
uniform vec3 karya[4];
varying vec3 vDunia;
${NOISE}
${SINAR}
${UMUM}
float relief(vec3 p) {
  return noise(p * 1.4) * 0.6 + noise(p * 4.5) * 0.28 + noise(p * 13.0) * 0.12;
}
void main() {
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) >= muncul) discard;
  vec3 V = cameraPosition - vDunia;
  float jarak = length(V);
  V /= jarak;
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  if (dot(N, V) < 0.0) N = -N;

  float h = relief(vDunia);
  vec2 e = vec2(0.04, 0.0);
  vec3 miring = (vec3(relief(vDunia + e.xyy), relief(vDunia + e.yxy), relief(vDunia + e.yyx)) - h) / e.x;
  miring -= N * dot(miring, N);
  N = normalize(N - miring * ${TONJOLAN} * (1.0 - smoothstep(15.0, 45.0, jarak)));

  float bercak = noise(vDunia * 0.3);
  vec3 albedo = dasar * mix(vec3(0.8, 0.85, 1.0), vec3(1.25, 1.05, 0.85), smoothstep(0.35, 0.7, bercak));
  albedo *= 0.35 + h * 1.4;
  float kasar = mix(0.5, 0.95, smoothstep(0.3, 0.7, h));

  float nb = max(dot(N, BULAN_ARAH), 0.0);
  vec3 warnaBulan = vec3(0.07, 0.11, 0.2) * ${BULAN.toFixed(2)};
  vec3 cahaya = vec3(0.012) + warnaBulan * nb;
  vec3 kilap = warnaBulan * ggx(N, V, BULAN_ARAH, kasar) * 2.0;
  for (int i = 0; i < 4; i++) {
    vec2 d = vDunia.xz - karya[i].xz;
    cahaya += vec3(1.0, 0.82, 0.6) * exp(-dot(d, d) / 11.0) * 0.85 * ${SOROT_KARYA.toFixed(2)};
  }
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - vDunia;
    float j = length(d);
    float w = lampuPos[i].w;
    vec3 terang = lampuWarna[i] * 5.0 / (1.0 + j * j / (0.2 * w * w));
    cahaya += terang * (max(dot(N, d / j), 0.0) * 0.8 + 0.2);
    kilap += terang * ggx(N, V, d / j, kasar);
  }
  cahaya += sinarTali(vDunia, N);
  vec3 c = atmosfer(albedo * cahaya + kilap, vDunia);
  gl_FragColor = vec4(mix(c, vec3(0.085, 0.006, 0.003), senja), 1.0);
}`;

export const TANAMAN_FRAG = `
uniform sampler2D peta;
uniform float batas, terang, senja;
varying vec2 vUv;
varying vec3 vDunia;
${SINAR}
${UMUM}
void main() {
  vec4 tekstur = texture2D(peta, vUv);
  if (tekstur.a < batas) discard;
  vec3 V = normalize(cameraPosition - vDunia);
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  if (dot(N, V) < 0.0) N = -N;
  float nb = max(dot(N, BULAN_ARAH), 0.0);
  vec3 warnaBulan = vec3(0.14, 0.22, 0.42) * ${BULAN.toFixed(2)};
  vec3 cahaya = vec3(0.025, 0.035, 0.07) + warnaBulan * nb;
  vec3 kilap = warnaBulan * ggx(N, V, BULAN_ARAH, 0.65) * 0.5;
  for (int i = 0; i < ${JUMLAH_LAMPU}; i++) {
    vec3 d = lampuPos[i].xyz - vDunia;
    float j = length(d);
    float w = lampuPos[i].w;
    vec3 L = d / j;
    vec3 t = lampuWarna[i] * 4.0 / (1.0 + j * j / (0.2 * w * w));
    // daun tipis: cahaya dari belakang ikut tembus
    float tembus = pow(max(dot(-V, L), 0.0), 3.0) * 0.6;
    cahaya += t * (max(dot(N, L), 0.0) * 0.6 + 0.4 + tembus);
    kilap += t * ggx(N, V, L, 0.65) * 0.35;
  }
  cahaya += sinarTali(vDunia, N) * 0.7;
  vec3 warna = mix(tekstur.rgb, vec3(dot(tekstur.rgb, vec3(0.3, 0.6, 0.1))), 0.65);
  vec3 c = atmosfer(warna * cahaya * terang + kilap, vDunia);
  gl_FragColor = vec4(mix(c, vec3(0.05, 0.003, 0.002), senja), 1.0);
}`;
