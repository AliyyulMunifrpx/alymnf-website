import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { NOISE } from "./shader.js";

// ===== setelan genangan pulau besar =====
const RESOLUSI = 768; // turunkan ke 512 kalau berat
const TINGGI_AIR = 0.1; // di atas TANAH; naikkan = genangan makin banyak
const BANYAK = 0.54; // 0..1, makin besar makin sedikit genangan

// ===== setelan gelombang tipis =====
const OMBAK = 1.0; // seberapa goyang pantulannya, 0 = tenang
const RAPAT = 1.0; // makin besar, riaknya makin kecil & rapat
const LAJU_OMBAK = 1.0; // kecepatan riak
const KILAP = 0.25; // kilap di puncak gelombang

export function buatGenanganPulau({
  scene,
  simpan,
  waktu,
  tanah,
  z,
  lebar,
  panjang,
}) {
  const air = new Reflector(
    simpan(new THREE.PlaneGeometry(lebar * 2, panjang * 2)),
    {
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
        varying vec4 vUv;
        varying vec3 vDunia;
        varying vec2 vPulau;
        void main() {
          vPulau = uv * 2.0 - 1.0;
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
        varying vec2 vPulau;
        ${NOISE}

        // satu lapis gelombang: xy = kemiringan, z = tinggi
        vec3 gelombang(float fase, vec2 arah, float kuat) {
          return vec3(arah * cos(fase), sin(fase)) * kuat;
        }

        void main() {
          vec2 xz = vDunia.xz;
          // bentuk genangan acak, hilang sebelum pinggir pulau
          float n = noise(vec3(xz * 0.22, 1.0)) * 0.75 + noise(vec3(xz * 0.8, 5.0)) * 0.25;
          float basah = smoothstep(${BANYAK.toFixed(2)}, ${(BANYAK + 0.08).toFixed(2)}, n);
          basah *= 1.0 - smoothstep(0.65, 0.9, length(vPulau));
          if (basah < 0.01) discard;

          vec2 riak = vec2(
            noise(vec3(xz * 1.7, waktu * 0.5)),
            noise(vec3(xz * 1.7 + 23.0, waktu * 0.5))) - 0.5;

          // riak tipis: tiga arah menyilang, dibengkokkan biar ga rapi
          float t = waktu * ${LAJU_OMBAK.toFixed(2)};
          vec2 p = xz * ${RAPAT.toFixed(2)};
          float bengkok = noise(vec3(p * 0.6, t * 0.15)) * 6.0;
          vec3 g = gelombang(dot(p, vec2(0.95, 0.3)) * 3.8 - t * 1.6 + bengkok, vec2(0.95, 0.3), 0.4)
            + gelombang(dot(p, vec2(-0.4, 0.92)) * 5.2 + t * 1.3 + bengkok, vec2(-0.4, 0.92), 0.35)
            + gelombang(dot(p, vec2(0.6, -0.8)) * 7.5 - t * 2.1 + bengkok * 1.4, vec2(0.6, -0.8), 0.2);

          vec2 uv = vUv.xy / vUv.w + riak * 0.012 + g.xy * ${OMBAK.toFixed(2)} * 0.006;
          // sedikit diburamkan ke arah tegak, seperti aspal basah
          vec3 pantul = vec3(0.0);
          for (int i = -2; i <= 2; i++)
            pantul += texture2D(tDiffuse, uv + vec2(0.0, float(i) * 0.004)).rgb;
          pantul /= 5.0;

          vec3 V = normalize(cameraPosition - vDunia);
          float fresnel = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          vec3 c = vec3(0.008, 0.007, 0.016) + pantul * mix(0.55, 1.1, fresnel)
            + vec3(0.03, 0.025, 0.055) * fresnel;

          // kilap tipis di puncak gelombang
          vec2 miring = (g.xy + riak * 0.8) * ${OMBAK.toFixed(2)} * 0.16;
          vec3 N = normalize(vec3(-miring.x, 1.0, -miring.y));
          vec3 H = normalize(V + normalize(vec3(0.0, 0.4, -1.0)));
          c += vec3(0.7, 0.55, 1.0) * pow(max(dot(N, H), 0.0), 120.0) * ${KILAP.toFixed(2)};

          gl_FragColor = vec4(c, basah * 0.92);
        }`,
      },
    },
  );
  air.material.uniforms.waktu = waktu;
  air.material.transparent = true;
  air.material.depthWrite = false;
  air.rotation.x = -Math.PI / 2;
  air.position.set(0, tanah + TINGGI_AIR, z);
  air.renderOrder = -0.5; // sebelum benda transparan lain
  scene.add(air);
  simpan(air);
  return air;
}
