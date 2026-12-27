import * as THREE from "three";

// kristalnya sendiri yang menyala. Pendarnya datang dari bloom atas piksel
// kristal ini, jadi tidak ada titik cahaya terpisah yang bisa meleset.
export function bahanKristal({ bahan, peta, waktu }) {
  return bahan({
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vN, vDunia, vLokal;
      void main() {
        vUv = uv;
        vLokal = position;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 d = modelMatrix * vec4(position, 1.0);
        vDunia = d.xyz;
        gl_Position = projectionMatrix * viewMatrix * d;
      }`,
    fragmentShader: `
      uniform sampler2D peta;
      uniform float waktu;
      varying vec2 vUv;
      varying vec3 vN, vDunia, vLokal;
      void main() {
        float urat = dot(texture2D(peta, vUv).rgb, vec3(0.3, 0.6, 0.1));
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vDunia);
        float tepi = pow(1.0 - abs(dot(N, V)), 2.0);
        // denyut pelan + gelombang tenaga yang merambat di badan kristal
        float denyut = 0.85 + 0.15 * sin(waktu * 2.0);
        float alir = pow(0.5 + 0.5 * sin((vLokal.x + vLokal.y + vLokal.z) * 2.2 - waktu * 2.5), 6.0);
        float sisi = 0.8 + 0.2 * abs(N.x + N.y * 0.5); // bidang-bidangnya tetap terbaca

        vec3 c = vec3(0.62, 0.16, 1.0) * (0.55 + urat * 0.7 + tepi * 0.5) * sisi * denyut;
        c += vec3(0.55, 0.35, 0.6) * (alir * 0.6 + pow(urat, 3.0) * 0.4);
        gl_FragColor = vec4(min(c, 1.0), 1.0);
      }`,
    uniforms: { peta: { value: peta }, waktu },
    side: THREE.DoubleSide,
  });
}
