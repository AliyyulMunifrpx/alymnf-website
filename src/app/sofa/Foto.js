import * as THREE from "three";

// foto produk dibuat langsung dari model 3D, jadi warnanya ikut pilihan
const SUDUT = [
  ["Front", 0, 0.15],
  ["Angled", 0.75, 0.35],
  ["Side", Math.PI / 2, 0.15],
  ["Back", Math.PI * 0.8, 0.3],
  ["Top", 0, 1.35],
];

let renderer;

export function potretSofa(sofa) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(480, 360);
  }
  const scene = new THREE.Scene();
  const model = sofa.clone(true);
  model.position.set(0, 0, 0);
  scene.add(model);
  scene.add(new THREE.AmbientLight("#ffffff", 0.9));
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a7f75", 0.7));
  const lampu = new THREE.DirectionalLight("#ffffff", 1.6);
  lampu.position.set(2, 4, 3);
  scene.add(lampu);

  const kotak = new THREE.Box3().setFromObject(model);
  const pusat = kotak.getCenter(new THREE.Vector3());
  const titik = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) =>
      new THREE.Vector3(
        i & 1 ? kotak.max.x : kotak.min.x,
        i & 2 ? kotak.max.y : kotak.min.y,
        i & 4 ? kotak.max.z : kotak.min.z,
      ),
  );
  const kamera = new THREE.PerspectiveCamera(25, 4 / 3, 0.1, 50);
  const tan = Math.tan(THREE.MathUtils.degToRad(12.5));

  return SUDUT.map(([nama, putar, naik]) => {
    const arah = new THREE.Vector3(
      Math.sin(putar) * Math.cos(naik),
      Math.sin(naik),
      Math.cos(putar) * Math.cos(naik),
    );
    kamera.position.copy(pusat).add(arah);
    kamera.lookAt(pusat);
    kamera.updateMatrixWorld(true);
    // jarak terdekat yang masih memuat seluruh sofa
    let jarak = 0;
    for (const t of titik) {
      const v = t.clone().applyMatrix4(kamera.matrixWorldInverse);
      const dalam = v.z + 1; // positif = lebih dekat ke kamera daripada pusat
      jarak = Math.max(
        jarak,
        dalam + Math.abs(v.x) / (tan * (4 / 3)),
        dalam + Math.abs(v.y) / tan,
      );
    }
    kamera.position.copy(pusat).addScaledVector(arah, jarak * 1.08);
    renderer.render(scene, kamera);
    return { nama, src: renderer.domElement.toDataURL() };
  });
}
