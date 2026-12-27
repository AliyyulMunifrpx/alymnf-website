import * as THREE from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

// ===== setelan =====
const BLOOM = { kuat: 0.32, radius: 0.5, ambang: 0.85 };

const WarnaFilm = {
  uniforms: {
    tDiffuse: { value: null },
    waktu: { value: 0 },
    ukuran: { value: new THREE.Vector2(1, 1) },
    letterbox: { value: 2.39 }, // 0 = tanpa bar hitam
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float waktu, letterbox;
    uniform vec2 ukuran;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      // aberasi kromatik tipis, makin ke pinggir makin terasa
      vec2 ab = d * dot(d, d) * 0.012;
      vec3 c = vec3(
        texture2D(tDiffuse, vUv + ab).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - ab).b);

      // kontras kurva-S
      c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
      // teal di bayangan, oranye di terang
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += vec3(-0.018, 0.012, 0.032) * (1.0 - smoothstep(0.0, 0.5, l));
      c *= mix(vec3(1.0), vec3(1.07, 1.0, 0.9), smoothstep(0.35, 0.9, l));
      c = mix(vec3(l), c, 0.93);

      // vignette + grain
      c *= 1.0 - smoothstep(0.25, 0.85, length(d)) * 0.5;
      float g = fract(sin(dot(vUv * ukuran + fract(waktu) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * 0.035;

      // bar sinema, hanya di layar mendatar
      float rasio = ukuran.x / ukuran.y;
      if (letterbox > 0.0 && rasio > 1.0 && rasio < letterbox)
        c *= step(abs(d.y), 0.5 * rasio / letterbox);

      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function buatSinema(lebar, tinggi, waktu) {
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(lebar, tinggi),
    BLOOM.kuat,
    BLOOM.radius,
    BLOOM.ambang,
  );
  const warna = new ShaderPass(WarnaFilm);
  warna.uniforms.ukuran.value.set(lebar, tinggi);
  if (waktu) warna.uniforms.waktu = waktu;
  // composer.setSize otomatis memanggil ini
  warna.setSize = (w, h) => warna.uniforms.ukuran.value.set(w, h);
  return { bloom, warna };
}
