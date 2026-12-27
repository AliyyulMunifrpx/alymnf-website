import * as THREE from "three";

// dipakai bersama oleh semua material, termasuk model karakter yang "unlit"
export const LAMPU = {
  uGelap: { value: 0 }, // 0 = terang, 1 = mode gelap
  uNyala: { value: 0 }, // terang lampu
  uLampu: { value: new THREE.Vector3(0, 1.6, 0) },
};

export function kenaLampu(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LAMPU);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vDunia;\nvoid main() {")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvDunia = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        "uniform float uGelap;\nuniform float uNyala;\nuniform vec3 uLampu;\nvarying vec3 vDunia;\nvoid main() {",
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 jarak = vDunia - uLampu;
        float turun = max(-jarak.y, 0.0);
        float lebar = 0.3 + turun * 0.85; // kerucut cahaya melebar ke bawah
        float kerucut = 1.0 - smoothstep(lebar * 0.4, lebar * 1.7, length(jarak.xz));
        kerucut *= 1.0 - smoothstep(-0.05, 0.25, jarak.y);
        float sinar = kerucut / (1.0 + 0.18 * dot(jarak, jarak));
        vec3 cahaya = vec3(0.11, 0.12, 0.18) + vec3(1.3, 0.98, 0.64) * sinar * uNyala;
        outgoingLight *= mix(vec3(1.0), cahaya, uGelap);
        #include <opaque_fragment>`,
      );
  };
  material.needsUpdate = true;
}
