import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TANAH } from "./konstanta.js";

const SINAR = 0.13; // tebal berkas cahaya di atas foto, 0 = mati
const LEBAR_PANGGUNG = 6; // panggung batu di bawah tiap foto
const PANGGUNG = "/circle_platfrom_cobblestone_textured.glb";

// batu kebiruan, hangat di bagian tengah yang kena sorot
const PANGGUNG_VERT = `
varying vec2 vUv;
varying vec3 vDunia;
void main() {
  vUv = uv;
  vec4 dunia = modelMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

const PANGGUNG_FRAG = `
uniform sampler2D peta;
uniform vec2 pusat;
varying vec2 vUv;
varying vec3 vDunia;
void main() {
  vec3 batu = texture2D(peta, vUv).rgb;
  vec2 d = vDunia.xz - pusat;
  float sorot = exp(-dot(d, d) / 4.5);
  vec3 cahaya = vec3(0.09, 0.12, 0.2) + vec3(1.0, 0.82, 0.6) * sorot * 0.9;
  gl_FragColor = vec4(batu * cahaya, 1.0);
}`;

const VERT = `
varying float vTinggi;
varying vec3 vN, vView;
void main() {
  vTinggi = uv.y;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
uniform float kuat;
varying float vTinggi;
varying vec3 vN, vView;
void main() {
  float lembut = pow(abs(dot(normalize(vN), normalize(vView))), 2.5);
  float pudar = smoothstep(0.0, 0.4, vTinggi) * (1.0 - smoothstep(0.65, 1.0, vTinggi));
  gl_FragColor = vec4(1.0, 0.88, 0.72, lembut * pudar * kuat);
}`;

export function buatSorotFoto({ scene, daftarFoto, bahan, simpan, selesai }) {
  new GLTFLoader().load(PANGGUNG, ({ scene: model }) => {
    if (selesai()) return;
    const kotak = new THREE.Box3().setFromObject(model);
    const c = kotak.getCenter(new THREE.Vector3());
    const skala = LEBAR_PANGGUNG / (kotak.max.x - kotak.min.x);
    let asal;
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.isMesh) asal ||= o;
    });
    const geo = simpan(asal.geometry.clone().applyMatrix4(asal.matrixWorld));
    geo.translate(-c.x, -kotak.min.y, -c.z);
    geo.scale(skala, skala, skala);
    const peta = asal.material.map;
    peta.colorSpace = THREE.NoColorSpace;
    simpan(peta);
    simpan(asal.geometry);
    simpan(asal.material);
    for (const { mesh } of daftarFoto) {
      const panggung = new THREE.Mesh(
        geo,
        bahan({
          vertexShader: PANGGUNG_VERT,
          fragmentShader: PANGGUNG_FRAG,
          uniforms: {
            peta: { value: peta },
            pusat: {
              value: new THREE.Vector2(mesh.position.x, mesh.position.z),
            },
          },
          side: THREE.DoubleSide,
        }),
      );
      panggung.position.set(mesh.position.x, TANAH - 0.1, mesh.position.z);
      scene.add(panggung);
    }
  });

  const bentuk = simpan(new THREE.CylinderGeometry(0.5, 3.6, 10, 48, 1, true));
  const mat = bahan({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { kuat: { value: SINAR } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const { mesh } of daftarFoto) {
    const berkas = new THREE.Mesh(bentuk, mat);
    berkas.position.copy(mesh.position).y += 1.5;
    scene.add(berkas);
  }
}
