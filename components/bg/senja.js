// langit, tanah PBR, dan silau buat pulau pembuka

// ===== ATUR DI SINI =====
const TERANG_LANGIT = "8.0";
const KABUT = "0.020"; // makin besar, makin berkabut
const SILAU = "0.55"; // 0 = tanpa silau, 1 = kuat

// hamburan atmosfer: Rayleigh (udara) + Mie (debu sekitar matahari)
export const LANGIT = `
uniform vec3 matahari;
uniform float surya;
uniform float malam;
vec3 warnaLangit(vec3 a) {
  float y = max(a.y + malam * 0.42, 0.0);
  float c = dot(a, matahari);
  vec3 betaR = vec3(0.058, 0.135, 0.331);
  float betaM = 0.02;
  float tebal = 1.0 / (y + 0.12); // makin dekat cakrawala, udaranya makin tebal
  // matahari rendah: biru & hijau habis di jalan, sisanya merah
  vec3 sinar = exp(-betaR * 26.0) * ${TERANG_LANGIT};
  float faseR = 0.75 * (1.0 + c * c);
  vec3 sebar = betaR / (betaR + betaM) * (1.0 - exp(-(betaR + betaM) * tebal));
  vec3 warna = sinar * sebar * faseR + vec3(0.012, 0.001, 0.005);
  float g = 0.76;
  float faseM = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  warna += vec3(1.0, 0.42, 0.12) * faseM * 0.011 * (0.3 + min(tebal, 8.0) / 8.0);
  warna += vec3(1.0, 0.66, 0.3) * smoothstep(0.99925, 0.99965, c) * smoothstep(-0.004, 0.004, a.y);
  return warna * (1.0 - smoothstep(0.4, 1.0, malam));
}`;

// tanah & batu: albedo, roughness, dan tonjolan dibuat dari noise (GGX)
export const batuFrag = (NOISE, Z) => `
varying vec3 vDunia;
${NOISE}
${LANGIT}
float relief(vec3 p) {
  return noise(p * 1.6) * 0.6 + noise(p * 5.0) * 0.3 + noise(p * 14.0) * 0.1;
}
void main() {
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  vec3 V = cameraPosition - vDunia;
  float jarak = length(V);
  V /= jarak;
  if (dot(N, V) < 0.0) N = -N;

  // normal map dari selisih ketinggian, dikurangi di kejauhan biar ga berkedip
  float h = relief(vDunia);
  vec2 e = vec2(0.04, 0.0);
  vec3 miring = vec3(relief(vDunia + e.xyy), relief(vDunia + e.yxy), relief(vDunia + e.yyx)) - h;
  miring /= e.x;
  miring -= N * dot(miring, N);
  N = normalize(N - miring * 0.45 * (1.0 - smoothstep(15.0, 45.0, jarak)));

  float bercak = noise(vDunia * 0.35);
  vec3 albedo = mix(vec3(0.09, 0.045, 0.032), vec3(0.19, 0.12, 0.09), smoothstep(0.35, 0.7, bercak));
  albedo *= 0.55 + h * 0.9;
  float kasar = mix(0.72, 0.98, smoothstep(0.3, 0.75, h));

  vec3 L = normalize(matahari + vec3(0.0, 0.25, 0.0));
  vec3 H = normalize(L + V);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.001);
  float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  float a2 = pow(kasar, 4.0);
  float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  float k = pow(kasar + 1.0, 2.0) / 8.0;
  float G = (nl / (nl * (1.0 - k) + k)) * (nv / (nv * (1.0 - k) + k));
  float F = 0.04 + 0.96 * pow(1.0 - vh, 5.0);
  float kilap = D * G * F / max(4.0 * nl * nv, 0.001);

  vec3 matahariWarna = vec3(1.0, 0.36, 0.1) * 3.2;
  vec3 c = (albedo * (1.0 - F) + min(kilap, 0.6)) * matahariWarna * nl;
  // cahaya dari langit & isian lembut dari depan
  c += albedo * (warnaLangit(vec3(0.0, 0.6, 0.8)) * 2.0 + vec3(0.16, 0.11, 0.13)) * (0.5 + 0.5 * N.y);
  c += albedo * vec3(0.5, 0.4, 0.4) * max(dot(N, normalize(vec3(0.2, 1.0, 0.45))), 0.0);
  // genangan hangat di bawah bingkai
  vec2 d = vDunia.xz - vec2(0.0, ${Z.toFixed(1)});
  c += albedo * vec3(3.5, 1.1, 0.25) * exp(-dot(d, d) / 45.0);

  // perspektif udara: yang jauh melebur ke warna langit
  vec3 kabut = warnaLangit(normalize(vec3(-V.x, 0.02, -V.z))) * 0.7;
  c = mix(c, kabut, (1.0 - exp(-max(jarak - 14.0, 0.0) * ${KABUT})) * 0.95);
  gl_FragColor = vec4(c * (1.0 - 0.85 * malam), 1.0);
}`;

// silau lensa versi kalem
export const LENSA_FRAG = `
uniform float surya;
varying vec2 vLayar, vSurya;
varying float vRasio, vAda;
void main() {
  vec2 skala = vec2(vRasio, 1.0);
  vec2 p = (vLayar - vSurya) * skala;
  vec3 c = vec3(1.0, 0.58, 0.25) * exp(-length(p) * 9.0) * 0.35;
  c += vec3(1.0, 0.45, 0.2) * exp(-abs(p.y) * 80.0) * exp(-abs(p.x) * 2.5) * 0.18;
  float d = length(vLayar * skala + vSurya * skala * 0.7);
  c += vec3(0.35, 0.55, 1.0) * smoothstep(0.1, 0.07, d) * 0.025;
  float kuat = surya * vAda * (1.0 - smoothstep(0.9, 1.5, length(vSurya)));
  gl_FragColor = vec4(c * kuat * ${SILAU}, 1.0);
}`;
