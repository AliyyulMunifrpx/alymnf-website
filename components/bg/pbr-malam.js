// material PBR + hamburan atmosfer buat pulau kecil

// ===== ATUR DI SINI =====
const KABUT = "0.016"; // makin besar, makin berkabut di kejauhan
const PENDAR = "1.0"; // cahaya lampu yang tersebar di udara
const TONJOLAN = "0.35"; // kuat normal map, 0 = rata

export const fragPbr = ({ radius, redup, sorot, ungu }) => `
uniform sampler2D peta;
uniform vec3 ungu, lampu1, lampu2, sorot;
uniform float dasar, pancar, batas, warnai, polos;
uniform float gerbang, tengah;
uniform float asli; // 1 = tampilan lama, tanpa PBR & kabut
varying vec2 vUv;
varying vec3 vDunia;

float acakP(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noiseP(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(acakP(i), acakP(i + vec3(1,0,0)), f.x), mix(acakP(i + vec3(0,1,0)), acakP(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(acakP(i + vec3(0,0,1)), acakP(i + vec3(1,0,1)), f.x), mix(acakP(i + vec3(0,1,1)), acakP(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float relief(vec3 p) { return noiseP(p * 2.2) * 0.65 + noiseP(p * 7.0) * 0.35; }

// kilap GGX + pantulan menyebar, dikali terang lampunya
vec3 pbr(vec3 N, vec3 V, vec3 L, vec3 albedo, float kasar) {
  vec3 H = normalize(L + V);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.001);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = pow(kasar, 4.0);
  float D = a2 / pow(nh * nh * (a2 - 1.0) + 1.0, 2.0);
  float k = pow(kasar + 1.0, 2.0) / 8.0;
  float G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  float F = 0.04 + 0.96 * pow(1.0 - vh, 5.0);
  return (albedo * (1.0 - F) + min(D * G * F * 0.25, 0.8)) * nl;
}

// cahaya yang terhambur di udara sepanjang pandangan ke arah lampu
float hambur(vec3 arah, float jauh, vec3 lampu) {
  vec3 q = cameraPosition - lampu;
  float b = dot(arah, q);
  float h = sqrt(max(dot(q, q) - b * b, 0.01));
  return (atan((jauh + b) / h) - atan(b / h)) / h;
}

void main() {
  if (abs(vDunia.x - tengah) < gerbang) discard;
  vec4 tekstur = texture2D(peta, vUv);
  if (tekstur.a < batas) discard;
  if (polos > 0.5) { // foto: warna asli, ga kena kabut
    gl_FragColor = vec4(tekstur.rgb * 1.08, 1.0);
    return;
  }
  if (asli > 0.5) { // frame: sama persis seperti sebelumnya
    vec3 n = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
    vec2 j = vDunia.xz - sorot.xz;
    float kena = exp(-dot(j, j) / ${radius});
    float atas = max(dot(n, normalize(sorot - vDunia)), 0.0);
    vec3 cahaya = vec3(1.0, 0.93, 0.82) * (${redup} + kena * (0.3 + atas) * ${sorot});
    vec3 a1 = lampu1 - vDunia, a2 = lampu2 - vDunia;
    cahaya += ungu * (max(dot(n, normalize(a1)), 0.0) * 130.0 / (130.0 + dot(a1, a1))
                    + max(dot(n, normalize(a2)), 0.0) * 130.0 / (130.0 + dot(a2, a2))) * ${ungu};
    gl_FragColor = vec4(tekstur.rgb * cahaya * dasar * warnai + ungu * pancar, 1.0);
    return;
  }
  vec3 V = cameraPosition - vDunia;
  float jarak = length(V);
  V /= jarak;
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  if (dot(N, V) < 0.0) N = -N;
  float h = relief(vDunia);
  float rumput = step(1.5, warnai);
  // normal map: ga dipakai di rumput, memudar di kejauhan
  vec2 e = vec2(0.03, 0.0);
  vec3 miring = (vec3(relief(vDunia + e.xyy), relief(vDunia + e.yxy), relief(vDunia + e.yyx)) - h) / e.x;
  miring -= N * dot(miring, N);
  N = normalize(N - miring * ${TONJOLAN} * (1.0 - rumput) * (1.0 - smoothstep(14.0, 40.0, jarak)));

  vec3 albedo = tekstur.rgb * (0.75 + h * 0.5) * dasar * warnai;
  float terang = dot(tekstur.rgb, vec3(0.3, 0.6, 0.1));
  float kasar = mix(clamp(0.95 - terang * 0.5 - h * 0.15, 0.45, 0.95), 0.95, rumput);

  vec2 d = vDunia.xz - sorot.xz;
  float kolam = exp(-dot(d, d) / ${radius});
  vec3 c = albedo * ${redup};
  c += pbr(N, V, normalize(sorot - vDunia), albedo, kasar) * vec3(1.0, 0.93, 0.82) * kolam * ${sorot} * 0.8;
  c += albedo * vec3(1.0, 0.93, 0.82) * kolam * 0.18 * ${sorot};
  vec3 l1 = lampu1 - vDunia, l2 = lampu2 - vDunia;
  c += (pbr(N, V, normalize(l1), albedo, kasar) * 130.0 / (130.0 + dot(l1, l1))
      + pbr(N, V, normalize(l2), albedo, kasar) * 130.0 / (130.0 + dot(l2, l2))) * ungu * ${ungu} * 1.4;
  c += ungu * pancar;

  // atmosfer: warna jauh meredup ke kabut keunguan
  float kabut = 1.0 - exp(-max(jarak - 10.0, 0.0) * ${KABUT});
  c = mix(c, vec3(0.018, 0.008, 0.035), kabut);
  // lampu berpendar di udara
  vec3 arah = -V;
  c += (ungu * (hambur(arah, jarak, lampu1) + hambur(arah, jarak, lampu2)) * 0.09
      + vec3(1.0, 0.9, 0.78) * hambur(arah, jarak, sorot) * 0.035) * ${PENDAR};
  gl_FragColor = vec4(c, 1.0);
}`;
